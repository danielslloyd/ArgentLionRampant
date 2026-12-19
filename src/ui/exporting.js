// Export: SVG (with credits in <metadata>), PNG at several sizes (flat or cloth), project JSON.
import { renderDoc } from "../render/svg.js";
import { svgToImage, renderClothStill, hangFor } from "../render/cloth.js";
import { isShield } from "../geometry/shapes.js";
import { blazon } from "../blazon.js";
import { getCharge, ensureLoaded, sourceCredit } from "../charges/index.js";
import { download } from "./dom.js";
import { canvasToPdf, LETTER } from "./pdf.js";

export function creditsFor(doc) {
  const seen = new Map();
  for (const l of doc.layers) {
    if (l.kind !== "charge" || l.hidden) continue;
    const c = sourceCredit(getCharge(l.charge));
    if (c) seen.set(c.file, c);
  }
  return [...seen.values()];
}

export function creditText(doc) {
  const cr = creditsFor(doc);
  if (!cr.length) return "";
  const wc = cr.filter((c) => c.kind === "commons"), hd = cr.filter((c) => c.kind === "heraldicon"), art = cr.filter((c) => c.kind === "art");
  return [
    wc.length ? "Charges from Wikimedia Commons: " + wc.map((c) => `${c.name} — "${c.file}" by ${c.author}, ${c.license}${c.licenseUrl ? ` (${c.licenseUrl})` : ""}`).join("; ") : "",
    hd.length ? "Charges from Heraldicon (heraldicon.org): " + hd.map((c) => `${c.name} — "${c.file}" by ${c.author}, ${c.license}${c.licenseUrl ? ` (${c.licenseUrl})` : ""}, ${c.descUrl}`).join("; ") : "",
    art.length ? "Other charge artwork: " + art.map((c) => `${c.name} — ${c.author}`).join("; ") : "",
  ].filter(Boolean).join("\n");
}

const slug = (doc) => (doc.name || blazon(doc).slice(0, 48)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "design";

export async function exportSvg(doc) {
  await ensureLoaded(doc.layers.map((l) => l.charge).filter(Boolean));
  const meta = `${blazon(doc)}\nMade with Argent Lion Rampant.${creditText(doc) ? "\n" + creditText(doc) : ""}`;
  const svg = renderDoc(doc, { idPrefix: "x", metadata: meta });
  download(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<!-- ${meta.replace(/--/g, "–")} -->\n` + svg], { type: "image/svg+xml" }), slug(doc) + ".svg");
}

export async function pngBlob(doc, width = 1024, { cloth = false, type = "image/png" } = {}) {
  await ensureLoaded(doc.layers.map((l) => l.charge).filter(Boolean));
  const svg = renderDoc(doc, { idPrefix: "p", width });
  const img = await svgToImage(svg);
  const w = width, h = Math.round((img.height / img.width) * width);
  let canvas = document.createElement("canvas");
  if (cloth && !isShield(doc.shape)) {
    canvas = await renderClothStill(img, w, hangFor(doc));
  } else {
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (type === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, 0, 0, w, h);
  }
  return new Promise((res) => canvas.toBlob(res, type, 0.92));
}

export async function exportPng(doc, width, opts) {
  const blob = await pngBlob(doc, width, opts);
  download(blob, `${slug(doc)}-${width}${opts?.cloth ? "-cloth" : ""}.${opts?.type === "image/jpeg" ? "jpg" : "png"}`);
}

// A colouring sheet: the design as black line art on white (every outline drawn, no colour),
// on a US Letter page at 300 dpi, turned to landscape for wide designs.
export async function exportColoringSheet(doc) {
  await ensureLoaded(doc.layers.map((l) => l.charge).filter(Boolean));
  const svg = renderDoc(doc, { idPrefix: "c", lineArt: true, width: 1000 });
  const img = await svgToImage(svg);
  const landscape = img.width > img.height;
  const page = landscape ? [LETTER[1], LETTER[0]] : LETTER;
  const margin = 36, dpi = 300;
  const maxW = ((page[0] - 2 * margin) / 72) * dpi, maxH = ((page[1] - 2 * margin) / 72) * dpi;
  const k = Math.min(maxW / img.width, maxH / img.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const pdf = await canvasToPdf(canvas, { page, margin, title: doc.name || blazon(doc) });
  download(pdf, `${slug(doc)}-coloring-sheet.pdf`);
}

export function exportJson(doc) {
  download(new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }), slug(doc) + ".arms.json");
}

export { slug };
