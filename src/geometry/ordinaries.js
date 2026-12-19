// Ordinaries and subordinaries. ordinaryGeometry() returns:
//   parts:  regions to fill with the ordinary's tincture
//   frame:  for chief/base/bordure — how much of the field it takes (used to shrink the field box)
//   zones:  boxes where charges "between" the ordinary go, with how a count is shared out
//   on:     slots for charges placed "on" the ordinary
import { region, norm, strip } from "./regions.js";

const P = 4;

export const ORDINARIES = {
  chief: { label: "Chief", blazon: "chief", frame: "top", size: 0.3 },
  base: { label: "Base", blazon: "base", frame: "bottom", size: 0.24 },
  pale: { label: "Pale", blazon: "pale", size: 0.3 },
  fess: { label: "Fess", blazon: "fess", size: 0.3 },
  bend: { label: "Bend", blazon: "bend", size: 0.24 },
  "bend-sinister": { label: "Bend sinister", blazon: "bend sinister", size: 0.24 },
  chevron: { label: "Chevron", blazon: "chevron", size: 0.2 },
  cross: { label: "Cross", blazon: "cross", size: 0.22 },
  saltire: { label: "Saltire", blazon: "saltire", size: 0.2 },
  pall: { label: "Pall", blazon: "pall", size: 0.18 },
  pile: { label: "Pile", blazon: "pile", size: 0.42 },
  bordure: { label: "Bordure", blazon: "bordure", frame: "all", size: 0.1 },
  orle: { label: "Orle", blazon: "orle", size: 0.05 },
  canton: { label: "Canton", blazon: "canton", size: 1 },
  quarter: { label: "Quarter", blazon: "quarter", size: 1 },
  gyron: { label: "Gyron", blazon: "gyron", size: 1 },
  flaunches: { label: "Flaunches", blazon: "flaunches", size: 0.22, plural: true },
  label: { label: "Label", blazon: "label", size: 0.07, count: 3 },
  bars: { label: "Bars", blazon: "bar", plural: "bars", size: 0.1, count: 2 },
  pallets: { label: "Pallets", blazon: "pallet", plural: "pallets", size: 0.1, count: 2 },
  bendlets: { label: "Bendlets", blazon: "bendlet", plural: "bendlets", size: 0.09, count: 2 },
  chevronels: { label: "Chevronels", blazon: "chevronel", plural: "chevronels", size: 0.09, count: 2 },
  // modern flag forms
  "hoist-triangle": { label: "Hoist triangle", blazon: "pile issuant from the hoist", size: 0.5, flag: true },
  "y-pall": { label: "Y (pall from hoist)", blazon: "pall fesswise issuant from the hoist", size: 0.2, flag: true },
  "nordic-cross": { label: "Nordic cross", blazon: "Nordic cross", size: 0.18, flag: true },
  stripe: { label: "Diagonal band", blazon: "bend", size: 0.24, flag: true },
};

export const FRAME_ORDINARIES = new Set(["chief", "base", "bordure"]);

function rect(x, y, w, h, styled) {
  return region([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], styled);
}

// Bands along a direction through a point, with a given width.
function bandThrough(p, u, width, box) {
  const n = [-u[1], u[0]];
  const s = p[0] * n[0] + p[1] * n[1];
  return region(strip(n, s - width / 2, s + width / 2, box), [true, false, true, false]);
}

function crossPolygon(cx, cy, a, b, box) {
  // a = half width of the vertical arm, b = half width of the horizontal arm
  const L = box.x - P, R = box.x + box.w + P, T = box.y - P, B = box.y + box.h + P;
  const pts = [
    [cx - a, T], [cx + a, T], [cx + a, cy - b], [R, cy - b], [R, cy + b], [cx + a, cy + b],
    [cx + a, B], [cx - a, B], [cx - a, cy + b], [L, cy + b], [L, cy - b], [cx - a, cy - b],
  ];
  const styled = [false, true, true, false, true, true, false, true, true, false, true, true];
  return region(pts, styled);
}

