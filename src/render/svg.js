// Render a document to an SVG string. Pure (no DOM), so it runs in the browser, in tests and in
// export. Commons charge templates must be loaded first (charges/index.js ensureLoaded); missing
// ones draw as a dashed placeholder.
import { outlinePath, widthAt } from "../geometry/shapes.js";
import { divisionParts, divisionSlots } from "../geometry/divisions.js";
import { ordinaryGeometry, fieldFrame, FRAME_ORDINARIES } from "../geometry/ordinaries.js";
import { regionPath, region } from "../geometry/regions.js";
import { polyPath, styleEdge } from "../geometry/lines.js";
import { arrangeGroup } from "../geometry/arrange.js";
import { geometryContext } from "../model.js";
import { TINCTURES, hexFor, inkFor, isHex } from "../tinctures.js";
import { furPattern } from "./furs.js";
import { getCharge, templateFor } from "../charges/index.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const r1 = (n) => Math.round(n * 10) / 10;

// Outline of the shape as a polygon (clockwise), used for bordures, orles and arrangements.
export function contour(ctx, steps = 90) {
  const { W, H, shape } = ctx;
  if (!ctx.shield && (shape === "rect" || shape === "gonfalon")) return [[0, 0], [W, 0], [W, H], [0, H]];
  const right = [], left = [];
  for (let i = 0; i <= steps; i++) {
    const y = (H * i) / steps;
    const [a, b] = widthAt(shape, W, H, Math.min(H - 0.01, Math.max(0.01, y)));
    right.push([b, y]); left.push([a, y]);
  }
  return [...right, ...left.reverse()];
}

export function offsetPolygon(pts, d) {
  // inward offset for a clockwise polygon (screen space): inward normal is (-ty, tx)... computed per vertex
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const e1 = norm2([p1[0] - p0[0], p1[1] - p0[1]]), e2 = norm2([p2[0] - p1[0], p2[1] - p1[1]]);
    const n1 = [-e1[1], e1[0]], n2 = [-e2[1], e2[0]];
    let nx = n1[0] + n2[0], ny = n1[1] + n2[1];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    const cos = Math.max(0.35, nx * n1[0] + ny * n1[1]);
    out.push([p1[0] + (nx * d) / cos, p1[1] + (ny * d) / cos]);
  }
  return out;
}
function norm2(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }

// Contour inset by d perpendicular to the outline, built row by row from widthAt so it never
// crosses itself at a pointed base. Rows where the inset leaves no width are dropped.
export function insetContour(ctx, d, steps = 120) {
  const { W, H, shape } = ctx;
  if (!ctx.shield && (shape === "rect" || shape === "gonfalon" || shape === "swallowtail" || shape === "burgee")) {
    return [[d, d], [W - d, d], [W - d, H - d], [d, H - d]];
  }
  // A point is inside the inset when a disc of radius d around it fits in the outline: for each row
  // take the tightest flank over the rows the disc spans.
  const wAt = (y) => widthAt(shape, W, H, Math.min(H - 0.01, Math.max(0.01, y)));
  const right = [], left = [];
  const K = 10;
  for (let i = 0; i <= steps; i++) {
    const y = d + ((H - 2 * d) * i) / steps;
    let r = Infinity, l = -Infinity;
    for (let k = -K; k <= K; k++) {
      const dy = (d * k) / K;
      const dx = Math.sqrt(Math.max(0, d * d - dy * dy));
      const [a, b] = wAt(y + dy);
      r = Math.min(r, b - dx);
      l = Math.max(l, a + dx);
    }
    if (r - l > 0.5) { right.push([r, y]); left.push([l, y]); }
  }
  return [...right, ...left.reverse()];
}
function dedupe(pts, eps = 0.5) {
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > eps);
}

class Defs {
  constructor(prefix) { this.prefix = prefix; this.items = new Map(); this.n = 0; }
  add(key, make) {
    if (!this.items.has(key)) { const id = `${this.prefix}${this.n++}`; this.items.set(key, { id, body: make(id) }); }
    return this.items.get(key).id;
  }
  toString() { return [...this.items.values()].map((v) => v.body).join(""); }
}

export function fillFor(t, defs, ctx, rendition) {
  if (!t) return "none";
  const def = TINCTURES[t];
  if (def?.fur) return `url(#${defs.add("fur:" + t, (id) => furPattern(id, t, ctx.ref, rendition))})`;
  return hexFor(t, rendition);
}

