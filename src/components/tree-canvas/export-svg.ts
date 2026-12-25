import logoTrees from "@/assets/logo-trees.webp";
import { defaultAvatar } from "@/lib/member-format";

const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";

/** Space around the tree, and the header's height at scale 1 (in card pixels). */
const MARGIN_X = 120;
const MARGIN_BOTTOM = 90;
const HEADER_HEIGHT = 190;
/** The image width at which the header is drawn at scale 1. */
const HEADER_BASE_WIDTH = 1800;
const MIN_WIDTH = 900;
/** Side of an embedded picture; cards show them at 40 px, so this stays sharp when enlarged. */
const PICTURE_SIZE = 256;

export interface TreeExportInfo {
  /** The tree's own name, as its page shows it. */
  name: string;
  memberCount: number;
}

export interface TreeDrawing {
  svg: string;
  width: number;
  height: number;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Attributes = Record<string, string | number>;

const round = (value: number) => Math.round(value * 100) / 100;

/** Characters XML 1.0 can't hold; everything else is escaped by XMLSerializer. */
const xmlSafe = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");

function el(parent: Element, tag: string, attributes: Attributes = {}, text?: string): SVGElement {
  const element = document.createElementNS(SVG_NS, tag) as SVGElement;
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, typeof value === "number" ? String(round(value)) : value);
  }
  if (text !== undefined) element.textContent = xmlSafe(text);
  parent.appendChild(element);
  return element;
}

/** Splits a computed colour into an opaque colour and an opacity, which every SVG viewer understands. */
function paint(property: "fill" | "stroke", color: string): Attributes {
  const match = /^rgba?\(([^)]+)\)$/.exec(color);
  if (!match) return { [property]: color };
  const [r, g, b, alpha = "1"] = match[1].split(/[\s,/]+/).filter(Boolean);
  const attributes: Attributes = { [property]: `rgb(${r},${g},${b})` };
  if (Number(alpha) < 1) attributes[`${property}-opacity`] = alpha;
  return attributes;
}

const isVisible = (color: string) => color !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(color);

let measuring: CanvasRenderingContext2D | null = null;
function measure(text: string, font: string): TextMetrics {
  measuring ??= document.createElement("canvas").getContext("2d");
  if (!measuring) throw new Error("Canvas isn't available");
  measuring.font = font;
  return measuring.measureText(text);
}

/** Shortens text with "…" until it fits. */
function fitText(text: string, font: string, maxWidth: number): string {
  if (measure(text, font).width <= maxWidth) return text;
  const characters = Array.from(text);
  while (characters.length > 1 && measure(`${characters.join("").trimEnd()}…`, font).width > maxWidth) {
    characters.pop();
  }
  return `${characters.join("").trimEnd()}…`;
}

/**
 * The font list without its browser-only and emoji names: other SVG viewers
 * trip over those, and emoji are found without them.
 */
const portableFonts = (family: string) =>
  family
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "ui-sans-serif" && !/emoji|symbol/i.test(name))
    .join(", ") || "sans-serif";