// Union of bands radiating from p (pall, Y, saltire) as one polygon, so outlines and lines of
// partition run cleanly round it without seams where the arms meet.
function armsPolygon(p, dirs, w, box) {
  const h = w / 2;
  const pad = w;
  const far = (q, d) => {
    const ts = [];
    if (d[0] > 1e-9) ts.push((box.x + box.w + pad - q[0]) / d[0]);
    if (d[0] < -1e-9) ts.push((box.x - pad - q[0]) / d[0]);
    if (d[1] > 1e-9) ts.push((box.y + box.h + pad - q[1]) / d[1]);
    if (d[1] < -1e-9) ts.push((box.y - pad - q[1]) / d[1]);
    const t = Math.max(0, Math.min(...ts));
    return [q[0] + d[0] * t, q[1] + d[1] * t];
  };
  const arms = dirs.map((d) => ({ d, n: [-d[1], d[0]], ang: Math.atan2(d[1], d[0]) })).sort((a, b) => a.ang - b.ang);
  const edge = (arm, s) => [p[0] + arm.n[0] * h * s, p[1] + arm.n[1] * h * s];
  const inter = (a, ua, b, ub) => {
    const det = ua[0] * -ub[1] - ua[1] * -ub[0];
    if (Math.abs(det) < 1e-9) return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const t = ((b[0] - a[0]) * -ub[1] - (b[1] - a[1]) * -ub[0]) / det;
    return [a[0] + ua[0] * t, a[1] + ua[1] * t];
  };
  const N = arms.length;
  const side = (i, j) => Math.sign(arms[j].d[0] * arms[i].n[0] + arms[j].d[1] * arms[i].n[1]) || 1;
  const corner = (i) => {
    const j = (i + 1) % N;
    return inter(edge(arms[i], side(i, j)), arms[i].d, edge(arms[j], side(j, i)), arms[j].d);
  };
  const pts = [], sty = [];
  for (let i = 0; i < N; i++) {
    const prev = (i - 1 + N) % N, next = (i + 1) % N;
    pts.push(corner(prev), far(edge(arms[i], side(i, prev)), arms[i].d), far(edge(arms[i], side(i, next)), arms[i].d));
    sty.push(true, false, true);
  }
  return region(pts, sty);
}

/**
 * ctx: { W, H, fx, fy, ref, shield, field: {x,y,w,h} } — field is the box left after frame ordinaries.
 */
