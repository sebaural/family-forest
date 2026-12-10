"use client";

import { getNodesBounds, getViewportForBounds, useReactFlow } from "@xyflow/react";
import { useCallback, type RefObject } from "react";

export type ImageFormat = "svg" | "jpeg";

const PADDING = 40;
const MAX_SIDE = 4096;

function download(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * SVG/JPEG export of the whole tree. Renders the flow's viewport with
 * html-to-image, framed to fit all nodes, like React Flow's "download image"
 * example. Throws when the export fails, so the caller can say so.
 */
export function useTreeExport(containerRef: RefObject<HTMLDivElement | null>) {
  const { getNodes } = useReactFlow();
  return useCallback(
    async (format: ImageFormat) => {
      const viewport = containerRef.current?.querySelector<HTMLElement>(".react-flow__viewport");
      const nodes = getNodes();
      if (!viewport || nodes.length === 0) return;
      const bounds = getNodesBounds(nodes);
      const width = Math.min(MAX_SIDE, Math.ceil(bounds.width + PADDING * 2));
      const height = Math.min(MAX_SIDE, Math.ceil(bounds.height + PADDING * 2));
      const { x, y, zoom } = getViewportForBounds(bounds, width, height, 0.1, 2, `${PADDING}px`);
      const canvas = getComputedStyle(document.documentElement).getPropertyValue("--canvas").trim();
      const options = {
        backgroundColor: canvas || getComputedStyle(document.body).backgroundColor || "#ffffff",
        width,
        height,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate(${x}px, ${y}px) scale(${zoom})`,
        },
      };
      // Loaded on first export, so it isn't part of the Graph view's bundle.
      const { toJpeg, toSvg } = await import("html-to-image");
      const dataUrl =
        format === "svg" ? await toSvg(viewport, options) : await toJpeg(viewport, { ...options, quality: 0.95 });
      download(dataUrl, `family-tree.${format}`);
    },
    [containerRef, getNodes],
  );
}
