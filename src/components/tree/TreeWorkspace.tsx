"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityPanel } from "@/components/activity/ActivityPanel";
import { DeleteMemberDialog } from "@/components/members/DeleteMemberDialog";
import { MemberPanel, type MemberLink } from "@/components/members/MemberPanel";
import { PlanLimitBanner } from "@/components/PlanLimitBanner";
import { ShareDialog } from "@/components/share/ShareDialog";
import { ShareMenuButton, ShareSheet } from "@/components/share/ShareMenu";
import type { CanvasApi } from "@/components/tree-canvas/canvas-api";
import { DockIcons, MobileDock } from "@/components/tree-canvas/MobileDock";
import type { ExportFormat } from "@/components/tree-canvas/tree-export";
import { ExportMenu, useExportActions } from "@/components/tree/ExportMenu";
import { MemberDetailBody, MemberDetailPanel } from "@/components/tree/MemberDetailPanel";
import { MemberList } from "@/components/tree/MemberList";
import { GraphIcon, ListIcon, TreeSearch, ViewOptionsMenu } from "@/components/tree/TreeToolbar";
import { DeleteTreeDialog, RenameTreeDialog } from "@/components/trees/TreeDialogs";
import { Dialog } from "@/components/ui/Dialog";
import { BottomSheet, type SheetSnap } from "@/components/ui/BottomSheet";
import { KebabMenu, type KebabMenuItem } from "@/components/ui/KebabMenu";
import { errorText, mutedText, primaryButton, secondaryButton } from "@/components/ui/styles";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useStoredState } from "@/hooks/useStoredState";
import { useTreeEvents } from "@/hooks/useTreeEvents";
import { useTreeMembers } from "@/hooks/useTreeMembers";
import { memberFullName } from "@/lib/member-format";
import { memberMatches } from "@/lib/member-search";
import type { RealtimeClientConfig } from "@/lib/tree-events";
import { MEMBERS_PAGE_SIZE, viewCookieName, type WorkspaceView } from "@/lib/tree-workspace";
import { parseViewOptions, viewOptionsKey } from "@/lib/tree-view-options";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";
import type { Member, Relationship, RouterOutputs, TreeDetails } from "@/trpc/types";

// React Flow, dagre and the export code load only when the Graph view is shown.
const TreeGraph = dynamic(() => import("@/components/tree-canvas/TreeCanvas"), {
  ssr: false,
  loading: () => (
    <p className={`flex flex-1 items-center justify-center p-6 ${mutedText}`}>Loading tree…</p>
  ),
});

const viewKey = (treeId: string) => `ff:view:${treeId}`;

function persistView(treeId: string, view: WorkspaceView) {
  // The cookie lets the server render the right view; localStorage is the older store.
  document.cookie = `${viewCookieName(treeId)}=${view}; path=/; max-age=31536000; samesite=lax`;
  try {
    window.localStorage.setItem(viewKey(treeId), view);
  } catch {
    // Not persisted; the toggle still works for this visit.
  }
}

/**
 * List | Graph, remembered per tree. The server reads the cookie and passes
 * `initialView`; without one (older visits) the localStorage value is used.
 */
function useWorkspaceView(treeId: string, initialView: WorkspaceView | null) {
  const [view, setViewState] = useState<WorkspaceView>(initialView ?? "list");
  useEffect(() => {
    if (initialView) return;
    try {
      if (window.localStorage.getItem(viewKey(treeId)) === "graph") {
        setViewState("graph");
        persistView(treeId, "graph");
      }
    } catch {
      // Storage can be blocked (private mode); the list view is the fallback.
    }
  }, [treeId, initialView]);
  const setView = useCallback(
    (next: WorkspaceView) => {
      setViewState(next);
      persistView(treeId, next);
    },
    [treeId],
  );
  return [view, setView] as const;
}

export interface TreeInitialData {
  tree: TreeDetails;
  membersPage: RouterOutputs["members"]["list"];
  relationships: Relationship[];
}

/**
 * Puts the server-fetched data in the query cache before the queries below
 * mount, so the first render already has it (staleTime keeps it from being
 * refetched straight away).
 */
