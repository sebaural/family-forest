"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type SheetSnap = "peek" | "half" | "full";

/** Share of the viewport height the sheet shows at each snap point. */
const SNAP_HEIGHT: Record<SheetSnap, number> = { peek: 0.32, half: 0.6, full: 0.92 };
const SNAPS: SheetSnap[] = ["peek", "half", "full"];

/**
 * A draggable sheet along the bottom of the screen (phones). Drag the handle
 * between peek, half and full; dragging below peek closes it. Esc closes it too.
 * Not modal: the graph above stays usable, except at full height, where a
 * backdrop covers it.
 */
export function BottomSheet({
  open,
  onClose,
  label,
  children,
  onSnapChange,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  onSnapChange?: (snap: SheetSnap | null) => void;
}) {
  const [snap, setSnap] = useState<SheetSnap>("peek");
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ y: number; height: number } | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setSnap("peek");
  }, [open]);
  useEffect(() => onSnapChange?.(open ? snap : null), [open, snap, onSnapChange]);
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { y: event.clientY, height: SNAP_HEIGHT[snap] * window.innerHeight };
      setDrag(start.current.height);
    },
    [snap],
  );
  const onPointerMove = useCallback((event: React.PointerEvent) => {
    if (!start.current) return;
    const height = start.current.height + (start.current.y - event.clientY);
    setDrag(Math.max(0, Math.min(height, SNAP_HEIGHT.full * window.innerHeight)));
  }, []);
  const onPointerUp = useCallback(() => {
    if (!start.current || drag === null) return;
    const moved = Math.abs(drag - start.current.height) > 6;
    start.current = null;
    setDrag(null);
    // A tap on the handle steps up a size (wrapping back to peek).
    if (!moved) {
      setSnap((current) => SNAPS[(SNAPS.indexOf(current) + 1) % SNAPS.length]);
      return;
    }
    const share = drag / window.innerHeight;
    if (share < SNAP_HEIGHT.peek * 0.6) return onClose();
    const nearest = SNAPS.reduce((best, candidate) =>
      Math.abs(SNAP_HEIGHT[candidate] - share) < Math.abs(SNAP_HEIGHT[best] - share) ? candidate : best,
    );
    setSnap(nearest);
  }, [drag, onClose]);

  if (!open) return null;
  const height = drag ?? SNAP_HEIGHT[snap] * (typeof window === "undefined" ? 800 : window.innerHeight);

  return (
    <>
      {snap === "full" && drag === null && (
        <div aria-hidden className="fixed inset-0 z-30 bg-black/40" onClick={() => setSnap("half")} />
      )}
      <div
        ref={sheetRef}
        role="dialog"
        aria-label={label}
        className={`fixed inset-x-0 bottom-0 z-40 flex flex-col rounded-t-2xl border-t border-[color:var(--card-border)] bg-[color:var(--card)] shadow-[0_-8px_30px_rgb(0_0_0/0.25)] ${
          drag === null ? "transition-[height] duration-200 ease-out motion-reduce:transition-none" : ""
        }`}
        style={{ height }}
      >
        <div
          role="button"
          tabIndex={0}
          aria-label={`Resize ${label}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp") setSnap((s) => SNAPS[Math.min(SNAPS.indexOf(s) + 1, 2)]);
            if (event.key === "ArrowDown") {
              if (snap === "peek") onClose();
              else setSnap((s) => SNAPS[Math.max(SNAPS.indexOf(s) - 1, 0)]);
            }
          }}
          className="flex shrink-0 cursor-grab touch-none justify-center py-3 active:cursor-grabbing"
        >
          <span className="h-1.5 w-10 rounded-full bg-gray-400/60" />
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-3 top-2 rounded px-2 py-1 text-lg leading-none text-[color:var(--muted)]"
        >
          ×
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </>
  );
}