const fontOf = (style: CSSStyleDeclaration) => `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

interface TextLine {
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The lines the browser broke a text node into, in client coordinates. */
function textLines(node: Text): TextLine[] {
  const lines: TextLine[] = [];
  const range = document.createRange();
  let offset = 0;
  for (const character of Array.from(node.data)) {
    range.setStart(node, offset);
    offset += character.length;
    range.setEnd(node, offset);
    const rects = range.getClientRects();
    const rect = rects[rects.length - 1];
    const line = lines[lines.length - 1];
    if (!rect || rect.width === 0) {
      // Part of the previous glyph (emoji sequences), or a collapsed space.
      if (line && character.trim()) line.text += character;
      continue;
    }
    if (line && Math.abs(rect.top - line.top) < rect.height / 2) {
      line.text += character;
      line.left = Math.min(line.left, rect.left);
      line.right = Math.max(line.right, rect.right);
    } else {
      lines.push({ text: character, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
    }
  }
  return lines.filter((line) => line.text.trim());
}

/** What the text's own box shows of those lines: clamped or cut-off text ends in "…". */
function visibleLines(lines: TextLine[], clip: DOMRect | null, font: string, zoom: number): TextLine[] {
  if (!clip) return lines;
  const shown = lines.filter((line) => (line.top + line.bottom) / 2 < clip.bottom);
  const hidesLines = shown.length < lines.length;
  return shown.map((line, index) => {
    const cut = line.right > clip.right + zoom || (hidesLines && index === shown.length - 1);
    if (!cut) return line;
    const limit = (clip.right - clip.left) / zoom;
    const text = fitText(`${line.text.trimEnd()}${hidesLines ? " " : ""}`, font, limit - 1);
    const ended = text.endsWith("…") ? text : fitText(`${text.trimEnd()}…`, font, limit);
    const width = measure(ended, font).width * zoom;
    // Clamped text stays centred; a single cut-off line starts at the left edge.
    const left = hidesLines ? (clip.left + clip.right - width) / 2 : Math.max(line.left, clip.left);
    return { ...line, text: ended, left, right: left + width };
  });
}

async function loadBlob(src: string): Promise<Blob> {
  // The page may have cached the picture without CORS headers, so skip the cache.
  const sameOrigin = new URL(src, window.location.href).origin === window.location.origin;
  const response = await fetch(src, {
    cache: sameOrigin ? "default" : "reload",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Picture failed to load (${response.status})`);
  return response.blob();
}

/** A picture as a data URL, in a format every SVG viewer reads. `square` crops it like object-cover. */
async function pictureData(src: string, square: boolean): Promise<string> {
  const bitmap = await createImageBitmap(await loadBlob(src));
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = square ? Math.min(PICTURE_SIZE, side) : bitmap.width;
  canvas.height = square ? canvas.width : bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas isn't available");
  context.imageSmoothingQuality = "high";
  if (square) {
    const left = (bitmap.width - side) / 2;
    const top = (bitmap.height - side) / 2;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, left, top, side, side, 0, 0, canvas.width, canvas.height);
  } else {
    context.drawImage(bitmap, 0, 0);
  }
  bitmap.close();
  return square ? canvas.toDataURL("image/jpeg", 0.92) : canvas.toDataURL("image/png");
}

/** Embeds each different picture once, as a unit-sized circle the cards refer to. */
class Pictures {
  private ids = new Map<string, string>();
  constructor(private defs: Element) {
    const clip = el(defs, "clipPath", { id: "round" });
    el(clip, "circle", { cx: 50, cy: 50, r: 50 });
  }

  /** Loads every picture up front; one that can't be loaded becomes its default avatar. */
  async load(images: HTMLImageElement[]) {
    const fallbacks = new Map(
      images.map((image) => [image.src, image.dataset.fallback ?? defaultAvatar(null)]),
    );
    const loaded = await Promise.all(
      Array.from(fallbacks, async ([src, fallback]) => {
        try {
          return [src, await pictureData(src, true)] as const;
        } catch (error) {
          console.warn("Using the default avatar in the export", error);
          return [src, await pictureData(fallback, true)] as const;
        }
      }),
    );
    loaded.forEach(([src, data], index) => {
      const id = `picture-${index}`;
      const group = el(this.defs, "g", { id, "clip-path": "url(#round)" });
      const image = el(group, "image", { width: 100, height: 100 });
      image.setAttributeNS(XLINK_NS, "xlink:href", data);
      this.ids.set(src, id);
    });
  }

  draw(parent: Element, src: string, box: Box) {
    const id = this.ids.get(src);
    if (!id) return;
    const use = el(parent, "use", {
      transform: `translate(${round(box.x)} ${round(box.y)}) scale(${box.width / 100})`,
    });
    use.setAttributeNS(XLINK_NS, "xlink:href", `#${id}`);
  }
}

/**
 * Redraws one card from what the browser shows: boxes, pictures and lines of
 * text, exactly where they are. Elements marked data-export="skip" are left out.
 */
