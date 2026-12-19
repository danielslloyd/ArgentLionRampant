// Arrangement of charge groups. A slot is { x, y, s } — centre and the side of the square the charge
// is fitted into. Arrangements follow heraldic defaults: three charges sit two and one, charges
// between a fess go two in chief and one in base, five on a cross sit on the centre and arms, etc.
import { widthAt, bodyBottom } from "./shapes.js";
import { outlinePolygon, insetPolygons } from "./outline.js";

export const ARRANGEMENTS = {
  auto: { label: "Auto (heraldic default)", blazon: "" },
  "in-pale": { label: "In pale", blazon: "in pale" },
  "in-fess": { label: "In fess", blazon: "in fess" },
  "in-bend": { label: "In bend", blazon: "in bend" },
  "in-bend-sinister": { label: "In bend sinister", blazon: "in bend sinister" },
  "in-chevron": { label: "In chevron", blazon: "in chevron" },
  "in-saltire": { label: "In saltire", blazon: "in saltire" },
  "in-cross": { label: "In cross", blazon: "in cross" },
  "in-orle": { label: "In orle", blazon: "in orle" },
  "in-annulo": { label: "In annulo (ring)", blazon: "in annulo" },
  rows: { label: "Rows (2-1, 3-2-1…)", blazon: "" },
  semy: { label: "Semé (strewn)", blazon: "semé" },
  grid: { label: "Grid", blazon: "" },
  "in-canton": { label: "In canton", blazon: "in canton" },
  free: { label: "Free (drag to place)", blazon: "" },
};

// Heraldic row patterns for n charges on an open field.
export function rowPattern(n) {
  const table = { 1: [1], 2: [1, 1], 3: [2, 1], 4: [2, 2], 5: [2, 1, 2], 6: [3, 2, 1], 7: [3, 3, 1], 8: [3, 2, 3], 9: [3, 3, 3], 10: [4, 3, 2, 1], 11: [4, 3, 4], 12: [3, 3, 3, 3] };
  if (table[n]) return table[n];
  const cols = Math.ceil(Math.sqrt(n));
  const rows = [];
  for (let left = n; left > 0; left -= cols) rows.push(Math.min(cols, left));
  return rows;
}

function pyramid(n) {
  // charges in a zone that narrows downwards: 1, 2 → [2], 3 → [2,1], 4 → [2,2]
  if (n <= 2) return [n];
  return rowPattern(n);
}

const FILL = 0.8;

// Fill a box with rows, respecting the outline (shields narrow towards the base).
export function fillRows(rows, box, ctx, opts = {}) {
  const nRows = rows.length;
  if (ctx.shape) {
    const bottom = bodyBottom(ctx.shape, ctx.H);
    if (box.y + box.h > bottom) box = { ...box, h: bottom - box.y };
  }
  if (!nRows || box.w <= 1 || box.h <= 1) return [];
  const rowH = box.h / nRows;
  const fill = opts.fill ?? FILL;
  const margin = ctx.ref * 0.02;
  // horizontal room for a row centred at cy whose charges extend ±half vertically
  const span = (cy, half) => {
    let l = box.x, r = box.x + box.w;
    if (ctx.shape) {
      for (const y of [cy - half, cy, cy + half]) {
        const [a, b] = widthAt(ctx.shape, ctx.W, ctx.H, Math.max(0, Math.min(bodyBottom(ctx.shape, ctx.H) - 0.01, y)));
        l = Math.max(l, a + margin); r = Math.min(r, b - margin);
      }
    }
    return [l, r];
  };
  // iterate: the room depends on how tall the charges end up
  let cell = rowH;
  for (let iter = 0; iter < 5; iter++) {
    let next = rowH;
    rows.forEach((k, r) => {
      const [l, rr] = span(box.y + (r + 0.5) * rowH, (cell * fill) / 2);
      next = Math.min(next, Math.max(1, rr - l) / k);
    });
    cell = next;
  }
  const spans = rows.map((k, r) => {
    const cy = box.y + (r + 0.5) * rowH;
    const [l0, r0] = span(cy, (cell * fill) / 2);
    return [l0, r0, cy];
  });
  let s = cell * fill;
  if (opts.maxSize) s = Math.min(s, opts.maxSize);
  const out = [];
  rows.forEach((k, r) => {
    const [l0, r0, cy] = spans[r];
    const mid = (l0 + r0) / 2;
    // keep a consistent pitch so rows of different counts align like a pyramid
    const pitch = Math.min((r0 - l0) / k, s / fill);
    for (let i = 0; i < k; i++) out.push({ x: mid + (i - (k - 1) / 2) * pitch, y: cy, s });
  });
  return out;
}

