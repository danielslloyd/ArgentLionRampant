// The distinct tinctures a design actually shows, and recolouring every use of one of them.
import { divisionSlots } from "./geometry/divisions.js";
import { getCharge } from "./charges/index.js";

// Each use of a tincture in the document, as [get, set] pairs over the live document.
function uses(doc) {
  const out = [];
  const f = doc.field || {};
  const tins = f.tinctures || [];
  const type = f.type || "plain";
  const slots = type === "bands-h" || type === "bands-v"
    ? [...new Set(f.bandSlots?.length ? f.bandSlots : (f.weights || [1, 1, 1]).map((_, i) => i))]
    : [...Array(type === "plain" ? 1 : divisionSlots(f)).keys()];
  for (const k of slots) if (tins[k]) out.push([() => tins[k], (v) => { tins[k] = v; }]);
  for (const l of doc.layers || []) {
    if (l.hidden) continue;
    out.push([() => l.tincture, (v) => { l.tincture = v; }]);
    if (l.kind === "charge" && l.second && getCharge(l.charge)?.slots?.includes("second")) out.push([() => l.second, (v) => { l.second = v; }]);
    if (l.kind === "ordinary" && l.fimbriation?.tincture) out.push([() => l.fimbriation.tincture, (v) => { l.fimbriation.tincture = v; }]);
  }
  return out;
}

// Distinct tinctures in order of first appearance (field first), leaving out "counterchanged".
export function usedTinctures(doc) {
  const seen = [];
  for (const [get] of uses(doc)) {
    const t = get();
    if (t && t !== "counterchanged" && !seen.includes(t)) seen.push(t);
  }
  return seen;
}

// Replace every visible use of `from` with `to`. Mutates doc.
export function recolour(doc, from, to) {
  if (!from || !to || from === to) return;
  for (const [get, set] of uses(doc)) if (get() === from) set(to);
}
