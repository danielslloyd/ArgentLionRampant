// Document model: one design = field + ordered layers (ordinaries and charge groups).
import { SHAPES, shapeSize, fessPoint, isShield, chargeBox } from "./geometry/shapes.js";

export const FORMAT = "argent-lion-rampant";
export const VERSION = 1;

let counter = 0;
export const uid = (p = "l") => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`;

export function createDoc(mode = "strict") {
  const shield = mode === "strict" || mode === "fantasy";
  return {
    format: FORMAT,
    version: VERSION,
    name: "",
    mode,
    region: "any",
    shape: shield ? "heater" : "rect",
    ratio: [3, 2],
    rendition: "vivid",
    outline: true,
    finish: "gloss",
    field: { type: "plain", tinctures: ["argent", "gules", "azure"], line: "straight", count: 6 },
    layers: [],
  };
}

export function ordinaryLayer(type, tincture, extra = {}) {
  return { id: uid("o"), kind: "ordinary", type, tincture, line: "straight", size: 1, ...extra };
}

export function chargeLayer(charge, tincture, extra = {}) {
  return { id: uid("c"), kind: "charge", charge, tincture, second: null, count: 1, arrangement: "auto", placement: "field", size: 1, rotation: 0, flip: false, ...extra };
}

export function geometryContext(doc) {
  const { W, H } = shapeSize(doc.shape, doc.ratio);
  const fp = fessPoint(doc.shape, W, H);
  const shield = isShield(doc.shape);
  const ref = shield ? W : Math.min(W, H);
  const shapeOpt = doc.shape === "gonfalon" && doc.points ? { points: doc.points } : {};
  const cb = chargeBox(doc.shape, W, H, shapeOpt);
  return { W, H, fx: fp.x, fy: fp.y, ref, shield, shape: SHAPES[doc.shape] ? doc.shape : "rect", shapeOpt, chargeBox: cb };
}

export function clone(doc) {
  return JSON.parse(JSON.stringify(doc));
}

// Accept older or hand-edited files: fill gaps, drop unknown junk.
export function normalizeDoc(raw) {
  const base = createDoc(raw?.mode || "strict");
  if (!raw || typeof raw !== "object") return base;
  const doc = { ...base, ...raw, format: FORMAT, version: VERSION };
  doc.field = { ...base.field, ...(raw.field || {}) };
  if (!Array.isArray(doc.field.tinctures) || !doc.field.tinctures.length) doc.field.tinctures = base.field.tinctures;
  doc.layers = Array.isArray(raw.layers) ? raw.layers.filter((l) => l && (l.kind === "ordinary" || l.kind === "charge")).map((l) => ({ id: l.id || uid(l.kind[0]), ...l })) : [];
  if (!SHAPES[doc.shape]) doc.shape = base.shape;
  if (!Array.isArray(doc.ratio) || doc.ratio.length !== 2) doc.ratio = [3, 2];
  return doc;
}