function along(p0, p1, n, maxS) {
  const out = [];
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const pitch = len / n;
  const s = Math.min(pitch * FILL, maxS);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    out.push({ x: p0[0] + (p1[0] - p0[0]) * t, y: p0[1] + (p1[1] - p0[1]) * t, s });
  }
  return out;
}

// Rotation in degrees (SVG, clockwise) that turns a charge's top towards the direction (nx, ny).
const outwardAngle = (nx, ny) => Math.round(((Math.atan2(nx, -ny) * 180) / Math.PI) * 10) / 10;

// Extra rotation for a slot from the layer's "facing" (charges in a ring or round the edge can
// have their tops turned to face out of, or into, the middle).
export function facingRotation(facing, slot) {
  if (slot?.a === undefined || !facing || facing === "upright") return 0;
  return ((facing === "in" ? slot.a + 180 : slot.a) % 360 + 360) % 360;
}

// Flags whose axis of symmetry runs horizontally: round their edge, the first charge sits on that
// axis at the fly (the flag's "12 o'clock"), so the set is symmetric about it.
const AXIS_FLAGS = new Set(["pennant", "swallowtail", "burgee"]);

// Points around the inside of the outline, starting at the middle of the chief (or the fly end of
// the axis, see AXIS_FLAGS) and going clockwise. The path is the outline (cut to the field) offset
// inward by `inset`, so it follows curves, notches and tails and keeps charges centred on a
// bordure. `reverse` turns the set half a step, into the gaps between where it would have been.
function orlePoints(n, ctx, inset, reverse = false) {
  const { W, H } = ctx;
  const field = ctx.field;
  const full = field.x <= 0 && field.y <= 0 && field.x + field.w >= W && field.y + field.h >= H;
  const outline = ctx.shape ? outlinePolygon(ctx.shape, W, H, ctx.shapeOpt) : [[0, 0], [W, 0], [W, H], [0, H]];
  let samples = insetPolygons(outline, inset, W, full ? null : field)[0];
  if (!samples) samples = [[field.x + field.w / 2, field.y + field.h / 2]];
  const cum = [0];
  for (let i = 1; i <= samples.length; i++) {
    const a = samples[i - 1], b = samples[i % samples.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = cum[cum.length - 1] || 1;
  let start = 0, best = Infinity;
  if (AXIS_FLAGS.has(ctx.shape)) {
    // where the path crosses the axis furthest towards the fly
    const ay = H / 2;
    let bx = -Infinity;
    for (let i = 0; i < samples.length; i++) {
      const a = samples[i], b = samples[(i + 1) % samples.length];
      if ((a[1] - ay) * (b[1] - ay) > 0 || a[1] === b[1]) continue;
      const f = (ay - a[1]) / (b[1] - a[1]), x = a[0] + (b[0] - a[0]) * f;
      if (x > bx) { bx = x; start = cum[i] + f * (cum[i + 1] - cum[i]); }
    }
    if (bx > -Infinity) best = 0;
  }
  // otherwise start where the path passes closest to the middle of the field's top edge
  const tx = field.x + field.w / 2, ty = field.y;
  for (let i = 0; i < samples.length && best > 0; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    const vx = b[0] - a[0], vy = b[1] - a[1], len2 = vx * vx + vy * vy || 1;
    const f = Math.max(0, Math.min(1, ((tx - a[0]) * vx + (ty - a[1]) * vy) / len2));
    const dist = Math.hypot(a[0] + vx * f - tx, a[1] + vy * f - ty);
    if (dist < best - 1e-6) { best = dist; start = cum[i] + f * (cum[i + 1] - cum[i]); }
  }
  if (reverse) start += L / (2 * n);
  const at = (s) => {
    s = ((s % L) + L) % L;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = samples[i - 1], b = samples[i % samples.length];
    const f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const pts = [], angles = [];
  // the path runs clockwise on screen, so the outward normal of a tangent (tx, ty) is (ty, -tx);
  // the tangent is taken across a short span so a corner gives the bisecting direction
  const span = Math.min(L * 0.03, (L / n) * 0.4);
  for (let k = 0; k < n; k++) {
    const s = start + (k * L) / n;
    pts.push(at(s));
    const a = at(s - span), b = at(s + span);
    angles.push(outwardAngle(b[1] - a[1], -(b[0] - a[0])));
  }
  return { pts, perim: L, angles };
}

/**
 * group: { count, arrangement, placement, size, positions }
 * ctx: { W, H, fx, fy, ref, shape (for shields), field, ordinaryGeo (map id -> geometry), principal }
 */
export function arrangeGroup(group, ctx) {
  let slots = baseArrange(group, ctx);
  if (formationApplies(group)) slots = formation(slots, group, ctx);
  return keepInside(slots, group, ctx);
}

// ---- keeping charges inside the shape ----
// Each charge is treated as the disc its box fits in, a little trimmed (art rarely reaches the
// corners), and must sit inside the outline, clear of any bordure and inside the field box (so
// below a chief). When a charge sticks out, a set laid along a line (on a cross, a chevron, a bend,
// or in one of the "in ..." arrangements) is drawn in towards its anchor; when drawing in would make
// the charges touch, or the set has no anchor, the whole group shrinks instead (charges of one group
// keep one size).
const DISC = 0.92 / 2;
const COMPRESS = new Set(["in-pale", "in-fess", "in-bend", "in-bend-sinister", "in-chevron", "in-saltire", "in-cross", "in-annulo"]);

function pointInPolygon(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
  }
  return c;
}

// The room (radius) a charge centred at (x, y) has: its distance to the nearest edge, negative
// outside.
function roomFn(ctx, region) {
  const { poly, box } = region;
  return (x, y) => {
    let m = box ? Math.min(x - box.x, box.x + box.w - x, y - box.y, box.y + box.h - y) : Infinity;
    if (!poly) return m;
    let d = Infinity;
    for (let i = 0, n = poly.length; i < n; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % n];
      const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2));
      d = Math.min(d, Math.hypot(ax + vx * t - x, ay + vy * t - y));
    }
    return Math.min(m, pointInPolygon(poly, x, y) ? d : -d);
  };
}