// Colour-substituted charge markup wrapped in a <symbol>.
function chargeSymbol(charge, colours, defs, ctx, rendition, outline) {
  const m = colours.main, s = colours.second;
  const mHex = hexFor(m === "counterchanged" ? "argent" : m, rendition);
  const sDefault = charge.fixed?.s || charge.second?.default;
  const sHex = s ? hexFor(s, rendition) : sDefault ? hexFor(sDefault, rendition) : mHex;
  const furFill = TINCTURES[m]?.fur ? fillFor(m, defs, ctx, rendition) : null;
  const k = inkFor(mHex);
  const key = `sym:${charge.id}:${m}:${s}:${outline}:${rendition}`;
  return defs.add(key, (id) => {
    const [w, h] = charge.vb || [100, 100];
    let body;
    if (charge.source?.kind === "commons") {
      const tpl = templateFor(charge.id);
      if (!tpl) return `<symbol id="${id}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="${k}" stroke-width="3" stroke-dasharray="8 6"/></symbol>`;
      const shade = mix(mHex, k, 0.35);
      body = tpl.replace(/^[\s\S]*?<svg\b[^>]*>/, "").replace(/<\/svg>\s*$/, "")
        .replace(/__MAIN__/g, furFill || mHex).replace(/__SECOND__/g, sHex).replace(/__SHADE__/g, shade).replace(/__INK__/g, k)
        .replace(/__P__/g, id + "-");
      const vbm = tpl.match(/viewBox="([^"]+)"/);
      return `<symbol id="${id}" viewBox="${vbm ? vbm[1] : `0 0 ${w} ${h}`}" fill="${k}">${body}</symbol>`;
    }
    const st = outline ? ` stroke="${k}" stroke-width="${Math.max(w, h) * 0.018}" stroke-linejoin="round"` : "";
    const fixedM = charge.fixed?.m && !colours.userSet ? hexFor(charge.fixed.m, rendition) : null;
    body = charge.draw({ m: fixedM || furFill || mHex, s: sHex, k, st, o: outline }).replace(/__P__/g, id + "-");
    return `<symbol id="${id}" viewBox="0 0 ${w} ${h}" overflow="visible">${body}</symbol>`;
  });
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/**
 * Compute everything the renderer, blazon and rule checker need about the layout.
 */
export function layout(doc) {
  const ctx = geometryContext(doc);
  const ords = doc.layers.filter((l) => l.kind === "ordinary" && !l.hidden);
  const frame = fieldFrame(ords, ctx);
  const g = { ...ctx, field: frame.field, fy: frame.fy, fyOriginal: ctx.fy };
  const ordinaryGeo = {};
  let principal = null;
  let avoid = null;
  for (const o of ords) {
    const geo = ordinaryGeometry(o, g);
    ordinaryGeo[o.id] = geo;
    if (!principal && geo.zones?.length && !FRAME_ORDINARIES.has(o.type)) principal = geo;
    if (geo.avoid) avoid = geo.avoid;
  }
  const charges = {};
  for (const l of doc.layers) {
    if (l.kind !== "charge" || l.hidden) continue;
    const onOrd = l.placement?.startsWith("on:");
    charges[l.id] = arrangeGroup(l, { ...g, ordinaryGeo, principal: onOrd ? null : principal, avoid: onOrd ? null : avoid });
  }
  return { ctx: g, ordinaryGeo, principal, charges };
}