export function ordinaryGeometry(o, ctx) {
  const { W, H, ref } = ctx;
  const field = ctx.field || { x: 0, y: 0, w: W, h: H };
  const fx = ctx.fx, fy = ctx.fy;
  const box = { x: 0, y: 0, w: W, h: H };
  const def = ORDINARIES[o.type] || {};
  const k = o.size ?? 1;
  const out = { parts: [], zones: [], on: null, frame: null };
  const count = Math.max(1, o.count || def.count || 1);
  switch (o.type) {
    case "chief": {
      const h = H * def.size * k * (ctx.shield ? 1 : 1.1);
      out.parts.push(rect(-P, -P, W + 2 * P, h + P, [false, false, true, false]));
      out.frame = { top: h };
      out.on = { box: { x: 0, y: 0, w: W, h }, flow: "row" };
      break;
    }
    case "base": {
      const h = H * def.size * k;
      const y = ctx.shield ? H * 0.78 - h * 0.3 : H - h;
      out.parts.push(rect(-P, y, W + 2 * P, H - y + P, [true, false, false, false]));
      out.frame = { bottom: H - y };
      out.on = { box: { x: W * 0.25, y, w: W * 0.5, h: H - y }, flow: "row" };
      break;
    }
    case "pale": {
      const w = (ctx.shield ? W : Math.min(W, H * 1.1)) * def.size * k;
      out.parts.push(rect(fx - w / 2, -P, w, H + 2 * P, [false, true, false, true]));
      out.on = { box: { x: fx - w / 2, y: field.y, w, h: field.h }, flow: "column" };
      out.zones = [
        { box: { x: field.x, y: field.y, w: fx - w / 2 - field.x, h: field.h }, flow: "column" },
        { box: { x: fx + w / 2, y: field.y, w: field.x + field.w - fx - w / 2, h: field.h }, flow: "column" },
      ];
      out.share = (n) => [Math.ceil(n / 2), Math.floor(n / 2)];
      break;
    }
    case "fess": {
      const h = H * (ctx.shield ? def.size * 0.95 : 0.33) * k;
      const cy = ctx.shield ? field.y + (field.h) * (fy / H) : fy;
      out.parts.push(rect(-P, cy - h / 2, W + 2 * P, h, [true, false, true, false]));
      out.on = { box: { x: field.x, y: cy - h / 2, w: field.w, h }, flow: "row" };
      out.zones = [
        { box: { x: field.x, y: field.y, w: field.w, h: cy - h / 2 - field.y }, flow: "row" },
        { box: { x: field.x, y: cy + h / 2, w: field.w, h: field.y + field.h - cy - h / 2 }, flow: "pyramid" },
      ];
      out.share = (n) => (n === 2 ? [1, 1] : n === 3 ? [2, 1] : [Math.ceil(n / 2), Math.floor(n / 2)]);
      break;
    }
    case "bars": {
      const h = H * def.size * k;
      const cy = fy, gap = h * 1.0;
      const total = count * h + (count - 1) * gap;
      for (let i = 0; i < count; i++) {
        const y = cy - total / 2 + i * (h + gap);
        out.parts.push(rect(-P, y, W + 2 * P, h, [true, false, true, false]));
      }
      out.zones = [
        { box: { x: field.x, y: field.y, w: field.w, h: cy - total / 2 - field.y }, flow: "row" },
        { box: { x: field.x, y: cy + total / 2, w: field.w, h: field.y + field.h - cy - total / 2 }, flow: "pyramid" },
      ];
      out.share = (n) => (n === 3 ? [2, 1] : [Math.ceil(n / 2), Math.floor(n / 2)]);
      break;
    }
    case "pallets": {
      const w = W * def.size * k, gap = w;
      const total = count * w + (count - 1) * gap;
      for (let i = 0; i < count; i++) out.parts.push(rect(fx - total / 2 + i * (w + gap), -P, w, H + 2 * P, [false, true, false, true]));
      out.zones = [
        { box: { x: field.x, y: field.y, w: fx - total / 2 - field.x, h: field.h }, flow: "column" },
        { box: { x: fx + total / 2, y: field.y, w: field.x + field.w - fx - total / 2, h: field.h }, flow: "column" },
      ];
      out.share = (n) => [Math.ceil(n / 2), Math.floor(n / 2)];
      break;
    }
    case "bend":
    case "bend-sinister":
    case "stripe":
    case "bendlets": {
      const sin = o.type === "bend-sinister" || o.sinister;
      const u = ctx.shield || o.type === "bendlets" ? (sin ? norm([-(W - fx), fy]) : norm([fx, fy])) : (sin ? norm([-W, H]) : norm([W, H]));
      const p = ctx.shield ? [fx, fy] : [W / 2, H / 2];
      const w = ref * (o.type === "stripe" ? ORDINARIES.stripe.size : def.size) * k;
      if (o.type === "bendlets") {
        const n = [-u[1], u[0]], gap = w * 1.1;
        const total = count * w + (count - 1) * gap;
        for (let i = 0; i < count; i++) {
          const s = -total / 2 + i * (w + gap) + w / 2;
          out.parts.push(bandThrough([p[0] + n[0] * s, p[1] + n[1] * s], u, w, box));
        }
      } else out.parts.push(bandThrough(p, u, w, box));
      out.on = { line: { p, u, len: Math.min(W, H) * 1.05, width: w }, flow: "line" };
      // zones: sinister chief and dexter base for a bend
      const zw = field.w * 0.5, zh = field.h * 0.46;
      const upperRight = { x: field.x + field.w - zw, y: field.y, w: zw, h: zh };
      const lowerLeft = { x: field.x, y: field.y + field.h - zh * 1.1, w: zw, h: zh };
      const upperLeft = { x: field.x, y: field.y, w: zw, h: zh };
      const lowerRight = { x: field.x + field.w - zw, y: field.y + field.h - zh * 1.1, w: zw, h: zh };
      out.zones = sin ? [{ box: upperLeft, flow: "pyramid-r" }, { box: lowerRight, flow: "pyramid-r" }] : [{ box: upperRight, flow: "pyramid-r" }, { box: lowerLeft, flow: "pyramid-r" }];
      out.share = (n) => [Math.ceil(n / 2), Math.floor(n / 2)];
      break;
    }
    case "chevron":
    case "chevronels": {
      const w = ref * def.size * k;
      const apexY = (ctx.shield ? field.y + field.h * 0.3 : H * 0.28);
      const slope = ctx.shield ? 1.0 : (H / W) * 1.1;
      const mk = (ay, w2) => {
        const L = [-P, ay + (fx + P) * slope], R = [W + P, ay + (W + P - fx) * slope];
        const Li = [-P, ay + w2 + (fx + P) * slope], Ri = [W + P, ay + w2 + (W + P - fx) * slope];
        return region([L, [fx, ay], R, Ri, [fx, ay + w2], Li], [true, true, false, true, true, false]);
      };
      if (o.type === "chevronels") {
        for (let i = 0; i < count; i++) out.parts.push(mk(apexY + i * w * 2.1, w));
      } else out.parts.push(mk(apexY, w));
      out.on = { chevron: { apex: [fx, apexY + w / 2], slope, width: w }, flow: "chevron" };
      const bottomY = apexY + w * (o.type === "chevronels" ? count * 2.1 : 1);
      out.zones = [
        { box: { x: field.x, y: field.y, w: field.w * 0.42, h: apexY - field.y + w * 0.7 }, flow: "row" },
        { box: { x: field.x + field.w * 0.58, y: field.y, w: field.w * 0.42, h: apexY - field.y + w * 0.7 }, flow: "row" },
        { box: { x: field.x + field.w * 0.25, y: bottomY + field.h * 0.12, w: field.w * 0.5, h: field.y + field.h - bottomY - field.h * 0.12 }, flow: "pyramid" },
      ];
      out.share = (n) => (n === 3 ? [1, 1, 1] : n === 2 ? [1, 1, 0] : [Math.ceil((n - 1) / 2), Math.floor((n - 1) / 2), 1]);
      break;
    }
    case "cross":
    case "nordic-cross": {
      const nordic = o.type === "nordic-cross";
      const w = (nordic ? H : ref) * (nordic ? ORDINARIES["nordic-cross"].size : def.size) * k;
      const cx = nordic ? W * (o.offsetX ?? 0.375) : fx + (o.offsetX ? (o.offsetX - 0.5) * W : 0);
      const cy = ctx.shield ? fy : H / 2;
      out.parts.push(crossPolygon(cx, cy, w / 2, w / 2, box));
      out.on = { cross: { c: [cx, cy], width: w }, flow: "cross" };
      const q = (x0, y0, x1, y1) => ({ box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, flow: "pyramid" });
      out.zones = [
        q(field.x, field.y, cx - w / 2, cy - w / 2), q(cx + w / 2, field.y, field.x + field.w, cy - w / 2),
        q(field.x, cy + w / 2, cx - w / 2, field.y + field.h), q(cx + w / 2, cy + w / 2, field.x + field.w, field.y + field.h),
      ];
      out.share = (n) => [0, 1, 2, 3].map((i) => Math.floor(n / 4) + (i < n % 4 ? 1 : 0));
      break;
    }
    case "saltire": {
      const w = ref * def.size * k;
      const p = ctx.shield ? [fx, fy] : [W / 2, H / 2];
      const u1 = ctx.shield ? norm([fx, fy]) : norm([W, H]);
      const u2 = ctx.shield ? norm([fx - W, fy]) : norm([-W, H]);
      out.parts.push(armsPolygon(p, [u1, [-u1[0], -u1[1]], u2, [-u2[0], -u2[1]]], w, box));
      out.on = { cross: { c: p, width: w, diagonal: [u1, u2] }, flow: "saltire" };
      const zw = field.w * 0.34, zh = field.h * 0.3;
      out.zones = [
        { box: { x: p[0] - zw / 2, y: field.y, w: zw, h: p[1] - field.y - w * 0.8 }, flow: "row" },
        { box: { x: field.x, y: p[1] - zh / 2, w: p[0] - field.x - w * 0.9, h: zh }, flow: "column" },
        { box: { x: p[0] + w * 0.9, y: p[1] - zh / 2, w: field.x + field.w - p[0] - w * 0.9, h: zh }, flow: "column" },
        { box: { x: p[0] - zw / 2, y: p[1] + w * 0.8, w: zw, h: field.y + field.h - p[1] - w * 0.8 }, flow: "row" },
      ];
      out.share = (n) => [0, 1, 2, 3].map((i) => Math.floor(n / 4) + (i < n % 4 ? 1 : 0));
      break;
    }
    case "pall":
    case "y-pall": {
      const w = ref * def.size * k;
      const p = ctx.shield ? [fx, fy] : [W * 0.42, H / 2];
      const arms = o.type === "y-pall" ? [norm([-p[0], -p[1]]), norm([-p[0], H - p[1]]), [1, 0]] : [norm([-fx, -fy]), norm([W - fx, -fy]), [0, 1]];
      out.parts.push(armsPolygon(p, arms, w, box));
      out.on = { box: { x: p[0] - w / 2, y: p[1] - w / 2, w, h: w }, flow: "row" };
      out.zones = o.type === "y-pall"
        ? [{ box: { x: p[0] + w, y: field.y, w: W - p[0] - w * 1.2, h: H / 2 - w }, flow: "row" }, { box: { x: p[0] + w, y: H / 2 + w / 2, w: W - p[0] - w * 1.2, h: H / 2 - w }, flow: "row" }]
        : [{ box: { x: fx - field.w * 0.18, y: field.y, w: field.w * 0.36, h: fy - field.y - w }, flow: "row" },
           { box: { x: field.x, y: fy + w * 0.4, w: fx - w - field.x, h: field.y + field.h - fy - w }, flow: "column" },
           { box: { x: fx + w, y: fy + w * 0.4, w: field.x + field.w - fx - w, h: field.y + field.h - fy - w }, flow: "column" }];
      out.share = (n) => (out.zones.length === 2 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [Math.ceil(n / 3), Math.ceil((n - Math.ceil(n / 3)) / 2), n - Math.ceil(n / 3) - Math.ceil((n - Math.ceil(n / 3)) / 2)]);
      break;
    }
    case "pile": {
      const w = W * def.size * k;
      const depth = field.y + field.h * 0.82;
      out.parts.push(region([[fx - w / 2, -P], [fx + w / 2, -P], [fx, depth]], [false, true, true]));
      out.on = { box: { x: fx - w * 0.3, y: field.y, w: w * 0.6, h: depth * 0.75 }, flow: "pile" };
      out.zones = [
        { box: { x: field.x, y: field.y + field.h * 0.35, w: fx - w * 0.35 - field.x, h: field.h * 0.6 }, flow: "column" },
        { box: { x: fx + w * 0.35, y: field.y + field.h * 0.35, w: field.x + field.w - fx - w * 0.35, h: field.h * 0.6 }, flow: "column" },
      ];
      out.share = (n) => [Math.ceil(n / 2), Math.floor(n / 2)];
      break;
    }
    case "hoist-triangle": {
      const depth = W * def.size * k * (H / W) * 1.0 + (W > H ? 0 : 0);
      const d = Math.min(W * 0.75, H * 0.87 * k);
      out.parts.push(region([[-P, -P], [d, H / 2], [-P, H + P]], [true, true, false]));
      out.on = { box: { x: d * 0.08, y: H * 0.3, w: d * 0.5, h: H * 0.4 }, flow: "column" };
      out.zones = [{ box: { x: d, y: 0, w: W - d, h: H }, flow: "row" }];
      out.share = (n) => [n];
      void depth;
      break;
    }
    case "bordure": {
      const b = ref * def.size * k;
      out.stroke = { width: b * 2 }; // drawn as a stroke along the outline, clipped to the shape
      out.frame = { inset: b };
      out.on = { orle: { inset: b / 2, width: b }, flow: "orle" };
      break;
    }
    case "orle": {
      const b = ref * def.size * k;
      out.strokeInset = { inset: ref * 0.11 * k, width: b };
      out.on = { orle: { inset: ref * 0.11 * k + b / 2 }, flow: "orle" };
      break;
    }
    case "canton":
    case "quarter": {
      const quarter = o.type === "quarter";
      const sinister = !!o.sinister;
      const w = ctx.shield ? W * (quarter ? 0.5 : 0.36) * k : W * (quarter ? 0.5 : 0.4) * k;
      const h = ctx.shield ? (quarter ? fy : W * 0.36 * k) : H * (quarter ? 0.5 : 0.5) * k;
      const x = sinister ? W - w : -P;
      out.parts.push(rect(x, -P, w + P, h + P, sinister ? [false, false, true, true] : [false, true, true, false]));
      out.on = { box: { x: sinister ? W - w : 0, y: 0, w, h }, flow: "pyramid" };
      out.avoid = { x: sinister ? W - w : 0, y: 0, w, h };
      break;
    }
    case "gyron": {
      // The lower half of the dexter chief quarter, cut by a line from the fess point to the corner.
      const sinister = !!o.sinister;
      const ex = sinister ? W + P : -P;
      const dx = sinister ? W + P - fx : fx + P;
      const corner = [ex, fy - dx];
      out.parts.push(region(sinister ? [[fx, fy], corner, [ex, fy]] : [[fx, fy], [ex, fy], corner], [true, false, true]));
      const cx = (fx + 2 * ex) / 3, cy = fy - dx / 3, s = dx * 0.34;
      out.on = { box: { x: cx - s / 2, y: cy - s / 2, w: s, h: s }, flow: "pyramid" };
      out.avoid = { x: sinister ? fx : 0, y: Math.max(0, fy - dx), w: Math.abs(fx - ex), h: Math.min(fy, dx) };
      break;
    }
    case "flaunches": {
      const d = W * def.size * k;
      const ry = (H + 2 * P) / 2 + 0.5;
      const arc = (x0, sweep) => `M${x0} ${-P}A${d} ${ry} 0 0 ${sweep} ${x0} ${H + P}Z`;
      out.paths = [arc(0, 1), arc(W, 0)];
      out.zones = [{ box: { x: d * 0.9, y: field.y, w: W - d * 1.8, h: field.h }, flow: "pyramid" }];
      out.share = (n) => [n];
      break;
    }
    case "label": {
      const h = H * def.size * k, y = field.y + H * 0.05, n = count;
      const bar = rect(W * 0.12, y, W * 0.76, h, false);
      out.parts.push(bar);
      for (let i = 0; i < n; i++) {
        const cx = W * 0.12 + (W * 0.76 * (i + 0.5)) / n, pw = (W * 0.76) / n * 0.42;
        out.parts.push(region([[cx - pw / 2, y + h - 1], [cx + pw / 2, y + h - 1], [cx + pw * 0.7, y + h * 3.2], [cx - pw * 0.7, y + h * 3.2]], false));
      }
      break;
    }
    default:
      break;
  }
  return out;
}

// Shrink the field box by any chief / base / bordure present, and move the fess point to the
// middle of what remains.
export function fieldFrame(ordinaries, ctx) {
  let top = 0, bottom = 0, inset = 0;
  for (const o of ordinaries) {
    if (!FRAME_ORDINARIES.has(o.type) || o.hidden) continue;
    const g = ordinaryGeometry(o, { ...ctx, field: null });
    if (g.frame?.top) top = Math.max(top, g.frame.top);
    if (g.frame?.bottom) bottom = Math.max(bottom, g.frame.bottom);
    if (g.frame?.inset) inset = Math.max(inset, g.frame.inset);
  }
  const { W, H } = ctx;
  const field = { x: inset, y: Math.max(top, inset), w: W - 2 * inset, h: H - Math.max(top, inset) - Math.max(bottom, inset) };
  const fy = top ? field.y + field.h * (ctx.shield ? 0.42 : 0.5) : ctx.fy;
  return { field, fy };
}
