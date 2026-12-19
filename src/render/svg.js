// Render a document to an SVG string. Pure (no DOM), so it runs in the browser, in tests and in
// export. Commons charge templates must be loaded first (charges/index.js ensureLoaded); missing
// ones draw as a dashed placeholder.
import { outlinePath } from "../geometry/shapes.js";
import { outlinePolygon, insetPolygons } from "../geometry/outline.js";
import { divisionParts, divisionSlots } from "../geometry/divisions.js";
import { ordinaryGeometry, fieldFrame, FRAME_ORDINARIES } from "../geometry/ordinaries.js";
import { regionPath, region } from "../geometry/regions.js";
import { polyPath, styleEdge, LINES } from "../geometry/lines.js";
import { arrangeGroup, facingRotation } from "../geometry/arrange.js";
import { geometryContext } from "../model.js";
import { TINCTURES, hexFor, inkFor, isHex } from "../tinctures.js";
import { furPattern } from "./furs.js";
import { getCharge, templateFor, isTemplated } from "../charges/index.js";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
// Outline weight at 1×, as a share of the shape's reference size.
export const OUTLINE_BASE = 0.005;

// Outline of the shape as a dense clockwise polygon, used for bordures, orles and arrangements.
export function contour(ctx) {
  return outlinePolygon(ctx.shape, ctx.W, ctx.H, ctx.shapeOpt);
}

// The outline offset inward by d, following every curve, notch and tail: one or more clockwise
// polygons, largest first.
export function insetContours(ctx, d, round = false) {
  return insetPolygons(contour(ctx), d, ctx.W, null, round);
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
  if (def?.fur) return `url(#${defs.add("fur:" + t + ":" + rendition, (id) => furPattern(id, t, ctx.ref, rendition))})`;
  if (rendition === LINE_ART) return PAPER;
  return hexFor(t, rendition);
}

// The "rendition" of a colouring sheet: every tincture is blank paper, every line is black ink,
// and furs keep their spots as outlines to colour in.
export const LINE_ART = "line-art";
const PAPER = "#ffffff", LINE_INK = "#000000";

// Colour-substituted charge markup wrapped in a <symbol>. `outline`: false for none, true for the
// default weight, or the stroke width in the charge's own viewBox units.
function chargeSymbol(charge, colours, defs, ctx, rendition, outline) {
  const m = colours.main, s = colours.second;
  const lineArt = rendition === LINE_ART;
  const mHex = lineArt ? PAPER : hexFor(m === "counterchanged" ? "argent" : m, rendition);
  const sDefault = charge.fixed?.s || charge.second?.default;
  const furFill = TINCTURES[m]?.fur ? fillFor(m, defs, ctx, rendition) : null;
  const k = lineArt ? LINE_INK : inkFor(mHex);
  // second.default "ink": the detail is drawn in the outline colour until a tincture is chosen
  const sHex = sDefault === "ink" && (!s || lineArt) ? k : lineArt ? PAPER : s ? hexFor(s, rendition) : sDefault ? hexFor(sDefault, rendition) : mHex;
  const key = `sym:${charge.id}:${m}:${s}:${isTemplated(charge) ? !!outline : outline}:${rendition}`;
  return defs.add(key, (id) => {
    const [w, h] = charge.vb || [100, 100];
    let body;
    if (isTemplated(charge)) {
      const tpl = templateFor(charge.id);
      if (!tpl) return `<symbol id="${id}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="${k}" stroke-width="3" stroke-dasharray="8 6"/></symbol>`;
      const shade = lineArt ? PAPER : mix(mHex, k, 0.35);
      body = tpl.replace(/^[\s\S]*?<svg\b[^>]*>/, "").replace(/<\/svg>\s*$/, "")
        .replace(/__MAIN__/g, furFill || mHex).replace(/__SECOND__/g, sHex).replace(/__SHADE__/g, shade).replace(/__INK__/g, k)
        .replace(/__P__/g, id + "-");
      const vbm = tpl.match(/viewBox="([^"]+)"/);
      return `<symbol id="${id}" viewBox="${vbm ? vbm[1] : `0 0 ${w} ${h}`}" fill="${k}">${body}</symbol>`;
    }
    const sw = outline === true ? Math.max(w, h) * 0.018 : outline;
    const st = outline ? ` stroke="${k}" stroke-width="${sw}" stroke-linejoin="round"` : "";
    const fixedM = charge.fixed?.m && !colours.userSet && !lineArt ? hexFor(charge.fixed.m, rendition) : null;
    body = charge.draw({ m: fixedM || furFill || mHex, s: sHex, k, st, o: outline }).replace(/__P__/g, id + "-");
    if (lineArt) body = lineArtBody(body, outline === true ? Math.max(w, h) * 0.018 : outline || Math.max(w, h) * 0.018);
    return `<symbol id="${id}" viewBox="0 0 ${w} ${h}" overflow="visible">${body}</symbol>`;
  });
}