// Every few points of a dense outline: plenty for measuring room, and quick enough to run while a
// layer is dragged.
const coarseCache = new WeakMap();
function coarse(poly) {
  if (!poly || poly.length <= 160) return poly;
  if (!coarseCache.has(poly)) {
    // keep a point once it is a step from the last one kept, and both ends of any long edge (the
    // corners between straight sides)
    let L = 0;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const step = L / 160;
    const out = [poly[0]];
    for (let i = 1; i < poly.length; i++) {
      const a = out[out.length - 1], p = poly[i], q = poly[(i + 1) % poly.length];
      if (Math.hypot(p[0] - a[0], p[1] - a[1]) >= step || Math.hypot(q[0] - p[0], q[1] - p[1]) >= step) out.push(p);
    }
    coarseCache.set(poly, out);
  }
  return coarseCache.get(poly);
}

function keepInside(slots, group, ctx) {
  const arr = group.arrangement || "auto";
  if (!slots.length || arr === "semy" || (arr === "free" && group.positions?.length)) return slots;
  const onId = group.placement?.startsWith("on:") ? group.placement.slice(3) : null;
  const g = onId ? ctx.ordinaryGeo?.[onId] : null;
  // charges round a bordure or an orle are already fitted to it
  if (g?.on?.flow === "orle") return slots;
  const { W, H } = ctx;
  const outline = ctx.shape ? outlinePolygon(ctx.shape, W, H, ctx.shapeOpt) : [[0, 0], [W, 0], [W, H], [0, H]];
  // charges on a chief or base sit outside the field box; everything else keeps to it
  const onFrame = !!g?.frame;
  const inset = onFrame ? 0 : ctx.frameInset || 0;
  const poly = inset > 0 ? insetPolygons(outline, inset, W)[0] : outline;
  const field = ctx.field;
  const box = !onFrame && field ? field : null;
  const room = roomFn(ctx, { poly: coarse(poly), box });
  const fits = (pts, s) => pts.every((p) => room(p.x, p.y) >= s * DISC - 0.5);

  let s = Math.max(...slots.map((p) => p.s));
  const sameSize = slots.every((p) => Math.abs(p.s - s) < 1e-6);
  if (fits(slots, s) || !(s > 0)) return slots;

  // where a set is drawn in towards
  let anchor = null;
  if (onId && g?.on) {
    const on = g.on;
    if (on.cross) anchor = on.cross.c;
    else if (on.chevron) anchor = on.chevron.apex;
    else if (on.line) anchor = on.line.p;
    else if (on.box) anchor = [on.box.x + on.box.w / 2, on.box.y + on.box.h / 2];
  } else if (COMPRESS.has(arr)) {
    anchor = [slots.reduce((t, p) => t + p.x, 0) / slots.length, slots.reduce((t, p) => t + p.y, 0) / slots.length];
  }
  let minPair = Infinity;
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) minPair = Math.min(minPair, Math.hypot(slots[i].x - slots[j].x, slots[i].y - slots[j].y));
  const at = (f) => slots.map((p) => ({ ...p, x: anchor[0] + (p.x - anchor[0]) * f, y: anchor[1] + (p.y - anchor[1]) * f }));
  const sized = (pts, k) => pts.map((p) => ({ ...p, s: sameSize ? k : Math.min(p.s, k) }));

  // never below a third of the size asked for: a charge with no room at all (its zone squeezed
  // out by a wide ordinary) is left as it was rather than shrinking the whole group to nothing
  const floor = s / 3;
  if (!anchor) {
    const need = slots.map((p) => (room(p.x, p.y) + 0.5) / DISC).filter((k) => k >= floor);
    const k = need.length ? Math.min(s, ...need) : s;
    // a charge left without room (in a flag's notch, say) is nudged towards the middle until it fits
    const c = [ctx.fx ?? W / 2, ctx.fy ?? H / 2];
    return sized(slots.map((p) => {
      if (room(p.x, p.y) >= k * DISC - 0.5) return p;
      for (let t = 0.04; t <= 1; t += 0.04) {
        const x = p.x + (c[0] - p.x) * t, y = p.y + (c[1] - p.y) * t;
        if (room(x, y) >= k * DISC - 0.5) return { ...p, x, y };
      }
      return p;
    }), k);
  }
  for (let k = s; k > floor; k *= 0.95) {
    // the least drawing-in that fits, without the charges coming closer than they are wide
    const fMin = Math.min(1, (k * 1.02) / minPair);
    if (!fits(at(fMin), k)) continue;
    let lo = fMin, hi = 1;
    for (let b = 0; b < 18; b++) {
      const mid = (lo + hi) / 2;
      if (fits(at(mid), k)) lo = mid; else hi = mid;
    }
    return sized(at(lo), k);
  }
  return sized(at(Math.min(1, (floor * 1.02) / minPair)), floor);
}

