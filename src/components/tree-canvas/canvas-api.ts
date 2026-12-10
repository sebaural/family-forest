import type { ImageFormat } from "@/components/tree-canvas/tree-export";

/**
 * What the workspace's header, dock and search can ask the canvas to do. The
 * canvas fills in a ref with these once React Flow is ready.
 */
export interface CanvasApi {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  centerOn: (memberId: string) => void;
  resetLayout: () => void;
  exportImage: (format: ImageFormat) => Promise<void>;
}
