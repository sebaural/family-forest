"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const MIN_THUMB_PX = 32;

/**
 * Scrolls its content with a scroll bar that stays visible while there is more
 * to see. Some browsers hide their own bar until you scroll, and CSS can't turn
 * that off everywhere, so this one is drawn. Wheel, touch and keys scroll as
 * usual. Fills its nearest positioned parent.
 */
export function ScrollArea({
  className = "",
  barClassName = "right-0",
  children,
}: {
  className?: string;
  /** Where the bar sits across the area; the far right unless given. */
  barClassName?: string;
  children: ReactNode;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  /** Null when everything fits. */
  const [thumb, setThumb] = useState<{ top: number; height: number } | null>(null);

  const measure = useCallback(() => {
    const view = viewportRef.current;
    if (!view) return;
    const { clientHeight, scrollHeight, scrollTop } = view;
    const range = scrollHeight - clientHeight;
    if (range <= 1) return setThumb(null);
    const height = Math.max(MIN_THUMB_PX, (clientHeight * clientHeight) / scrollHeight);
    setThumb({ height, top: (scrollTop / range) * (clientHeight - height) });
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (viewportRef.current) observer.observe(viewportRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [measure]);

  /** Puts the thumb's top edge at this screen position, less where it was grabbed. */
  const scrollToPointer = (clientY: number) => {
    const view = viewportRef.current;
    const track = trackRef.current;
    if (!view || !track || !thumb || grab.current === null) return;
    const top = clientY - track.getBoundingClientRect().top - grab.current;
    view.scrollTop = (top / (view.clientHeight - thumb.height)) * (view.scrollHeight - view.clientHeight);
  };

  return (
    <div className="absolute inset-0">
      <div
        ref={viewportRef}
        onScroll={measure}
        className="h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={contentRef} className={className}>
          {children}
        </div>
      </div>
      {thumb && (
        <div
          ref={trackRef}
          aria-hidden
          data-testid="scroll-bar"
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
            const onThumb = y >= thumb.top && y <= thumb.top + thumb.height;
            // A press on the track brings the thumb's middle there.
            grab.current = onThumb ? y - thumb.top : thumb.height / 2;
            scrollToPointer(event.clientY);
          }}
          onPointerMove={(event) => scrollToPointer(event.clientY)}
          onPointerUp={() => (grab.current = null)}
          onPointerCancel={() => (grab.current = null)}
          className={`absolute inset-y-0 w-3 touch-none bg-gray-200 dark:bg-gray-800 ${barClassName}`}
        >
          <div
            style={{ top: thumb.top, height: thumb.height }}
            className="absolute inset-x-0.5 rounded-full bg-gray-500 hover:bg-gray-600 dark:bg-gray-500 dark:hover:bg-gray-400"
          />
        </div>
      )}
    </div>
  );
}