// Charges on the field in a set arrangement can be spread out or drawn in, turned about their
// common centre, and paired off to face each other (respectant) or turn their backs (addorsed).
export function formationApplies(group) {
  const arr = group.arrangement || "auto";
  return !(group.placement && group.placement.startsWith("on:")) && arr !== "free" && arr !== "semy";
}

export const PAIRINGS = {
  "": "All alike",
  respectant: "Facing each other (respectant)",
  addorsed: "Back to back (addorsed)",
};

function formation(slots, group, ctx) {
  if (!slots.length) return slots;
  const spread = group.spread ?? 1;
  const turn = group.turn || 0;
  const pairing = group.pairing || "";
  const arr = group.arrangement || "auto";
  // the centre the formation turns about: the ring's own centre, else the middle of the charges
  let cx, cy;
  if (arr === "in-annulo") { cx = ctx.fx; cy = ctx.fy; }
  else if (arr === "in-orle") { cx = ctx.field.x + ctx.field.w / 2; cy = ctx.field.y + ctx.field.h / 2; }
  else { cx = slots.reduce((t, p) => t + p.x, 0) / slots.length; cy = slots.reduce((t, p) => t + p.y, 0) / slots.length; }
  const rad = (turn * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  const eps = ctx.ref * 0.01;
  return slots.map((p) => {
    const dx = (p.x - cx) * spread, dy = (p.y - cy) * spread;
    const q = { ...p, x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
    // every charge off the centre gets an outward direction, so Facing works for any formation
    let a = p.a;
    if (a === undefined && Math.hypot(dx, dy) > eps) a = outwardAngle(dx, dy);
    if (a !== undefined) q.a = (((a + turn) % 360) + 360) % 360;
    // pairs are told apart by side before the turn: charges face dexter, so a dexter-side charge
    // turns (contourné) to face one on the sinister side
    if (pairing && Math.abs(dx) > eps) q.f = pairing === "respectant" ? dx < 0 : dx > 0;
    return q;
  });
}

function baseArrange(group, ctx) {
  const n = Math.max(1, group.count || 1);
  const scale = group.size ?? 1;
  const field = ctx.field;
  const arr = group.arrangement || "auto";
  const ref = ctx.ref;
  // maxS: the most room a slot has (a charge on a bordure must stay within its width, or the
  // shield's edge clips it), whatever the size slider asks for
  const sc = (slots) => slots.map(({ maxS, ...p }) => ({ ...p, s: Math.min(p.s * scale, maxS ?? Infinity) }));

  if (arr === "free" && group.positions?.length) {
    return group.positions.slice(0, n).map((p) => ({ x: p.x * ctx.W, y: p.y * ctx.H, s: (p.s ?? 0.3) * ref * scale, r: p.r || 0, ...(p.f ? { f: true } : {}) }));
  }

  // charges placed on an ordinary
  if (group.placement && group.placement.startsWith("on:")) {
    const g = ctx.ordinaryGeo?.[group.placement.slice(3)];
    if (g?.on) return sc(onOrdinary(g.on, n, ctx, group));
  }

  if (arr === "semy") return semy(ctx, scale);
  if (arr === "in-canton") {
    const box = { x: 0, y: 0, w: ctx.W * (ctx.shield ? 0.36 : 0.45), h: ctx.shield ? ctx.W * 0.36 : ctx.H * 0.5 };
    return sc(fillRows(n <= 3 ? [n] : rowPattern(n), pad(box, 0.08), { ...ctx, shape: null }));
  }

  if (arr === "auto" && ctx.principal?.zones?.length) {
    const g = ctx.principal;
    // reversed: the zones trade their shares (two in chief and one in base become one and two);
    // a lone zone turns its pyramid over instead
    let share = g.share ? g.share(n) : [n];
    if (group.reverse && g.zones.length > 1) share = g.zones.map((_, i) => share[g.zones.length - 1 - i] || 0);
    const out = [];
    g.zones.forEach((z, i) => {
      const k = share[i] || 0;
      if (!k) return;
      let rows = z.flow === "column" ? Array(k).fill(1) : z.flow === "row" ? [k] : pyramid(k);
      if (group.reverse && g.zones.length === 1) rows = rows.slice().reverse();
      out.push(...fillRows(rows, pad(z.box, 0.06), ctx, { maxSize: ref * 0.32 }));
    });
    // equalise sizes: heraldic charges in one group share one size
    const s = Math.min(...out.map((p) => p.s));
    return sc(out.map((p) => ({ ...p, s })));
  }

  const box = pad(field, 0.06);
  const avoid = ctx.avoid;
  let slots;
  switch (arr) {
    case "in-pale": slots = fillRows(Array(n).fill(1), box, ctx, { maxSize: ref * 0.6 }); break;
    case "in-fess": slots = fillRows([n], { x: box.x, y: ctx.fy - box.h * 0.2, w: box.w, h: box.h * 0.4 }, ctx, { maxSize: ref * 0.6 }); break;
    case "in-bend":
    case "in-bend-sinister": {
      const sin = arr === "in-bend-sinister";
      const p0 = sin ? [field.x + field.w * 0.82, field.y + field.h * 0.15] : [field.x + field.w * 0.18, field.y + field.h * 0.15];
      const p1 = sin ? [field.x + field.w * 0.25, field.y + field.h * 0.78] : [field.x + field.w * 0.75, field.y + field.h * 0.78];
      slots = along(p0, p1, n, ref * 0.4);
      break;
    }
    case "in-saltire": {
      const c = [ctx.fx, ctx.fy];
      const d = Math.min(field.w, field.h) * 0.32;
      const per = Math.max(1, Math.round((n - 1) / 4));
      const pts = [c];
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 1; i <= per; i++) pts.push([c[0] + (dx * d * i) / per, c[1] + (dy * d * i) / per]);
      const s = Math.min((d / per) * 0.85, ref * 0.3);
      slots = pts.slice(0, n).map(([x, y]) => ({ x, y, s }));
      break;
    }
    case "in-cross": {
      const c = [ctx.fx, ctx.fy];
      const d = Math.min(field.w, field.h) * 0.34;
      const per = Math.max(1, Math.round((n - 1) / 4));
      const pts = [c];
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) for (let i = 1; i <= per; i++) pts.push([c[0] + (dx * d * i) / per, c[1] + (dy * d * i) / per]);
      const s = Math.min((d / per) * 0.8, ref * 0.3);
      slots = pts.slice(0, n).map(([x, y]) => ({ x, y, s }));
      break;
    }
    case "in-chevron": {
      // reversed: a chevron inverted, its point in base
      const inv = !!group.reverse;
      const apex = [ctx.fx, field.y + field.h * (inv ? 0.75 : 0.25)];
      const endY = field.y + field.h * (inv ? 0.25 : 0.75);
      const half = Math.ceil(n / 2);
      const left = along(apex, [field.x + field.w * 0.12, endY], half, ref * 0.25);
      const right = along(apex, [field.x + field.w * 0.88, endY], n - half, ref * 0.25);
      slots = [...left, ...right];
      if (n % 2) slots[0] = { ...slots[0], x: apex[0], y: apex[1] + slots[0].s * (inv ? -0.2 : 0.2) };
      const s = Math.min(...slots.map((p) => p.s));
      slots = slots.map((p) => ({ ...p, s }));
      break;
    }
    case "in-orle": {
      const inset = ref * 0.1;
      const { pts, perim, angles } = orlePoints(n, { ...ctx, field }, inset, !!group.reverse);
      const s = Math.min((perim / n) * 0.62, ref * 0.16);
      slots = pts.map(([x, y], i) => ({ x, y, s, a: angles[i] }));
      break;
    }
    case "in-annulo": {
      const r = Math.min(field.w, field.h) * 0.3;
      const s = Math.min(((2 * Math.PI * r) / n) * 0.7, ref * 0.2);
      slots = Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + ((i + (group.reverse ? 0.5 : 0)) * 2 * Math.PI) / n;
        return { x: ctx.fx + Math.cos(a) * r, y: ctx.fy + Math.sin(a) * r, s, a: outwardAngle(Math.cos(a), Math.sin(a)) };
      });
      break;
    }
    case "grid": {
      const cols = Math.ceil(Math.sqrt(n * (box.w / box.h)));
      const rows = [];
      for (let left = n; left > 0; left -= cols) rows.push(Math.min(cols, left));
      slots = fillRows(group.reverse ? rows.reverse() : rows, box, ctx);
      break;
    }
    default: {
      // auto / rows on an open field
      let rows = rowPattern(n);
      if (!ctx.shield && n === 2) rows = [2];
      if (group.reverse) rows = rows.slice().reverse();
      if (n === 1) {
        const s = Math.min(field.w, field.h) * (ctx.shield ? 0.8 : 0.62);
        const cy = ctx.shield ? Math.min(ctx.fy + field.h * 0.04, field.y + field.h * 0.5) : field.y + field.h / 2;
        slots = [{ x: field.x + field.w / 2, y: cy, s }];
      } else slots = fillRows(rows, box, ctx, { maxSize: ref * 0.5 });
    }
  }
  if (avoid) slots = slots.filter((p) => !(p.x > avoid.x && p.x < avoid.x + avoid.w && p.y > avoid.y && p.y < avoid.y + avoid.h)) ;
  return sc(slots);
}