// Line art for a drawn charge: lines drawn in a tincture (a bicycle, a ring) become ink, every fill
// (including the colours a few emblems hard-code) becomes paper, and a charge drawn as flat fills
// with no outline (the flag emblems) gets one.
function lineArtBody(body, sw) {
  // a band drawn as a wide stroke in a tincture (Wi-Fi arcs, a bicycle frame, the union's crosses)
  // becomes an outlined band: the stroke in ink a little wider, then in paper on top
  const band = /<g\b[^>]*\sstroke="(#[0-9a-f]{6})"[^>]*\sstroke-width="([\d.]+)"[^>]*>[\s\S]*?<\/g>|<(?:path|ellipse|circle|line|polyline|polygon|rect)\b[^>]*\sstroke="(#[0-9a-f]{6})"[^>]*\sstroke-width="([\d.]+)"[^>]*\/>/gi;
  body = body.replace(band, (m, gc, gw, ec, ew) => {
    const colour = (gc || ec).toLowerCase(), width = +(gw || ew);
    if (colour === LINE_INK || width <= sw * 2) return m;
    const as = (c, wd) => m.replace(/\sstroke="#[0-9a-f]{6}"/i, ` stroke="${c}"`).replace(/\sstroke-width="[\d.]+"/, ` stroke-width="${r2(wd)}"`);
    return as(LINE_INK, width + sw * 2) + as(PAPER, width).replace(/\sstroke="#ffffff"/, ' stroke="#fffffe"');
  });
  body = body.replace(/(stroke|fill)="(#[0-9a-f]{6})"/gi, (m, attr, h) => `${attr}="${h.toLowerCase() === LINE_INK || (attr === "stroke" && h.toLowerCase() !== "#fffffe") ? LINE_INK : PAPER}"`);
  return /stroke="#000000"/.test(body) ? body : `<g stroke="${LINE_INK}" stroke-width="${r2(sw)}" stroke-linejoin="round">${body}</g>`;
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
  const g = { ...ctx, field: frame.field, fy: frame.fy, fyOriginal: ctx.fy, frameInset: frame.field.x };
  // Charges on the field of a notched or tailed flag keep to its body, clear of the notch, the
  // tails and the bordure that follows them.
  let chargeField = null;
  if (NOTCHED.has(ctx.shape)) {
    // the bordure's width (0 without one), plus how far a styled inner edge reaches inward
    const bordure = ords.find((o) => o.type === "bordure");
    const inset = frame.field.x + (bordure && frame.field.x > 0 ? (LINES[bordure.line]?.amp || 0) * ctx.ref : 0);
    const poly = inset > 0 ? insetContours(ctx, inset)[0] : contour(ctx);
    // start from the shape's body (its charge box, which leaves out the notch and the tails) and
    // the field inside any bordure or chief, then pull back from the corners of the bordure's
    // inner edge where it follows the notch or the gaps between the tails
    const f = frame.field, cb = ctx.chargeBox;
    const x0 = Math.max(f.x, cb.x + inset), y0 = Math.max(f.y, cb.y + inset);
    const x1 = Math.min(f.x + f.w, cb.x + cb.w), y1 = Math.min(f.y + f.h, cb.y + cb.h);
    if (poly) chargeField = clearOfNotches({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, poly);
  }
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
    const fieldCtx = chargeField && !onOrd ? { field: chargeField, fx: chargeField.x + chargeField.w / 2, fy: chargeField.y + chargeField.h / 2 } : {};
    charges[l.id] = arrangeGroup(l, { ...g, ...fieldCtx, ordinaryGeo, principal: onOrd ? null : principal, avoid: onOrd ? null : avoid });
  }
  return { ctx: g, ordinaryGeo, principal, charges };
}

const NOTCHED = new Set(["swallowtail", "burgee", "gonfalon"]);

// Shrink a box until no corner of the polygon pokes into it, moving whichever side gives up the
// least area for each intruding corner (the right side for a swallowtail's notch, the base for the gaps
// between a gonfalon's tails).
function clearOfNotches(box, poly) {
  let l = box.x, t = box.y, r = box.x + box.w, b = box.y + box.h;
  const eps = 0.5;
  for (const [x, y] of poly) {
    if (x <= l + eps || x >= r - eps || y <= t + eps || y >= b - eps) continue;
    // cost: the area each move gives up
    const cost = [(x - l) * (b - t), (y - t) * (r - l), (r - x) * (b - t), (b - y) * (r - l)];
    const side = cost.indexOf(Math.min(...cost));
    if (side === 0) l = x; else if (side === 1) t = y; else if (side === 2) r = x; else b = y;
  }
  return { x: l, y: t, w: r - l, h: b - t };
}