function useSeedTreeCache(treeId: string, initialData: TreeInitialData | undefined) {
  const utils = trpc.useUtils();
  useState(() => {
    if (!initialData) return;
    // Only fill gaps: data already cached this visit is kept current by
    // Realtime, and may be newer than a page payload from Next's router cache.
    const membersInput = { treeId, limit: MEMBERS_PAGE_SIZE };
    if (!utils.trees.get.getData({ treeId })) utils.trees.get.setData({ treeId }, initialData.tree);
    if (!utils.members.list.getInfiniteData(membersInput)) {
      utils.members.list.setInfiniteData(membersInput, {
        pages: [initialData.membersPage],
        pageParams: [null],
      });
    }
    if (!utils.relationships.list.getData({ treeId })) {
      utils.relationships.list.setData({ treeId }, initialData.relationships);
    }
  });
}

const toolButton =
  "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-gray-300 px-3 text-sm font-medium hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800";
const segmentButton = (active: boolean) =>
  `inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-sm font-medium ${
    active
      ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white"
      : "text-[color:var(--muted)] hover:text-[color:var(--foreground)]"
  }`;

const parseOptions = parseViewOptions;

export function TreeWorkspace({
  treeId,
  realtime,
  initialData,
  initialView = null,
}: {
  treeId: string;
  realtime: RealtimeClientConfig | null;
  initialData?: TreeInitialData;
  initialView?: WorkspaceView | null;
}) {
  useSeedTreeCache(treeId, initialData);
  const router = useRouter();
  const tree = trpc.trees.get.useQuery({ treeId });
  const { members, isLoading, isLoadingMore, error, refetch } = useTreeMembers(treeId);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addLink, setAddLink] = useState<MemberLink | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [view, setView] = useWorkspaceView(treeId, initialView);
  const [treeDialog, setTreeDialog] = useState<"rename" | "delete" | "share" | "shareMenu" | null>(null);
  const [query, setQuery] = useState("");
  const [matchIndex, setMatchIndex] = useState(-1);
  const [viewOptions, setViewOptions] = useStoredState(viewOptionsKey(treeId), parseOptions);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap | null>(null);
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const canvasApi = useRef<CanvasApi | null>(null);
  const exportName = tree.data?.name ?? "";
  const exportCount = tree.data?.members.length ?? 0;
  const exportTree = useCallback(
    (format: ExportFormat) =>
      canvasApi.current?.exportTree(format, { name: exportName, memberCount: exportCount }) ?? Promise.resolve(),
    [exportName, exportCount],
  );
  const mobileExport = useExportActions(exportTree);

  useTreeEvents(treeId, realtime);

  const matches = useMemo(
    () => (query.trim() ? members.filter((member) => memberMatches(member, query)) : []),
    [members, query],
  );
  useEffect(() => setMatchIndex(-1), [query]);

  // Access can be revoked (or the tree deleted) while the workspace is open.
  const lostAccess = tree.error?.data?.code === "NOT_FOUND";
  useEffect(() => {
    if (lostAccess) router.replace("/dashboard?error=tree-not-found");
  }, [lostAccess, router]);

  const closeDetails = useCallback(() => setSelectedId(null), []);

  if (lostAccess) {
    return <p className={`px-4 py-8 ${mutedText}`}>You no longer have access to this tree.</p>;
  }
  if (tree.error) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-2 px-4 py-8">
        <p role="alert" className={errorText}>
          {getErrorMessage(tree.error)}
        </p>
        <button type="button" onClick={() => tree.refetch()} className={secondaryButton}>
          Try again
        </button>
      </main>
    );
  }
  if (!tree.data) {
    return <p className={`px-4 py-8 ${mutedText}`}>Loading tree…</p>;
  }

  const { name, role, memberLimit, photoUploadsEnabled, locked, ownerMemberCount } = tree.data;
  const memberCount = tree.data.members.length;
  // A locked tree (its owner's free year is over) is read-only for everyone.
  const canEdit = role !== "VIEWER" && !locked;
  const isOwner = role === "OWNER";
  // The member cap counts every tree the owner has.
  const atLimit = ownerMemberCount >= memberLimit;
  const selected = members.find((member) => member.id === selectedId) ?? null;
  const summary = { id: treeId, name, memberCount };
  const isGraph = view === "graph";
  const limitTitle = atLimit ? `You've reached the ${memberLimit}-member limit across your trees.` : undefined;

  const addMemberButton = canEdit && (
    <button
      type="button"
      disabled={atLimit}
      title={limitTitle}
      onClick={() => setAdding(true)}
      className={`${primaryButton} inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap !py-0`}
    >
      <span aria-hidden className="text-base leading-none">
        +
      </span>
      Add<span className="max-lg:sr-only"> Member</span>
    </button>
  );

  const switchView = (next: WorkspaceView) => {
    setSelectedId(null);
    setView(next);
  };
  const openMember = (memberId: string) => {
    setSelectedId(memberId);
    if (isGraph) canvasApi.current?.centerOn(memberId);
  };
  /** Enter / arrows in the search box: the next match is centred (Graph) or opened (List). */
  const stepMatch = (direction: 1 | -1) => {
    if (!matches.length) return;
    const next =
      matchIndex < 0 ? (direction === 1 ? 0 : matches.length - 1) : (matchIndex + direction + matches.length) % matches.length;
    setMatchIndex(next);
    if (isGraph) canvasApi.current?.centerOn(matches[next].id);
    else setSelectedId(matches[next].id);
  };

  const viewToggle = (
    <div role="group" aria-label="View" className="flex shrink-0 items-center rounded-md bg-gray-100 p-0.5 dark:bg-gray-800">
      <button type="button" aria-pressed={isGraph} onClick={() => switchView("graph")} className={segmentButton(isGraph)} title="Graph">
        <GraphIcon />
        <span className="max-lg:sr-only">Graph</span>
      </button>
      <button type="button" aria-pressed={!isGraph} onClick={() => switchView("list")} className={segmentButton(!isGraph)} title="List">
        <ListIcon />
        <span className="max-lg:sr-only">List</span>
      </button>
    </div>
  );

  const mobileMenuItems: KebabMenuItem[] = [
    ...(isOwner ? [{ label: "Activity", onSelect: () => setActivityOpen(true) }] : []),
    { label: "Share", onSelect: () => setTreeDialog("shareMenu") },
    ...(isGraph
      ? [
          { label: "Export SVG", separatorBefore: true, onSelect: () => void mobileExport.run("svg") },
          { label: "Export JPEG", onSelect: () => void mobileExport.run("jpeg") },
          ...(canEdit ? [{ label: "Export PDF", onSelect: () => void mobileExport.run("pdf") }] : []),
          {
            label: "Generation lanes",
            separatorBefore: true,
            checked: viewOptions.showLanes,
            onSelect: () => setViewOptions({ ...viewOptions, showLanes: !viewOptions.showLanes }),
          },
          {
            label: "Photos",
            checked: viewOptions.showPhotos,
            onSelect: () => setViewOptions({ ...viewOptions, showPhotos: !viewOptions.showPhotos }),
          },
        ]
      : []),
    ...(isOwner
      ? [
          { label: "Rename tree", separatorBefore: true, onSelect: () => setTreeDialog("rename") },
          { label: "Delete tree", danger: true, onSelect: () => setTreeDialog("delete") },
        ]
      : []),
  ];
  const closeAdd = () => {
    setAdding(false);
    setAddLink(null);
  };

  const search = (
    <TreeSearch
      value={query}
      onChange={setQuery}
      resultCount={matches.length}
      activeIndex={matchIndex}
      onStep={stepMatch}
      className="min-w-0 flex-1 md:w-36 md:flex-none lg:w-56 xl:w-72"
    />
  );

  const detailProps = selected && {
    treeId,
    member: selected,
    members,
    canEdit,
    photoUploadsEnabled,
    onClose: closeDetails,
    onSelectMember: openMember,
  };

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <header className="shrink-0 space-y-2 border-b border-gray-200 px-4 py-2.5 dark:border-gray-800">
        {/* Phones: name, then search + view toggle + menu. Desktop: one toolbar row. */}
        <div className="flex items-center gap-3">
          <div className="min-w-0 md:max-w-[8rem] lg:max-w-[12rem] xl:max-w-[16rem]">
            <h1 className="truncate text-base font-semibold md:text-lg" title={name}>
              {name}
            </h1>
            <p className={`text-xs ${mutedText}`}>
              {memberCount} {memberCount === 1 ? "member" : "members"}
              {locked ? " · Read-only" : role === "VIEWER" && " · View only"}
            </p>
          </div>
          <div className="hidden md:block">{search}</div>
          <div className="ml-auto hidden items-center gap-2 md:flex">
            {isGraph && (
              <ViewOptionsMenu
                options={viewOptions}
                onChange={setViewOptions}
                hasSelection={selected !== null}
                buttonClassName={toolButton}
              />
            )}
            {viewToggle}
            {addMemberButton}
            <ShareMenuButton
              treeId={treeId}
              treeName={name}
              onInvite={() => setTreeDialog("share")}
              buttonClassName={toolButton}
            >
              <ShareIcon />
              <span className="max-lg:sr-only">Share</span>
            </ShareMenuButton>
            {isOwner && (
              <button type="button" onClick={() => setActivityOpen(true)} className={toolButton} title="Activity">
                <ActivityIcon />
                <span className="max-lg:sr-only">Activity</span>
              </button>
            )}
            {isGraph && <ExportMenu exportTree={exportTree} showPdf={canEdit} buttonClassName={toolButton} />}
            {isOwner && (
              <KebabMenu
                label="Tree actions"
                items={[
                  { label: "Rename tree", onSelect: () => setTreeDialog("rename") },
                  { label: "Delete tree", danger: true, onSelect: () => setTreeDialog("delete") },
                ]}
              />
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          {search}
          {viewToggle}
          {!isGraph && canEdit && (
            <button
              type="button"
              aria-label="Add member"
              disabled={atLimit}
              title={limitTitle}
              onClick={() => setAdding(true)}
              className={`${primaryButton} flex h-9 w-9 items-center justify-center !p-0 text-lg`}
            >
              +
            </button>
          )}
          <KebabMenu label="Tree menu" items={mobileMenuItems} />
        </div>
        {mobileExport.error && (
          <p role="alert" className={`md:hidden ${errorText}`}>
            {mobileExport.error}
          </p>
        )}
      </header>
      {locked && (
        <p
          role="status"
          className="shrink-0 border-b border-red-300 bg-red-50 px-4 py-2 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {isOwner
            ? "Your free year has ended, so this tree is read-only. Upgrade to edit it again."
            : "This tree is read-only: its owner's free year has ended."}
        </p>
      )}

      {isGraph ? (
        <div className="flex min-h-0 flex-1">
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            {canEdit && (
              <div className="shrink-0 px-4 pt-3 empty:hidden">
                <PlanLimitBanner current={ownerMemberCount} limit={memberLimit} resource="members" />
              </div>
            )}
            <TreeGraph
              treeId={treeId}
              canEdit={canEdit}
              addMemberButton={addMemberButton}
              selectedId={selectedId}
              searchQuery={query}
              viewOptions={viewOptions}
              apiRef={canvasApi}
              onOpenMember={(member) => setSelectedId(member.id)}
              onEdit={(member) => setSelectedId(member.id)}
              onAddRelative={(member, as) => {
                setAddLink({ member, as });
                setAdding(true);
              }}
              onDelete={setDeleteTarget}
            />
            {!isDesktop && members.length > 0 && (sheetSnap === null || sheetSnap === "peek") && !selected && (
              <MobileDock
                actions={[
                  ...(canEdit
                    ? [{ label: "Add", icon: DockIcons.add, onSelect: () => setAdding(true), disabled: atLimit }]
                    : []),
                  {
                    label: "Center",
                    icon: DockIcons.center,
                    onSelect: () =>
                      selectedId ? canvasApi.current?.centerOn(selectedId) : canvasApi.current?.fit(),
                  },
                  { label: "Zoom in", icon: DockIcons.zoomIn, onSelect: () => canvasApi.current?.zoomIn() },
                  { label: "Zoom out", icon: DockIcons.zoomOut, onSelect: () => canvasApi.current?.zoomOut() },
                  { label: "Zoom Fit", icon: DockIcons.fit, onSelect: () => canvasApi.current?.fit() },
                  { label: "Share", icon: DockIcons.share, onSelect: () => setTreeDialog("shareMenu") },
                ]}
              />
            )}
          </div>
          {detailProps && isDesktop && <MemberDetailPanel key={detailProps.member.id} {...detailProps} />}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-full min-w-0 flex-col gap-3 p-4 md:w-80 md:shrink-0 md:border-r md:border-gray-200 md:dark:border-gray-800">
            {canEdit && (
              <PlanLimitBanner current={ownerMemberCount} limit={memberLimit} resource="members" />
            )}
            {isLoading && <p className={mutedText}>Loading members…</p>}
            {error && (
              <div className="space-y-2">
                <p role="alert" className={errorText}>
                  {getErrorMessage(error)}
                </p>
                <button type="button" onClick={() => refetch()} className={secondaryButton}>
                  Try again
                </button>
              </div>
            )}
            {!isLoading && !error && members.length === 0 ? (
              <p className={mutedText}>No members yet.</p>
            ) : (
              <MemberList members={members} selectedId={selectedId} onSelect={setSelectedId} query={query} />
            )}
            {isLoadingMore && !isLoading && <p className={mutedText}>Loading more members…</p>}
          </aside>

          {/* On mobile the list fills the screen and the detail panel overlays it. */}
          <main
            className={
              selected
                ? "fixed inset-0 z-20 overflow-y-auto bg-background p-4 md:static md:z-auto md:flex-1 md:p-6"
                : "hidden flex-1 items-center justify-center p-6 md:flex"
            }
          >
            {selected ? (
              <MemberPanel
                key={selected.id}
                treeId={treeId}
                photoUploadsEnabled={photoUploadsEnabled}
                member={selected}
                members={members}
                canEdit={canEdit}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <p className={mutedText}>
                {members.length > 0
                  ? "Select a member to see their details."
                  : "Your family members will appear here."}
              </p>
            )}
          </main>
        </div>
      )}

      {isGraph && !isDesktop && (
        <BottomSheet
          open={detailProps !== null}
          onClose={closeDetails}
          label={selected ? `${memberFullName(selected)} details` : "Member details"}
          onSnapChange={setSheetSnap}
        >
          {detailProps && <MemberDetailBody key={detailProps.member.id} {...detailProps} />}
        </BottomSheet>
      )}

      <Dialog
        open={adding}
        onClose={closeAdd}
        title={addLink ? `Add a relative of ${memberFullName(addLink.member)}` : "Add member"}
        variant="drawer"
      >
        {atLimit ? (
          <div className="space-y-4">
            <PlanLimitBanner current={ownerMemberCount} limit={memberLimit} resource="members" />
            <button type="button" onClick={closeAdd} className={secondaryButton}>
              Close
            </button>
          </div>
        ) : (
          <MemberPanel
            treeId={treeId}
            photoUploadsEnabled={photoUploadsEnabled}
            members={members}
            canEdit
            link={addLink ?? undefined}
            onClose={closeAdd}
            onAdded={(memberId) => {
              closeAdd();
              // The list view opens the new member; the graph shows it in place.
              if (view === "list") setSelectedId(memberId);
            }}
          />
        )}
      </Dialog>

      {isOwner && (
        <Dialog
          open={activityOpen}
          onClose={() => setActivityOpen(false)}
          title="Activity"
          variant="drawer"
        >
          <ActivityPanel treeId={treeId} onClose={() => setActivityOpen(false)} />
        </Dialog>
      )}

      {canEdit && (
        <DeleteMemberDialog
          treeId={treeId}
          member={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      <ShareSheet
        treeId={treeId}
        treeName={name}
        open={treeDialog === "shareMenu"}
        onClose={() => setTreeDialog(null)}
        onInvite={() => setTreeDialog("share")}
      />
      <ShareDialog
        tree={tree.data}
        open={treeDialog === "share"}
        onClose={() => setTreeDialog(null)}
      />

      {isOwner && (
        <>
          <RenameTreeDialog
            tree={summary}
            open={treeDialog === "rename"}
            onClose={() => setTreeDialog(null)}
          />
          <DeleteTreeDialog
            tree={summary}
            open={treeDialog === "delete"}
            onClose={() => setTreeDialog(null)}
            onDeleted={() => router.push("/dashboard")}
          />
        </>
      )}
    </div>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5" cy="10" r="2.2" />
      <circle cx="15" cy="5" r="2.2" />
      <circle cx="15" cy="15" r="2.2" />
      <path d="m7 9 6-3M7 11l6 3" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 10h3.5l2-5 4 10 2-5H18" />
    </svg>
  );
}