function drawElement(element: Element, parent: Element, toBox: (rect: DOMRect) => Box, zoom: number, pictures: Pictures) {
  if (!(element instanceof HTMLElement) || element.dataset.export === "skip") return;
  if (element.classList.contains("react-flow__handle")) return;
  const style = getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return;

  const box = toBox(element.getBoundingClientRect());
  if (element instanceof HTMLImageElement) {
    pictures.draw(parent, element.src, box);
    return;
  }

  const opacity = Number(style.opacity);
  const group = opacity < 1 ? el(parent, "g", { opacity }) : parent;

  const border = style.borderTopStyle === "none" ? 0 : parseFloat(style.borderTopWidth) || 0;
  const hasBorder = border > 0 && isVisible(style.borderTopColor);
  if (hasBorder || isVisible(style.backgroundColor)) {
    const inset = hasBorder ? border / 2 : 0;
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.width / 2, box.height / 2);
    el(group, "rect", {
      x: box.x + inset,
      y: box.y + inset,
      width: box.width - inset * 2,
      height: box.height - inset * 2,
      rx: Math.max(radius - inset, 0),
      ...(isVisible(style.backgroundColor) ? paint("fill", style.backgroundColor) : { fill: "none" }),
      ...(hasBorder ? { ...paint("stroke", style.borderTopColor), "stroke-width": border } : {}),
    });
  }

  const clip = style.overflowX === "visible" ? null : element.getBoundingClientRect();
  for (const child of Array.from(element.childNodes)) {
    if (child instanceof Text) {
      const font = fontOf(style);
      for (const line of visibleLines(textLines(child), clip, font, zoom)) {
        const position = toBox(new DOMRect(line.left, line.top, line.right - line.left, line.bottom - line.top));
        const metrics = measure(line.text, font);
        const ascent = metrics.fontBoundingBoxAscent;
        const lineHeight = ascent + metrics.fontBoundingBoxDescent;
        el(
          group,
          "text",
          {
            // Anchored in the middle, so a viewer without this font still centres it.
            x: position.x + position.width / 2,
            y: position.y + (position.height * ascent) / lineHeight,
            "text-anchor": "middle",
            "font-family": portableFonts(style.fontFamily),
            "font-size": parseFloat(style.fontSize),
            "font-weight": style.fontWeight,
            ...paint("fill", style.color),
          },
          line.text.trim(),
        );
      }
    } else if (child instanceof Element) {
      drawElement(child, group, toBox, zoom, pictures);
    }
  }
}

const SHAPES = new Set(["g", "path", "circle", "rect", "line"]);
const GEOMETRY = ["d", "cx", "cy", "r", "x", "y", "width", "height", "rx", "x1", "y1", "x2", "y2", "transform"];

/** Copies a line's own SVG with its colours filled in; click areas and hover labels stay behind. */
function copyLine(source: Element, parent: Element) {
  if (source.matches(".react-flow__edge-interaction, .ff-edge-label") || !SHAPES.has(source.localName)) return;
  const style = getComputedStyle(source);
  const attributes: Attributes = {};
  for (const name of GEOMETRY) {
    const value = source.getAttribute(name);
    if (value !== null) attributes[name] = value;
  }
  if (Number(style.opacity) < 1) attributes.opacity = style.opacity;
  if (source.localName !== "g") {
    Object.assign(attributes, paint("fill", style.fill));
    if (style.stroke !== "none") {
      Object.assign(attributes, paint("stroke", style.stroke), { "stroke-width": parseFloat(style.strokeWidth) });
      if (style.strokeDasharray !== "none") {
        attributes["stroke-dasharray"] = style.strokeDasharray.replace(/px/g, "");
      }
    }
  }
  const copy = el(parent, source.localName, attributes);
  for (const child of Array.from(source.children)) copyLine(child, copy);
}

