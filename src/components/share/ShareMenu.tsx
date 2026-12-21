"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import { errorText, mutedText, secondaryButton } from "@/components/ui/styles";
import { shareTargets, treeShareContent, type ShareTargetId } from "@/lib/share-targets";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";

/**
 * The tree's share link, loaded when a share menu opens. The owner's link is
 * turned on the first time they open it, so it's ready before any click:
 * navigator.share only works inside the click itself.
 */
function useJoinLink(treeId: string, active: boolean) {
  const utils = trpc.useUtils();
  const link = trpc.joinLink.get.useQuery({ treeId }, { enabled: active });
  const enable = trpc.joinLink.enable.useMutation({
    onSuccess: ({ url }) => utils.joinLink.get.setData({ treeId }, (old) => old && { ...old, url }),
  });
  const shouldEnable = active && link.data?.canManage && link.data.url === null;
  const { mutate, isIdle } = enable;
  useEffect(() => {
    if (shouldEnable && isIdle) mutate({ treeId });
  }, [shouldEnable, isIdle, mutate, treeId]);

  return {
    url: link.data?.url ?? null,
    canManage: link.data?.canManage ?? false,
    loading: link.isPending || enable.isPending,
    error: link.error ?? enable.error,
  };
}

const glyph = {
  native: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="15" cy="4.5" r="2" />
      <circle cx="5" cy="10" r="2" />
      <circle cx="15" cy="15.5" r="2" />
      <path d="M6.8 9l6.4-3.5M6.8 11l6.4 3.5" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M8.5 11.5a3 3 0 004.2 0l2.6-2.6a3 3 0 00-4.2-4.2l-1 1M11.5 8.5a3 3 0 00-4.2 0l-2.6 2.6a3 3 0 004.2 4.2l1-1" />
    </svg>
  ),
  bubble: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor">
      <path d="M10 2.5c-4.4 0-8 3-8 6.8 0 2 1 3.8 2.7 5L4 17.5l3.6-1.9c.8.2 1.6.3 2.4.3 4.4 0 8-3 8-6.8s-3.6-6.6-8-6.6z" />
    </svg>
  ),
  mail: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.5" />
      <path d="M3 5.5l7 5.5 7-5.5" />
    </svg>
  ),
  plane: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor">
      <path d="M17.8 3.2L2.6 9.1c-.6.2-.6 1.1 0 1.3l3.7 1.3 1.4 4.5c.2.5.8.7 1.2.3l2.1-1.9 3.8 2.8c.5.3 1.1.1 1.2-.5l2.6-12.6c.1-.7-.5-1.3-1.1-1.1zM7.6 11.4l7.2-5-5.9 6.1-.3 2.6-1-3.7z" />
    </svg>
  ),
};

/** A round badge in each network's colour, so the targets are easy to scan. */
const TARGET_ICON: Record<ShareTargetId, { bg: string; content: ReactNode }> = {
  whatsapp: { bg: "#25D366", content: glyph.bubble },
  facebook: { bg: "#1877F2", content: <span className="text-[15px] font-bold">f</span> },
  x: { bg: "#000000", content: <span className="text-[13px] font-bold">𝕏</span> },
  reddit: { bg: "#FF4500", content: <span className="text-[14px] font-bold">r</span> },
  email: { bg: "#6B7280", content: glyph.mail },
  telegram: { bg: "#229ED9", content: glyph.plane },
  pinterest: { bg: "#E60023", content: <span className="text-[14px] font-bold">P</span> },
  sms: { bg: "#34C759", content: glyph.bubble },
};

