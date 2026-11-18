// The rule of tincture: metal should not lie on metal, nor colour on colour. Furs, "proper" and
// counterchanged charges are exempt, as is anything lying across a party (divided) field. In the open
// modes the same check runs as a plain contrast warning.
import { layout } from "./render/svg.js";
import { divisionParts } from "./geometry/divisions.js";
import { tinctureClass, tinctureName, hexFor, luminance } from "./tinctures.js";
import { getCharge } from "./charges/index.js";
import { ORDINARIES } from "./geometry/ordinaries.js";
import { MODES } from "./modes.js";

function inPoly(pt, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function fieldSlotAt(pt, parts) {
  let slot = 0;
  for (const p of parts) if (inPoly(pt, p.reg.pts)) slot = p.slot;
  return slot;
}

function contrastProblem(top, ground, strict) {
  const a = tinctureClass(top), b = tinctureClass(ground);
  if (!a || !b) return null;
  if (["fur", "proper", "counterchanged"].includes(a) || ["fur", "proper", "counterchanged"].includes(b)) return null;
  if (strict) {
    if (a === "metal" && b === "metal") return "metal on metal";
    if (a === "colour" && b === "colour") return "colour on colour";
    return null;
  }
  const la = luminance(hexFor(top)), lb = luminance(hexFor(ground));
  const ratio = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  return ratio < 1.7 ? "low contrast" : null;
}

export function checkTinctures(doc) {
  const mode = MODES[doc.mode] || MODES.strict;
  const strict = mode.rule === true || mode.rule === "advice";
  const level = mode.rule === true ? "violation" : "advice";
  const L = layout(doc);
  const field = doc.field || {};
  const tins = field.tinctures || ["argent"];
  const parts = divisionParts(field, L.ctx);
  const party = (field.type || "plain") !== "plain";
  const issues = [];
  const below = []; // ordinaries already drawn, for charges lying on them

  const groundAt = (pt) => {
    for (let i = below.length - 1; i >= 0; i--) {
      const { layer, geo } = below[i];
      if (geo.parts?.some((reg) => inPoly(pt, reg.pts))) return { tincture: layer.fimbriation?.tincture || layer.tincture, what: ORDINARIES[layer.type]?.label.toLowerCase() || layer.type };
    }
    return { tincture: tins[fieldSlotAt(pt, parts)] ?? tins[0], what: "field", slot: fieldSlotAt(pt, parts) };
  };

  for (const l of doc.layers) {
    if (l.hidden) continue;
    if (l.kind === "ordinary") {
      const geo = L.ordinaryGeo[l.id];
      if (!party) {
        const ground = tins[0];
        const top = l.fimbriation?.tincture || l.tincture;
        const p = contrastProblem(top, ground, strict);
        if (p) {
          const name = ORDINARIES[l.type]?.label.toLowerCase() || l.type;
          const cousu = l.type === "chief" && p === "colour on colour";
          issues.push({ layer: l.id, level, rule: p, message: `${cap(name)} ${tinctureName(top)} on a ${tinctureName(ground)} field is ${p}${cousu ? ' (a chief like this is sometimes blazoned "cousu")' : ""}.` });
        }
      }
      if (geo) below.push({ layer: l, geo });
      continue;
    }
    if (l.kind !== "charge") continue;
    const c = getCharge(l.charge);
    const slots = L.charges[l.id] || [];
    if (!slots.length) continue;
    let ground;
    if (l.placement?.startsWith("on:")) {
      const o = doc.layers.find((x) => x.id === l.placement.slice(3));
      if (!o) continue;
      ground = { tincture: o.tincture, what: ORDINARIES[o.type]?.label.toLowerCase() || o.type };
    } else {
      // all charges of a group must sit on the same tincture for the rule to apply
      const grounds = new Set();
      let g0 = null;
      for (const s of slots.slice(0, 40)) {
        for (const [dx, dy] of [[0, 0], [-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]]) {
          const g = groundAt([s.x + dx * s.s, s.y + dy * s.s]);
          grounds.add(g.tincture + "|" + g.what);
          g0 = g0 || g;
        }
      }
      if (grounds.size > 1) continue; // lies across a party field or an ordinary: exempt
      ground = g0;
    }
    const p = contrastProblem(l.tincture, ground.tincture, strict);
    if (p) issues.push({ layer: l.id, level, rule: p, message: `${cap(c?.name || "Charge")} ${tinctureName(l.tincture)} on ${ground.what === "field" ? "a" : "the"} ${tinctureName(ground.tincture)} ${ground.what} is ${p}.` });
  }
  return issues;
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