/** The logo at the top left, and the tree's name and size centred beside it. */
function drawHeader(
  root: Element,
  { name, memberCount }: TreeExportInfo,
  { width, scale, logo }: { width: number; scale: number; logo: string | null },
) {
  const body = getComputedStyle(document.body);
  const tokens = getComputedStyle(document.documentElement);
  const foreground = body.color;
  const muted = tokens.getPropertyValue("--muted").trim() || foreground;
  const family = portableFonts(body.fontFamily);
  const text = (content: string, x: number, y: number, size: number, weight: number, fill: string, anchor: string) =>
    el(
      root,
      "text",
      {
        x,
        y,
        "text-anchor": anchor,
        "font-family": family,
        "font-size": size,
        "font-weight": String(weight),
        ...paint("fill", fill),
      },
      content,
    );

  const left = 40 * scale;
  const treesWidth = 84 * scale;
  const treesHeight = 56 * scale;
  const brandSize = 38 * scale;
  if (logo) {
    const image = el(root, "image", { x: left, y: 36 * scale, width: treesWidth, height: treesHeight });
    image.setAttributeNS(XLINK_NS, "xlink:href", logo);
  }
  const brandLeft = left + (logo ? treesWidth + 6 * scale : 0);
  text("FamilyForest", brandLeft, 78 * scale, brandSize, 600, foreground, "start");

  // Keeps the centred name clear of the logo, and of the same space on the right.
  const brandRight = brandLeft + measure("FamilyForest", `600 ${brandSize}px ${family}`).width;
  const maxWidth = width - (brandRight + 32 * scale) * 2;
  const titleSize = 38 * scale;
  const title = fitText(name.trim() || "Family tree", `700 ${titleSize}px ${family}`, maxWidth);
  text(title, width / 2, 72 * scale, titleSize, 700, foreground, "middle");
  const count = `${memberCount} ${memberCount === 1 ? "member" : "members"}`;
  text(count, width / 2, 106 * scale, 22 * scale, 400, muted, "middle");
}

/**
 * Draws the whole tree as one self-contained SVG, whatever the current pan and
 * zoom: canvas colour, header, lines, then cards. It uses only plain shapes,
 * text and images (no foreignObject), so image editors can open it too.
 */
export async function buildTreeSvg(container: HTMLElement, info: TreeExportInfo): Promise<TreeDrawing | null> {
  const viewport = container.querySelector<HTMLElement>(".react-flow__viewport");
  const cards = Array.from(container.querySelectorAll<HTMLElement>(".react-flow__node"));
  if (!viewport || cards.length === 0) return null;

  const root = document.createElementNS(SVG_NS, "svg");
  const defs = el(root, "defs");
  const pictures = new Pictures(defs);
  const [logo] = await Promise.all([
    pictureData(logoTrees.src, false).catch(() => null),
    pictures.load(cards.flatMap((card) => Array.from(card.querySelectorAll("img")))),
  ]);

  // Undo the pan and zoom: the viewport's top-left corner is the canvas's origin.
  const origin = viewport.getBoundingClientRect();
  const zoom = origin.width / viewport.offsetWidth || 1;
  const toBox = (rect: DOMRect): Box => ({
    x: (rect.left - origin.left) / zoom,
    y: (rect.top - origin.top) / zoom,
    width: rect.width / zoom,
    height: rect.height / zoom,
  });

  const lines = Array.from(container.querySelectorAll<SVGGElement>("g.react-flow__edge"));
  const boxes: Box[] = [
    ...cards.map((card) => toBox(card.getBoundingClientRect())),
    ...lines.flatMap((line) =>
      Array.from(line.querySelectorAll<SVGPathElement>("path.react-flow__edge-path"), (path) => path.getBBox()),
    ),
  ];
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const treeWidth = Math.max(...boxes.map((box) => box.x + box.width)) - left;
  const treeHeight = Math.max(...boxes.map((box) => box.y + box.height)) - top;

  const width = Math.ceil(Math.max(treeWidth + MARGIN_X * 2, MIN_WIDTH));
  const scale = Math.min(Math.max(width / HEADER_BASE_WIDTH, 0.6), 3);
  const headerHeight = HEADER_HEIGHT * scale;
  const height = Math.ceil(headerHeight + treeHeight + MARGIN_BOTTOM);

  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  root.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const canvasColor = getComputedStyle(document.documentElement).getPropertyValue("--canvas").trim();
  el(root, "title", {}, info.name);
  el(root, "rect", { width, height, fill: canvasColor || "#ffffff" });
  drawHeader(root, info, { width, scale, logo });

  const tree = el(root, "g", {
    transform: `translate(${round((width - treeWidth) / 2 - left)} ${round(headerHeight - top)})`,
  });
  for (const line of lines) copyLine(line, tree);
  for (const card of cards) {
    for (const child of Array.from(card.children)) drawElement(child, tree, toBox, zoom, pictures);
  }

  return { svg: new XMLSerializer().serializeToString(root), width, height };
}