function Badge({ bg, children }: { bg?: string; children: ReactNode }) {
  return (
    <span
      aria-hidden
      style={bg ? { backgroundColor: bg } : undefined}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
        bg ? "text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200"
      }`}
    >
      {children}
    </span>
  );
}

interface ShareListProps {
  treeId: string;
  treeName: string;
  /** Only load the link while the menu is showing. */
  active: boolean;
  /** "list" for the desktop dropdown, "grid" for the phone sheet. */
  layout: "list" | "grid";
  onInvite: () => void;
  onDone: () => void;
}

function ShareList({ treeId, treeName, active, layout, onInvite, onDone }: ShareListProps) {
  const { url, canManage, loading, error } = useJoinLink(treeId, active);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  useEffect(() => setCanNativeShare(typeof navigator !== "undefined" && "share" in navigator), []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const content = url ? treeShareContent(url, treeName) : null;
  const targets = content ? shareTargets(content) : [];

  const grid = layout === "grid";
  const itemClass = grid
    ? "flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center text-[11px] leading-tight hover:bg-gray-100 disabled:opacity-50 dark:hover:bg-gray-800"
    : "flex w-full items-center gap-3 px-3 py-1.5 text-left text-sm hover:bg-gray-100 disabled:opacity-50 dark:hover:bg-gray-800";

  const item = (key: string, label: string, icon: ReactNode, onClick: () => void) => (
    <button
      key={key}
      type="button"
      role="menuitem"
      disabled={!content}
      onClick={onClick}
      className={itemClass}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="space-y-2">
      {loading && (
        <p className={`flex items-center gap-2 px-3 ${mutedText}`}>
          <Spinner /> Preparing share link…
        </p>
      )}
      {error && (
        <p role="alert" className={`px-3 ${errorText}`}>
          {getErrorMessage(error)}
        </p>
      )}
      {!loading && !error && !url && (
        <p className={`px-3 ${mutedText}`}>The owner has turned off this tree&apos;s share link.</p>
      )}
      {content && (
        <div className={grid ? "grid grid-cols-4 gap-1" : ""}>
          {canNativeShare &&
            item("native", "Share via…", <Badge>{glyph.native}</Badge>, () => {
              navigator
                .share({ title: content.title, text: content.text, url: content.url })
                .then(onDone, () => {
                  // Cancelled or unsupported: leave the menu open.
                });
            })}
          {item("copy", copied ? "Copied ✓" : "Copy link", <Badge>{glyph.copy}</Badge>, () => {
            void navigator.clipboard.writeText(content.url).then(() => setCopied(true));
          })}
          {targets.map((target) =>
            item(
              target.id,
              target.label,
              <Badge bg={TARGET_ICON[target.id].bg}>{TARGET_ICON[target.id].content}</Badge>,
              () => {
                if (target.external) window.open(target.href, "_blank", "noopener,noreferrer");
                else window.location.href = target.href;
                onDone();
              },
            ),
          )}
        </div>
      )}
      {content && (
        <p className={`px-3 text-xs ${mutedText}`}>
          People who open this link can ask to join as viewers.{" "}
          {canManage ? "You approve each one." : "The owner approves each one."}
        </p>
      )}
      <div className="border-t border-gray-200 pt-1 dark:border-gray-700">
        <button
          type="button"
          role="menuitem"
          onClick={onInvite}
          className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
        >
          <Badge>{glyph.mail}</Badge>
          <span>Invite by email &amp; manage access…</span>
        </button>
      </div>
    </div>
  );
}

/** Desktop: the header's Share button, with the share targets in a dropdown. */
export function ShareMenuButton({
  treeId,
  treeName,
  onInvite,
  buttonClassName,
  children,
}: {
  treeId: string;
  treeName: string;
  onInvite: () => void;
  buttonClassName: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={buttonClassName}
        title="Share"
      >
        {children}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Share tree"
          className="absolute right-0 z-30 mt-1 w-72 rounded border border-gray-200 bg-background py-2 shadow-lg dark:border-gray-700"
        >
          <ShareList
            treeId={treeId}
            treeName={treeName}
            active={open}
            layout="list"
            onDone={() => setOpen(false)}
            onInvite={() => {
              setOpen(false);
              onInvite();
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Phones: the same targets as a grid in a dialog, opened from the dock or the ⋮ menu. */
export function ShareSheet({
  treeId,
  treeName,
  open,
  onClose,
  onInvite,
}: {
  treeId: string;
  treeName: string;
  open: boolean;
  onClose: () => void;
  onInvite: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={`Share “${treeName}”`}>
      <ShareList
        treeId={treeId}
        treeName={treeName}
        active={open}
        layout="grid"
        onDone={onClose}
        onInvite={onInvite}
      />
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={onClose} className={secondaryButton}>
          Close
        </button>
      </div>
    </Dialog>
  );
}
