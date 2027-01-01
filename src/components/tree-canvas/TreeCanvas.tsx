"use client";

import "@xyflow/react/style.css";
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
  type EdgeTypes,
  type NodeTypes,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { flushSync } from "react-dom";
import type { CanvasApi } from "@/components/tree-canvas/canvas-api";
import { FamilyEdge } from "@/components/tree-canvas/FamilyEdge";
import { GenerationAxis, GenerationBands, laneLabels } from "@/components/tree-canvas/GenerationLanes";
import { MemberNode } from "@/components/tree-canvas/MemberNode";
import { NodeContextMenu, type NodeMenuActions } from "@/components/tree-canvas/NodeContextMenu";
import { RelationshipEdge } from "@/components/tree-canvas/RelationshipEdge";
import { exportTree, type ExportFormat, type TreeExportInfo } from "@/components/tree-canvas/tree-export";
import { errorText, mutedText, secondaryButton } from "@/components/ui/styles";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useDemo } from "@/components/demo/demo-context";
import { useStoredState } from "@/hooks/useStoredState";
import {
  useTreeGraph,
  type FamilyEdgeType,
  type MemberNodeType,
  type RelationshipEdgeType,
  type TreeEdge,
} from "@/hooks/useTreeGraph";
import { memberMatches } from "@/lib/member-search";
import { ancestorsOf, branchOf, closeFamilyOf, descendantsOf } from "@/lib/tree-lineage";
import { collapsedKey, lifeStatus, type TreeViewOptions } from "@/lib/tree-view-options";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";
import type { Member } from "@/trpc/types";

// Module level, so React Flow sees stable objects across renders.
const nodeTypes: NodeTypes = { member: MemberNode };
const edgeTypes: EdgeTypes = { relationship: RelationshipEdge, family: FamilyEdge };

function parseCollapsed(raw: string | null): string[] {
  try {
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Resolves once the cards and lines are drawn and have finished moving or fading. */
async function settled(container: HTMLElement) {
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  await frame();
  await frame();
  const moving = container.getAnimations({ subtree: true }).map((animation) => animation.finished);
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 1000));
  await Promise.race([Promise.allSettled(moving), timeout]);
}

export interface TreeCanvasProps extends NodeMenuActions {
  treeId: string;
  canEdit: boolean;
  /** Opens the member's info modal. */
  onOpenMember: (member: Member) => void;
  /** Empty canvas clicked: nobody is selected any more. */
  onClearSelection: () => void;
  /** Shown in the empty state for OWNER/EDITOR. */
  addMemberButton: React.ReactNode;
  /** The member last opened: highlighted together with their line. */
  selectedId: string | null;
  /** Search box text: matches stand out and everyone else dims. */
  searchQuery: string;
  viewOptions: TreeViewOptions;
  /** Filled in with zoom, centre and export actions for the header and the mobile dock. */
  apiRef?: MutableRefObject<CanvasApi | null>;
}

const controlButton =
  "flex h-8 w-8 items-center justify-center rounded-full text-[color:var(--muted)] hover:bg-gray-500/15 hover:text-[color:var(--foreground)]";

/**
 * The tree as a pannable, zoomable graph. Must sit inside a ReactFlowProvider.
 * Every change to members or relationships (yours, or a collaborator's via
 * Realtime) re-runs the layout, and nodes animate to their new places.
 * Selection, search, filters and collapsed branches only restyle the cards and
 * lines, except collapsing, which lays the tree out again without the branch.
 */