export function renderDoc(doc, opts = {}) {
  const { interactive = false, selected = null, idPrefix = "alr", showOutline = true, lineArt = false } = opts;
  // a colouring sheet: every outline on (at least the default weight), no colour, no gloss
  if (lineArt) {
    const atLeast1 = (w) => Math.max(w ?? 1, 1);
    doc = { ...doc, outline: true, outlineWeight: atLeast1(doc.outlineWeight), finish: "flat",
      layers: doc.layers.map((l) => (l.outlineWeight !== undefined ? { ...l, outlineWeight: atLeast1(l.outlineWeight) } : l)) };
  }
  const rendition = lineArt ? LINE_ART : doc.rendition || "vivid";
  const L = layout(doc);
  const { ctx } = L;
  const { W, H, ref } = ctx;
  const defs = new Defs(idPrefix + "-");
  const outline = outlinePath(doc.shape, W, H, ctx.shapeOpt);
  const clipId = `${idPrefix}-clip`;
  const ink = lineArt ? LINE_INK : "#111111";
  // one weight for every outline (the "Outline weight" slider), which a layer can override
  const lineW = ref * OUTLINE_BASE * (doc.outlineWeight ?? 1);
  const weightOf = (l) => (doc.outline ? (l.outlineWeight ?? doc.outlineWeight ?? 1) * ref * OUTLINE_BASE : 0);

  // ---- field ----
  const field = doc.field || { type: "plain", tinctures: ["argent"] };
  const tinctures = field.tinctures || ["argent"];
  const parts = divisionParts(field, ctx);
  let body = `<rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" fill="${fillFor(tinctures[0], defs, ctx, rendition)}"/>`;
  for (const p of parts) {
    body += `<path d="${regionPath(p.reg, p.line, ref)}" fill="${fillFor(tinctures[p.slot] ?? tinctures[p.slot % 2], defs, ctx, rendition)}"${doc.outline && (p.slot || lineArt) && lineW > 0 ? ` stroke="${ink}" stroke-width="${r2(lineW)}"` : ""}/>`;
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
      const lw = weightOf(l);
      const strokeAttr = lw > 0 ? ` stroke="${ink}" stroke-width="${r2(lw)}" stroke-linejoin="round"` : "";
      const draw = (fill) => {
        let s = "";
        if (l.fimbriation?.tincture) {
          const fw = ref * (l.fimbriation.width ?? 0.04);
          const ff = fillFor(l.fimbriation.tincture, defs, ctx, rendition);
          // line art: a wider black stroke underneath gives the fimbriation its outer edge
          if (lineArt) s += paths.map((p) => `<path d="${p.d}" fill="none" stroke="${ink}" stroke-width="${r1(fw * 2 + lw * 2)}" stroke-linejoin="miter"/>`).join("");
          s += paths.map((p) => `<path d="${p.d}" fill="${ff}"${p.evenodd ? ' fill-rule="evenodd"' : ""} stroke="${ff}" stroke-width="${r1(fw * 2)}" stroke-linejoin="miter"/>`).join("");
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
      const lw = weightOf(l);
      const [vw, vh] = charge.vb || [100, 100];
      const mk = (main) => {
        return slots.map((p, i) => {
          const s = p.s;
          // the stroke is drawn in the charge's own units, so scale it to keep the same weight at any size
          const symId = chargeSymbol(charge, { main, second: l.second, userSet: !!l.tinctureSet }, defs, ctx, rendition, lw > 0 && s > 0 ? r2((lw * Math.max(vw, vh)) / s) : false);
          const w = vw >= vh ? s : (s * vw) / vh, h = vw >= vh ? (s * vh) / vw : s;
          const rot = ((l.rotation || 0) + (p.r || 0) + facingRotation(l.facing, p)) % 360;
          const fl = !!l.flip !== !!p.f;
          const tf = rot || fl ? ` transform="translate(${r1(p.x)} ${r1(p.y)})${rot ? ` rotate(${rot})` : ""}${fl ? " scale(-1 1)" : ""} translate(${r1(-p.x)} ${r1(-p.y)})"` : "";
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
    // a frame well outside the shape (the shape's clip trims it) with the inset outline cut out
    const P = ref * 0.05;
    const frame = polyPath([[-P, -P], [ctx.W + P, -P], [ctx.W + P, ctx.H + P], [-P, ctx.H + P]], true);
    const styled = l.line && l.line !== "straight";
    const holes = insetContours(ctx, geo.frame.inset, styled).map((pts) => polyPath(styled ? styleEdge([...pts, pts[0]], l.line, ref, { flip: true }) : pts, true));
    return [{ d: frame + holes.join(""), evenodd: true }];
  }
  if (geo.strokeInset) {
    const a = insetContours(ctx, geo.strokeInset.inset), b = insetContours(ctx, geo.strokeInset.inset + geo.strokeInset.width);
    return [{ d: [...a, ...b].map((pts) => polyPath(pts, true)).join(""), evenodd: true }];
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