function pad(b, f) {
  const p = Math.min(b.w, b.h) * f;
  return { x: b.x + p, y: b.y + p, w: Math.max(1, b.w - 2 * p), h: Math.max(1, b.h - 2 * p) };
}

function onOrdinary(on, n, ctx, group = {}) {
  const ref = ctx.ref;
  switch (on.flow) {
    case "row":
    case "pyramid":
    case "pile":
    case "column": {
      const b = pad(on.box, 0.12);
      const rows = on.flow === "column" || on.flow === "pile" ? Array(n).fill(1) : on.flow === "pyramid" ? pyramid(n) : [n];
      return fillRows(rows, b, { ...ctx, shape: null }, { fill: 0.86 });
    }
    case "line": {
      const { p, u, len, width } = on.line;
      const p0 = [p[0] - (u[0] * len) / 2.4, p[1] - (u[1] * len) / 2.4];
      const p1 = [p[0] + (u[0] * len) / 2.4, p[1] + (u[1] * len) / 2.4];
      return along(p0, p1, n, width * 0.82);
    }
    case "chevron": {
      const { apex, slope, width } = on.chevron;
      const s = width * 0.8;
      if (n === 1) return [{ x: apex[0], y: apex[1], s }];
      const dx = ref * 0.3;
      const pts = [[apex[0], apex[1]]];
      for (let i = 1; pts.length < n; i++) {
        pts.push([apex[0] - dx * i, apex[1] + dx * i * slope]);
        if (pts.length < n) pts.push([apex[0] + dx * i, apex[1] + dx * i * slope]);
      }
      if (n % 2 === 0) pts.shift();
      return pts.slice(0, n).map(([x, y]) => ({ x, y, s }));
    }
    case "cross":
    case "saltire": {
      const { c, width, diagonal } = on.cross;
      const s = width * 0.8, d = width * 1.15;
      const dirs = diagonal ? [[-diagonal[0][0], -diagonal[0][1]], [diagonal[1][0] * -1, diagonal[1][1] * -1], [diagonal[1][0], diagonal[1][1]], [diagonal[0][0], diagonal[0][1]]] : [[0, -1], [-1, 0], [1, 0], [0, 1]];
      const pts = n % 2 ? [c] : [];
      for (let ring = 1; pts.length < n; ring++) for (const [dx, dy] of dirs) if (pts.length < n) pts.push([c[0] + dx * d * ring, c[1] + dy * d * ring]);
      return pts.map(([x, y]) => ({ x, y, s }));
    }
    case "orle": {
      const { pts, perim, angles } = orlePoints(n, { ...ctx, field: { x: 0, y: 0, w: ctx.W, h: ctx.H } }, on.orle.inset, !!group.reverse);
      const s = Math.min((perim / n) * 0.55, on.orle.inset * 1.7);
      const maxS = on.orle.width ? Math.min((perim / n) * 0.9, on.orle.width * 0.95) : undefined;
      return pts.map(([x, y], i) => ({ x, y, s, maxS, a: angles[i] }));
    }
    default:
      return [];
  }
}

function semy(ctx, scale) {
  const { W, H, ref } = ctx;
  const s = ref * 0.11 * scale;
  const pitch = s * 1.9;
  const out = [];
  for (let r = 0, y = pitch * 0.35; y < H + pitch; r++, y += pitch * 0.866) {
    for (let x = (r % 2 ? pitch / 2 : 0) + pitch * 0.25; x < W + pitch; x += pitch) out.push({ x, y, s });
  }
  return out;
}
