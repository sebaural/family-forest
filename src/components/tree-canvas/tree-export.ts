import { buildTreeSvg, type TreeDrawing, type TreeExportInfo } from "@/components/tree-canvas/export-svg";
import { imagePdf } from "@/lib/image-pdf";

export type { TreeExportInfo };
export type ExportFormat = "svg" | "jpeg" | "pdf";

/** Pixels per card pixel: JPEG for screens, PDF for paper. */
const PIXEL_RATIO = { jpeg: 2, pdf: 3 } as const;
const MAX_SIDE = 8192;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers read the file after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** "Pereira 🌳" → "pereira-family-tree"; just "family-tree" when the name has no letters or digits. */
export function exportFilename(treeName: string): string {
  const slug = treeName
    .normalize("NFKC")
    .toLowerCase()
    .replace(new RegExp("[^\\p{L}\\p{M}\\p{N}]+", "gu"), "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-?(family-)?tree$/, "");
  return slug ? `${slug}-family-tree` : "family-tree";
}

/** Paints the drawing as a JPEG, at a lower resolution if the device can't manage the full one. */
async function drawJpeg({ svg, width, height }: TreeDrawing, pixelRatio: number) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const full = Math.min(pixelRatio, MAX_SIDE / Math.max(width, height));
    for (const ratio of [full, full / 2, full / 4]) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const context = canvas.getContext("2d");
      if (!context) continue;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
      if (blob) return { blob, pixelWidth: canvas.width, pixelHeight: canvas.height };
    }
    throw new Error("The picture is too large for this device");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Downloads the whole tree as SVG, JPEG or a one-page PDF. All three come from
 * the same drawing, so they look alike. Throws when the export fails, so the
 * caller can say so.
 */
export async function exportTree(container: HTMLElement, format: ExportFormat, info: TreeExportInfo) {
  const drawing = await buildTreeSvg(container, info);
  if (!drawing) throw new Error("There is no tree to export");
  const filename = `${exportFilename(info.name)}.${format}`;

  if (format === "svg") {
    const source = `<?xml version="1.0" encoding="UTF-8"?>\n${drawing.svg}`;
    download(new Blob([source], { type: "image/svg+xml;charset=utf-8" }), filename);
    return;
  }
  const { blob, pixelWidth, pixelHeight } = await drawJpeg(drawing, PIXEL_RATIO[format]);
  if (format === "jpeg") {
    download(blob, filename);
    return;
  }
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const { width, height } = drawing;
  download(imagePdf({ jpeg, pixelWidth, pixelHeight, width, height, title: info.name }), filename);
}
