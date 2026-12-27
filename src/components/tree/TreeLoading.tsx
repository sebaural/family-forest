"use client";

import { useEffect } from "react";
import { mutedText } from "@/components/ui/styles";

const block = "rounded bg-gray-200 motion-safe:animate-pulse dark:bg-gray-800";
const card = `h-16 w-14 sm:h-20 sm:w-20 ${block}`;

/** Placeholder for the canvas: also shown by TreeWorkspace while the graph code loads. */
export function TreeCanvasLoading() {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 p-6">
      <div aria-hidden className="flex flex-col items-center gap-6">
        {[2, 3, 4].map((count) => (
          <div key={count} className="flex gap-4 sm:gap-6">
            {Array.from({ length: count }, (_, index) => (
              <div key={index} className={card} />
            ))}
          </div>
        ))}
      </div>
      <p role="status" className={mutedText}>
        Opening your tree…
      </p>
    </div>
  );
}

/** Outline of TreeWorkspace (same header height, so nothing jumps) while the tree is fetched. */
export function TreeLoading() {
  // Download the graph code during the wait rather than after it. A failure
  // here is harmless: TreeWorkspace imports it again.
  useEffect(() => {
    import("@/components/tree-canvas/TreeCanvas").catch(() => undefined);
  }, []);

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <div aria-hidden className="shrink-0 space-y-2 border-b border-gray-200 px-4 py-2.5 dark:border-gray-800">
        <div className="flex h-10 items-center gap-3 md:h-11">
          <div className="space-y-1.5">
            <div className={`h-5 w-32 ${block}`} />
            <div className={`h-3 w-20 ${block}`} />
          </div>
          <div className={`hidden h-9 w-56 md:block ${block}`} />
          <div className="ml-auto hidden gap-2 md:flex">
            <div className={`h-9 w-24 ${block}`} />
            <div className={`h-9 w-24 ${block}`} />
            <div className={`h-9 w-24 ${block}`} />
          </div>
        </div>
        <div className="flex gap-2 md:hidden">
          <div className={`h-9 flex-1 ${block}`} />
          <div className={`h-9 w-20 ${block}`} />
        </div>
      </div>
      <TreeCanvasLoading />
    </div>
  );
}