export function renderDoc(doc, opts = {}) {
  const { interactive = false, selected = null, idPrefix = "alr", showOutline = true } = opts;
  const rendition = doc.rendition || "vivid";
  const L = layout(doc);
  const { ctx } = L;
  const { W, H, ref } = ctx;
  const defs = new Defs(idPrefix + "-");
  const outline = outlinePath(doc.shape, W, H);
  const clipId = `${idPrefix}-clip`;
  const ink = "#111111";
  const lineW = ref * 0.005;
  const strokeAttr = doc.outline ? ` stroke="${ink}" stroke-width="${r1(lineW)}" stroke-linejoin="round"` : "";

  // ---- field ----
  const field = doc.field || { type: "plain", tinctures: ["argent"] };
  const tinctures = field.tinctures || ["argent"];
  const parts = divisionParts(field, ctx);
  let body = `<rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" fill="${fillFor(tinctures[0], defs, ctx, rendition)}"/>`;
  for (const p of parts) {
    body += `<path d="${regionPath(p.reg, p.line, ref)}" fill="${fillFor(tinctures[p.slot] ?? tinctures[p.slot % 2], defs, ctx, rendition)}"${doc.outline && p.slot ? ` stroke="${ink}" stroke-width="${r1(lineW * 0.7)}"` : ""}/>`;
  }
  const nSlots = divisionSlots(field);

  // masks for counterchanging: one mask per field slot
  const slotMask = (slot) => defs.add(`mask:${slot}:${JSON.stringify(field)}`, (id) => {
    let m = `<rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" fill="${slot === 0 ? "#fff" : "#000"}"/>`;
    for (const p of parts) m += `<path d="${regionPath(p.reg, p.line, ref)}" fill="${p.slot === slot ? "#fff" : "#000"}"/>`;
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="${W + 20}" height="${H + 20}">${m}</mask>`;
  });
  const counterTincture = (slot) => tinctures[(slot + 1) % Math.max(2, nSlots)] ?? tinctures[0];

  // ---- layers ---- (a semé belongs to the field, so it is drawn before any ordinary)
  const isSemy = (l) => l.kind === "charge" && l.arrangement === "semy" && (!l.placement || l.placement === "field");
  const ordered = [...doc.layers.filter(isSemy), ...doc.layers.filter((l) => !isSemy(l))];
  for (const l of ordered) {
    if (l.hidden) continue;
    const sel = interactive && selected === l.id;
    const attrs = interactive ? ` data-layer="${l.id}" class="layer${sel ? " is-selected" : ""}"` : "";
    if (l.kind === "ordinary") {
      const geo = L.ordinaryGeo[l.id];
      const paths = ordinaryPaths(l, geo, ctx);
      if (!paths.length) continue;
      const draw = (fill) => {
        let s = "";
        if (l.fimbriation?.tincture) {
          const fw = ref * (l.fimbriation.width ?? 0.04);
          s += paths.map((p) => `<path d="${p.d}" fill="${fillFor(l.fimbriation.tincture, defs, ctx, rendition)}"${p.evenodd ? ' fill-rule="evenodd"' : ""} stroke="${fillFor(l.fimbriation.tincture, defs, ctx, rendition)}" stroke-width="${r1(fw * 2)}" stroke-linejoin="miter"/>`).join("");
        }
        s += paths.map((p) => `<path d="${p.d}" fill="${fill}"${p.evenodd ? ' fill-rule="evenodd"' : ""}${strokeAttr}/>`).join("");
        return s;
      };
      if (l.tincture === "counterchanged" && nSlots > 1) {
        let s = "";
        for (let k = 0; k < nSlots; k++) s += `<g mask="url(#${slotMask(k)})">${draw(fillFor(counterTincture(k), defs, ctx, rendition))}</g>`;
        body += `<g${attrs}>${s}</g>`;
      } else body += `<g${attrs}>${draw(fillFor(l.tincture, defs, ctx, rendition))}</g>`;
    } else if (l.kind === "charge") {
      const charge = getCharge(l.charge);
      if (!charge) continue;
      const slots = L.charges[l.id] || [];
      const mk = (main) => {
        const symId = chargeSymbol(charge, { main, second: l.second, userSet: !!l.tinctureSet }, defs, ctx, rendition, doc.outline);
        const [vw, vh] = charge.vb || [100, 100];
        return slots.map((p, i) => {
          const s = p.s;
          const w = vw >= vh ? s : (s * vw) / vh, h = vw >= vh ? (s * vh) / vw : s;
          const rot = (l.rotation || 0) + (p.r || 0);
          const tf = rot || l.flip ? ` transform="translate(${r1(p.x)} ${r1(p.y)})${rot ? ` rotate(${rot})` : ""}${l.flip ? " scale(-1 1)" : ""} translate(${r1(-p.x)} ${r1(-p.y)})"` : "";
          const hit = interactive ? ` data-index="${i}"` : "";
          return `<g${tf}${hit}><use href="#${symId}" x="${r1(p.x - w / 2)}" y="${r1(p.y - h / 2)}" width="${r1(w)}" height="${r1(h)}"/>${interactive ? `<rect class="hit" x="${r1(p.x - w / 2)}" y="${r1(p.y - h / 2)}" width="${r1(w)}" height="${r1(h)}" fill="transparent"/>` : ""}</g>`;
        }).join("");
      };
      if (l.tincture === "counterchanged" && nSlots > 1) {
        let s = "";
        for (let k = 0; k < nSlots; k++) s += `<g mask="url(#${slotMask(k)})">${mk(counterTincture(k))}</g>`;
        body += `<g${attrs}>${s}</g>`;
      } else body += `<g${attrs}>${mk(l.tincture)}</g>`;
    }
  }

  // ---- finish ----
  let finish = "";
  if (doc.finish === "gloss" && ctx.shield) {
    const gid = defs.add("gloss", (id) => `<radialGradient id="${id}" cx="0.32" cy="0.25" r="0.85"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>`);
    finish = `<rect width="${W}" height="${H}" fill="url(#${gid})" pointer-events="none"/>`;
  }
  const border = showOutline ? `<path d="${outline}" fill="none" stroke="${ink}" stroke-width="${r1(ref * (ctx.shield ? 0.012 : 0.004))}" stroke-linejoin="round" pointer-events="none"/>` : "";
  const clip = `<clipPath id="${clipId}"><path d="${outline}"/></clipPath>`;
  const pad = ref * 0.02;
  const meta = opts.metadata ? `<metadata>${esc(opts.metadata)}</metadata>` : "";
  const title = doc.name ? `<title>${esc(doc.name)}</title>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${r1(-pad)} ${r1(-pad)} ${r1(W + 2 * pad)} ${r1(H + 2 * pad)}" width="${opts.width || W + 2 * pad}" height="${opts.width ? r1(((H + 2 * pad) / (W + 2 * pad)) * opts.width) : H + 2 * pad}">${title}${meta}<defs>${clip}${defs}</defs><g clip-path="url(#${clipId})">${body}${finish}</g>${border}</svg>`;
}

// Paths for one ordinary, including the stroke-built bordure and orle.
function ordinaryPaths(l, geo, ctx) {
  if (!geo) return [];
  const ref = ctx.ref;
  if (geo.frame?.inset !== undefined && l.type === "bordure") {
    const outer = dedupe(contour(ctx));
    const innerPts = dedupe(insetContour(ctx, geo.frame.inset));
    let inner;
    if (l.line && l.line !== "straight") inner = polyPath(styleEdge([...innerPts, innerPts[0]], l.line, ref, { flip: true }), true);
    else inner = polyPath(innerPts, true);
    const outerBig = offsetPolygon(outer, -ref * 0.05);
    return [{ d: polyPath(outerBig, true) + inner, evenodd: true }];
  }
  if (geo.strokeInset) {
    const a = insetContour(ctx, geo.strokeInset.inset), b = insetContour(ctx, geo.strokeInset.inset + geo.strokeInset.width);
    return [{ d: polyPath(dedupe(a), true) + polyPath(dedupe(b), true), evenodd: true }];
  }
  if (geo.paths) return geo.paths.map((d) => ({ d }));
  // "embattled" crenellates only the upper edge of a fess, bend or chevron (both edges would be
  // "bretessed" or "embattled counter-embattled")
  const parts = l.line === "embattled" && UPPER_ONLY.has(l.type) ? geo.parts.map(upperEdgesOnly) : geo.parts;
  return parts.map((reg) => ({ d: regionPath(reg, l.line || "straight", ref) }));
}

const UPPER_ONLY = new Set(["fess", "bend", "bend-sinister", "chevron", "stripe", "bars", "chevronels", "bendlets"]);
function upperEdgesOnly(reg) {
  const n = reg.pts.length;
  const cy = reg.pts.reduce((a, p) => a + p[1], 0) / n;
  const styled = reg.styled.map((st, i) => st && (reg.pts[i][1] + reg.pts[(i + 1) % n][1]) / 2 < cy);
  return { pts: reg.pts, styled };
}

// Small standalone previews for the UI.
let previewN = 0;
export function swatchSvg(t, rendition = "vivid") {
  const defs = new Defs(`sw${previewN++}-`);
  const fill = fillFor(t, defs, { ref: 160 }, rendition);
  return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs><rect width="24" height="24" fill="${fill}"/></svg>`;
}

export function chargePreview(id, tincture = "argent", second = null, rendition = "vivid", outline = true) {
  const c = getCharge(id);
  if (!c) return "";
  const defs = new Defs(`cp${previewN++}-`);
  const symId = chargeSymbol(c, { main: tincture, second }, defs, { ref: 100 }, rendition, outline);
  return `<svg viewBox="-4 -4 108 108" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs><use href="#${symId}" x="0" y="0" width="100" height="100"/></svg>`;
}

export function ordinaryPreview(layer, doc) {
  const mini = { ...doc, field: { type: "plain", tinctures: [layer.tincture === "argent" || layer.tincture === "#ffffff" ? "azure" : "argent"] }, layers: [{ ...layer, hidden: false }], finish: "flat" };
  return renderDoc(mini, { idPrefix: `op${previewN++}`, showOutline: true });
}

export { region };
