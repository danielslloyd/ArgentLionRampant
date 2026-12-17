// Merge overlapping sub-shapes of a charge into one clean silhouette, so an outlined charge shows
// only its outer edge (and real holes) instead of the seams and accidental holes left where pieces
// overlap or wind in opposite directions. Paths are flattened to polygons and combined with Clipper.
import ClipperLib from "clipper-lib";

const S = 1000; // Clipper works in integers
const TOL = 0.04; // largest gap, in charge units, between a curve and its flattened chord

// ---- parsing and flattening (absolute and relative M L H V Q C A Z) ----
function flatten(d) {
  const polys = [];
  let cur = null, x = 0, y = 0, sx = 0, sy = 0;
  const toks = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  let i = 0, cmd = "";
  const num = () => +toks[i++];
  const isNum = () => i < toks.length && !/[a-zA-Z]/.test(toks[i]);
  const push = (px, py) => { cur.push([px, py]); x = px; y = py; };
  const steps = (len) => Math.max(2, Math.ceil(Math.sqrt(len / TOL) / 2));
  while (i < toks.length) {
    if (!isNum()) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase() && cmd !== "z" ? 1 : 0;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case "M": {
        const px = num() + ox, py = num() + oy;
        cur = []; polys.push(cur); sx = px; sy = py; push(px, py);
        cmd = rel ? "l" : "L";
        break;
      }
      case "L": push(num() + ox, num() + oy); break;
      case "H": push(num() + (rel ? x : 0), y); break;
      case "V": push(x, num() + (rel ? y : 0)); break;
      case "Q": {
        const x0 = x, y0 = y, cx = num() + ox, cy = num() + oy, ex = num() + ox, ey = num() + oy;
        const n = steps(Math.hypot(cx - x0, cy - y0) + Math.hypot(ex - cx, ey - cy));
        for (let k = 1; k <= n; k++) {
          const t = k / n, u = 1 - t;
          push(u * u * x0 + 2 * u * t * cx + t * t * ex, u * u * y0 + 2 * u * t * cy + t * t * ey);
        }
        break;
      }
      case "C": {
        const x0 = x, y0 = y, c1x = num() + ox, c1y = num() + oy, c2x = num() + ox, c2y = num() + oy, ex = num() + ox, ey = num() + oy;
        const n = steps(Math.hypot(c1x - x0, c1y - y0) + Math.hypot(c2x - c1x, c2y - c1y) + Math.hypot(ex - c2x, ey - c2y));
        for (let k = 1; k <= n; k++) {
          const t = k / n, u = 1 - t;
          push(u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex, u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey);
        }
        break;
      }
      case "A": {
        const rx0 = num(), ry0 = num(), rotDeg = num(), large = num(), sweep = num(), ex = num() + ox, ey = num() + oy;
        arc(x, y, rx0, ry0, rotDeg, large, sweep, ex, ey).forEach(([px, py]) => push(px, py));
        break;
      }
      case "Z": x = sx; y = sy; break;
      default: throw new Error("union: unsupported path command " + cmd);
    }
  }
  return polys.filter((p) => p.length > 2);
}

// SVG endpoint arc → points (https://www.w3.org/TR/SVG/implnote.html#ArcConversionEndpointToCenter)
function arc(x1, y1, rx, ry, rotDeg, large, sweep, x2, y2) {
  if (!rx || !ry) return [[x2, y2]];
  rx = Math.abs(rx); ry = Math.abs(ry);
  const phi = (rotDeg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const r = Math.max(rx, ry);
  const n = Math.max(2, Math.ceil(Math.abs(dt) / (2 * Math.acos(Math.max(-1, 1 - TOL / r)))));
  const out = [];
  for (let k = 1; k <= n; k++) {
    const t = t1 + (dt * k) / n;
    const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    out.push([cp * ex - sp * ey + cx, sp * ex + cp * ey + cy]);
  }
  out[out.length - 1] = [x2, y2];
  return out;
}

// ---- Clipper ----
const toClip = (poly) => {
  const p = poly.map(([px, py]) => ({ X: Math.round(px * S), Y: Math.round(py * S) }));
  if (!ClipperLib.Clipper.Orientation(p)) p.reverse();
  return p;
};

function run(type, a, b = []) {
  const c = new ClipperLib.Clipper();
  c.AddPaths(a, ClipperLib.PolyType.ptSubject, true);
  if (b.length) c.AddPaths(b, ClipperLib.PolyType.ptClip, true);
  const out = new ClipperLib.Paths();
  c.Execute(type, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return out;
}

/** A shape: every closed sub-path of `d` filled, overlaps merged whatever their winding. */
export const shape = (d) => run(ClipperLib.ClipType.ctUnion, flatten(d).map(toClip));
/** Union of shapes (or path strings). */
export const uni = (...parts) => run(ClipperLib.ClipType.ctUnion, parts.flatMap((p) => (typeof p === "string" ? shape(p) : p)));
/** `a` with `b` cut out of it. */
export const sub = (a, b) => run(ClipperLib.ClipType.ctDifference, typeof a === "string" ? shape(a) : a, typeof b === "string" ? shape(b) : b);
/** Copies of a shape rotated round (cx, cy), merged. */
export function radialU(n, a, cx = 50, cy = 50, offset = 0) {
  const base = typeof a === "string" ? shape(a) : a;
  const copies = [];
  for (let i = 0; i < n; i++) {
    const t = ((offset + (i * 360) / n) * Math.PI) / 180, co = Math.cos(t), si = Math.sin(t);
    for (const p of base) copies.push(p.map(({ X, Y }) => ({ X: Math.round(cx * S + (X - cx * S) * co - (Y - cy * S) * si), Y: Math.round(cy * S + (X - cx * S) * si + (Y - cy * S) * co) })));
  }
  return run(ClipperLib.ClipType.ctUnion, copies);
}

const r2 = (v) => Math.round((v / S) * 100) / 100;
/** Polygons back to a path (draw it with fill-rule evenodd). */
export const toD = (polys) => polys.map((p) => "M" + ClipperLib.JS.Lighten(p, S * 0.01).map((q) => `${r2(q.X)} ${r2(q.Y)}`).join("L") + "Z").join("");

/** Build a path once, on first use. */
export function once(fn) {
  let v = null;
  return () => (v ??= fn());
}