export function TreeCanvas({
  treeId,
  canEdit,
  onOpenMember,
  onClearSelection,
  addMemberButton,
  selectedId: openMemberId,
  searchQuery: searchText,
  viewOptions,
  apiRef,
  ...menuActions
}: TreeCanvasProps) {
  const demo = useDemo();
  const [collapsedList, setCollapsedList] = useStoredState(demo ? null : collapsedKey(treeId), parseCollapsed);
  const collapsed = useMemo(() => new Set(collapsedList), [collapsedList]);
  const graph = useTreeGraph(treeId, collapsed);
  const { fitView, zoomIn, zoomOut, setCenter, getNode, getZoom } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<MemberNodeType>([]);
  const [menu, setMenu] = useState<{ member: Member; x: number; y: number; returnFocus?: HTMLElement } | null>(
    null,
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const me = trpc.users.me.useQuery();
  // Exports show the plain tree: selection and search are off while one is drawn.
  const [exporting, setExporting] = useState(false);
  const selectedId = exporting ? null : openMemberId;
  const searchQuery = exporting ? "" : searchText;
  const downloadTree = useCallback(async (format: ExportFormat, info: TreeExportInfo) => {
    flushSync(() => setExporting(true));
    try {
      if (!containerRef.current) throw new Error("The canvas isn't ready");
      await settled(containerRef.current);
      await exportTree(containerRef.current, format, info);
    } finally {
      setExporting(false);
    }
  }, []);

  // New layout from the data: move nodes there (CSS animates the transform).
  useEffect(() => {
    setNodes(graph.nodes);
    if (graph.nodes.length === 0) fitted.current = false;
  }, [graph.nodes, setNodes]);

  // Fit the whole tree once, after the cards have been measured.
  const nodesInitialized = useNodesInitialized();
  useEffect(() => {
    if (!nodesInitialized || fitted.current || nodes.length === 0) return;
    fitted.current = true;
    requestAnimationFrame(() => void fitView({ padding: "8%" }));
  }, [nodesInitialized, nodes.length, fitView]);

  const resetLayout = useCallback(() => {
    setNodes(graph.nodes);
    window.setTimeout(() => void fitView({ padding: "8%", duration: 300 }), 0);
  }, [graph.nodes, setNodes, fitView]);

  const centerOn = useCallback(
    (memberId: string) => {
      const node = getNode(memberId);
      if (!node) return;
      const width = node.measured?.width ?? node.width ?? 0;
      const height = node.measured?.height ?? node.height ?? 0;
      void setCenter(node.position.x + width / 2, node.position.y + height / 2, {
        zoom: Math.max(getZoom(), 0.9),
        duration: 400,
      });
    },
    [getNode, setCenter, getZoom],
  );

  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      zoomIn: () => void zoomIn({ duration: 200 }),
      zoomOut: () => void zoomOut({ duration: 200 }),
      fit: () => void fitView({ padding: "8%", duration: 300 }),
      centerOn,
      resetLayout,
      exportTree: downloadTree,
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, zoomIn, zoomOut, fitView, centerOn, resetLayout, downloadTree]);

  const closeMenu = useCallback(() => setMenu(null), []);
  const openMenu = useCallback((member: Member, x: number, y: number) => setMenu({ member, x, y }), []);
  const toggleCollapse = useCallback(
    (memberId: string) =>
      setCollapsedList((list) =>
        list.includes(memberId) ? list.filter((id) => id !== memberId) : [...list, memberId],
      ),
    [setCollapsedList],
  );

  // Who is who relative to the selection and the account's own member, plus search and filters.
  const decor = useMemo(() => {
    const { lineage } = graph;
    const myId = me.data?.id;
    const selfId = (myId && graph.members.find((member) => member.userId === myId)?.id) || null;
    // "Direct Ancestor" tags are about you when you're in the tree, else the selected person.
    const tagFor = selfId ?? selectedId;
    const directAncestors = tagFor ? ancestorsOf(tagFor, lineage) : new Set<string>();
    const ancestors = selectedId ? ancestorsOf(selectedId, lineage) : new Set<string>();
    const descendants = selectedId ? descendantsOf(selectedId, lineage) : new Set<string>();
    const onPath = new Set(selectedId ? [selectedId, ...Array.from(ancestors), ...Array.from(descendants)] : []);
    const query = searchQuery.trim();
    const memberById = new Map(graph.members.map((member) => [member.id, member]));
    // Phones focus on the tapped person's close family; desktop on their branch when asked.
    const focus =
      selectedId && isMobile
        ? closeFamilyOf(selectedId, lineage)
        : selectedId && viewOptions.focusBranch
          ? branchOf(selectedId, lineage)
          : null;

    const dimmed = (id: string) => {
      const member = memberById.get(id);
      if (!member) return false;
      if (query && !memberMatches(member, query)) return true;
      if (focus && !focus.has(id)) return true;
      return viewOptions.status !== "all" && lifeStatus(member) !== viewOptions.status;
    };
    /** A parent → child line on the selected person's line. */
    const lineActive = (parent: string, child: string) =>
      (ancestors.has(parent) && (child === selectedId || ancestors.has(child))) ||
      (descendants.has(child) && (parent === selectedId || descendants.has(parent)));

    return { selfId, directAncestors, onPath, query, dimmed, lineActive };
  }, [graph, me.data?.id, selectedId, searchQuery, viewOptions.focusBranch, viewOptions.status, isMobile]);

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => {
        const { member } = node.data;
        return {
          ...node,
          selected: node.id === selectedId,
          data: {
            ...node.data,
            status: lifeStatus(member),
            directAncestor: decor.directAncestors.has(node.id),
            highlighted: decor.onPath.has(node.id),
            dimmed: decor.dimmed(node.id),
            match: decor.query !== "" && memberMatches(member, decor.query),
            showDates: viewOptions.showDates,
            showPhotos: viewOptions.showPhotos,
            showPlaces: viewOptions.showPlaces,
            onMenu: canEdit ? openMenu : undefined,
            descendantCount: descendantsOf(node.id, graph.lineage).size,
            collapsed: collapsed.has(node.id),
            onToggleCollapse: toggleCollapse,
          },
        };
      }),
    [nodes, selectedId, decor, graph.lineage, viewOptions, canEdit, openMenu, collapsed, toggleCollapse],
  );

  const displayEdges = useMemo(
    () =>
      graph.edges.map((edge): TreeEdge => {
        if (edge.type === "family") {
          const family = edge as FamilyEdgeType;
          const data = family.data!;
          const child = family.target;
          return {
            ...family,
            data: {
              ...data,
              active: data.parentIds.some((parent) => decor.lineActive(parent, child)),
              activeParentIds: data.drawParents
                ? data.parentIds.filter((parent) => data.childIds.some((c) => decor.lineActive(parent, c)))
                : [],
              dimmed: decor.dimmed(child),
            },
          };
        }
        if (edge.type === "relationship") {
          const couple = edge as RelationshipEdgeType;
          return {
            ...couple,
            data: {
              ...couple.data!,
              active: decor.onPath.has(couple.source) && decor.onPath.has(couple.target),
              dimmed: decor.dimmed(couple.source) || decor.dimmed(couple.target),
              showLabel: viewOptions.showLabels,
            },
          };
        }
        return edge;
      }),
    [graph.edges, decor, viewOptions.showLabels],
  );

  const labels = useMemo(() => {
    const focusId = decor.selfId ?? selectedId;
    const focusNode = focusId ? graph.nodes.find((node) => node.id === focusId) : undefined;
    return laneLabels(graph.lanes, graph.members, focusNode ? focusNode.data.generation : null);
  }, [graph.lanes, graph.members, graph.nodes, decor.selfId, selectedId]);

  /**
   * Keyboard access for focused nodes (Tab moves between them): Enter opens the
   * member, Delete asks to delete them, and the Menu key or Shift+F10 opens the
   * context menu. React Flow's own delete key is off, so nothing is removed
   * without the confirmation dialog.
   */
  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const element = (event.target as HTMLElement).closest<HTMLElement>(".react-flow__node");
      const id = element?.dataset.id;
      const member = id ? nodes.find((node) => node.id === id)?.data.member : undefined;
      if (!element || !member) return;

      if (event.key === "Enter") {
        event.preventDefault();
        onOpenMember(member);
      } else if (canEdit && (event.key === "Delete" || event.key === "Backspace")) {
        event.preventDefault();
        menuActions.onDelete(member);
      } else if (canEdit && (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) {
        event.preventDefault();
        const rect = element.getBoundingClientRect();
        setMenu({ member, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, returnFocus: element });
      }
    },
    [nodes, canEdit, onOpenMember, menuActions],
  );

  if (graph.error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6">
        <p role="alert" className={errorText}>
          {getErrorMessage(graph.error)}
        </p>
        <button type="button" onClick={graph.refetch} className={secondaryButton}>
          Try again
        </button>
      </div>
    );
  }
  if (graph.isLoading) {
    return <p className={`flex flex-1 items-center justify-center p-6 ${mutedText}`}>Loading tree…</p>;
  }
  if (graph.members.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-base">Add your first family member to build the tree</p>
        {canEdit && addMemberButton}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Family tree canvas"
      aria-describedby="tree-canvas-help"
      className="relative min-h-0 flex-1"
      data-testid="tree-canvas"
      onKeyDown={onKeyDown}
    >
      <p id="tree-canvas-help" className="sr-only">
        Press Tab to move between family members. Press Enter to open a member
        {canEdit ? ", Delete to delete them, or Shift+F10 for more actions" : ""}. Pinch or use the
        zoom buttons to zoom.
      </p>
      <ReactFlow
        nodes={displayNodes}
        edges={displayEdges}
        onNodesChange={onNodesChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionMode={ConnectionMode.Loose}
        nodesDraggable={canEdit}
        nodesConnectable={false}
        nodesFocusable
        edgesFocusable={false}
        deleteKeyCode={null}
        zoomOnPinch
        panOnDrag
        fitView
        fitViewOptions={{ padding: "8%" }}
        minZoom={0.1}
        onNodeClick={(_, node) => {
          onOpenMember(node.data.member);
          // Phones: bring the tapped person and their close family into view.
          if (isMobile) centerOn(node.id);
        }}
        onNodeContextMenu={
          canEdit
            ? (event, node) => {
                event.preventDefault();
                setMenu({ member: node.data.member, x: event.clientX, y: event.clientY });
              }
            : undefined
        }
        onMoveStart={closeMenu}
        onPaneClick={() => {
          closeMenu();
          onClearSelection();
        }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} />
        {viewOptions.showLanes && <GenerationBands lanes={graph.lanes} />}
        {/* Phones get these from the floating dock instead. */}
        <Panel position="bottom-center" className="max-md:!hidden">
          <div
            role="toolbar"
            aria-label="Canvas controls"
            className="flex items-center gap-0.5 rounded-full border border-[color:var(--card-border)] bg-[color:var(--card)] p-1 shadow-md"
          >
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              className={controlButton}
              onClick={() => void zoomIn({ duration: 200 })}
            >
              <span aria-hidden className="text-lg leading-none">
                +
              </span>
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              className={controlButton}
              onClick={() => void zoomOut({ duration: 200 })}
            >
              <span aria-hidden className="text-lg leading-none">
                −
              </span>
            </button>
            <button
              type="button"
              aria-label="Fit tree to screen"
              title="Fit to screen"
              className={controlButton}
              onClick={() => void fitView({ padding: "8%", duration: 300 })}
            >
              <FitIcon />
            </button>
            {decor.selfId && (
              <button
                type="button"
                aria-label="Center on me"
                title="Center on me"
                className={controlButton}
                onClick={() => centerOn(decor.selfId!)}
              >
                <TargetIcon />
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                aria-label="Reset layout"
                title="Reset layout"
                className={controlButton}
                onClick={resetLayout}
              >
                <ResetIcon />
              </button>
            )}
          </div>
        </Panel>
        <MiniMap
          pannable
          zoomable
          nodeColor="var(--card-border)"
          nodeBorderRadius={6}
          maskColor="rgb(120 120 120 / 0.15)"
          // 30% smaller than the default 200×150; React Flow scales the map to this.
          style={{ width: 140, height: 105 }}
          className="!rounded-lg !border !border-[color:var(--card-border)] max-md:!hidden"
        />
      </ReactFlow>
      {viewOptions.showLanes && <GenerationAxis lanes={graph.lanes} labels={labels} />}

      {menu && canEdit && (
        <NodeContextMenu
          member={menu.member}
          x={menu.x}
          y={menu.y}
          {...menuActions}
          onClose={() => {
            menu.returnFocus?.focus();
            closeMenu();
          }}
        />
      )}
    </div>
  );
}

function FitIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
    </svg>
  );
}

function TargetIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <circle cx="10" cy="10" r="5.5" />
      <circle cx="10" cy="10" r="1.5" fill="currentColor" />
      <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7M3.5 3.5v3.5H7" />
    </svg>
  );
}

/**
 * TreeCanvas with its own ReactFlowProvider. The workspace loads this module
 * with next/dynamic, so React Flow, dagre and the export code stay out of the
 * List view's bundle.
 */
export default function TreeGraph(props: TreeCanvasProps) {
  return (
    <ReactFlowProvider>
      <TreeCanvas {...props} />
    </ReactFlowProvider>
  );
}
