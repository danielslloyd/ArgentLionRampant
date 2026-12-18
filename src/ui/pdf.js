// A minimal one-page PDF writer: a single raster image centred on a US Letter page. Lossless
// greyscale (Flate) where the browser has CompressionStream, otherwise a JPEG.

const PT = 72; // points per inch
export const LETTER = [8.5 * PT, 11 * PT];

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Encode a canvas as a PDF image: { data, filter, colorSpace }.
async function encodeImage(canvas) {
  if (typeof CompressionStream !== "undefined") {
    const { width: w, height: h } = canvas;
    const rgba = canvas.getContext("2d").getImageData(0, 0, w, h).data;
    const grey = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < grey.length; i += 4, j++) grey[j] = (rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114) | 0;
    return { data: await deflate(grey), filter: "FlateDecode", colorSpace: "DeviceGray" };
  }
  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.95));
  return { data: new Uint8Array(await blob.arrayBuffer()), filter: "DCTDecode", colorSpace: "DeviceRGB" };
}

/**
 * Build a PDF with the canvas fitted inside the page's margins, centred.
 * @param {HTMLCanvasElement} canvas  drawn on an opaque white background
 * @param {{ page?: number[], margin?: number, title?: string }} opts  sizes in points
 */
export async function canvasToPdf(canvas, { page = LETTER, margin = 0.5 * PT, title = "" } = {}) {
  const [pw, ph] = page;
  const { width: iw, height: ih } = canvas;
  const scale = Math.min((pw - 2 * margin) / iw, (ph - 2 * margin) / ih);
  const dw = iw * scale, dh = ih * scale, dx = (pw - dw) / 2, dy = (ph - dh) / 2;
  const img = await encodeImage(canvas);
  const f = (n) => n.toFixed(2);
  const content = `q ${f(dw)} 0 0 ${f(dh)} ${f(dx)} ${f(dy)} cm /Im0 Do Q`;
  const pdfString = (s) => "(" + s.replace(/[^\x20-\x7e]/g, "").replace(/([\\()])/g, "\\$1") + ")";

  const enc = new TextEncoder();
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pw)} ${f(ph)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
    [`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /${img.colorSpace} /BitsPerComponent 8 /Filter /${img.filter} /Length ${img.data.length} >>\nstream\n`, img.data, "\nendstream"],
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    `<< /Producer (Argent Lion Rampant)${title ? ` /Title ${pdfString(title)}` : ""} >>`,
  ];
  const chunks = [];
  let length = 0;
  const push = (part) => { const b = typeof part === "string" ? enc.encode(part) : part; chunks.push(b); length += b.length; };
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const offsets = [];
  objects.forEach((o, i) => {
    offsets.push(length);
    push(`${i + 1} 0 obj\n`);
    (Array.isArray(o) ? o : [o]).forEach(push);
    push("\nendobj\n");
  });
  const xref = length;
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join(""));
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}
