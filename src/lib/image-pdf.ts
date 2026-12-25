/** CSS pixels to PDF points. */
const POINTS_PER_PIXEL = 0.75;
/** The largest page side PDF readers have to support. */
const MAX_PAGE_SIDE = 14_400;

/** A PDF text string: UTF-16 in hex, so any alphabet works. */
function pdfText(text: string): string {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, "0");
  return `<${hex.toUpperCase()}>`;
}

/**
 * A one-page PDF filled by a JPEG. `width` and `height` are the page in CSS
 * pixels; the picture can hold more pixels than that, which makes it print sharp.
 */
export function imagePdf(input: {
  jpeg: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  width: number;
  height: number;
  title: string;
}): Blob {
  const { jpeg, pixelWidth, pixelHeight, title } = input;
  const shrink = Math.min(1, MAX_PAGE_SIDE / (Math.max(input.width, input.height) * POINTS_PER_PIXEL));
  const width = (input.width * POINTS_PER_PIXEL * shrink).toFixed(2);
  const height = (input.height * POINTS_PER_PIXEL * shrink).toFixed(2);

  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const write = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (...content: (string | Uint8Array)[]) => {
    offsets.push(length);
    write(`${offsets.length} 0 obj\n`);
    content.forEach(write);
    write("\nendobj\n");
  };

  const drawing = `q ${width} 0 0 ${height} 0 0 cm /Tree Do Q`;
  write("%PDF-1.4\n");
  write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // Marks the file as binary.
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources << /XObject << /Tree 5 0 R >> >> >>`,
  );
  object(`<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
  object(
    `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    jpeg,
    "\nendstream",
  );
  object(`<< /Title ${pdfText(title)} /Producer (FamilyForest) >>`);

  const tableStart = length;
  const size = offsets.length + 1;
  const rows = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  write(`xref\n0 ${size}\n0000000000 65535 f \n${rows}`);
  write(`trailer\n<< /Size ${size} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
