// Shape outlines as dense polygons, and true inward offsets of them. Bordures, orles and charges
// set round the edge all follow these, so they trace every curve, notch and tail of the outline.
import ClipperLib from "clipper-lib";
import { outlinePath } from "./shapes.js";

const STEP = 2; // target length of one sampled segment on a curve, in shape units
const S = 100; // Clipper works in integers: scale up for sub-unit precision

// Sample an absolute SVG path (M L H V C Q A Z, as outlinePath writes them) into a polygon.
export function samplePath(d) {
  const tok = d.match(/[MLHVCQAZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || [];
  const pts = [];
  let i = 0, cmd = "", x = 0, y = 0;
  const num = () => +tok[i++];
  const push = (px, py) => {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(px - last[0], py - last[1]) > 1e-6) pts.push([px, py]);
  };
  const curve = (f, approxLen) => {
    const n = Math.max(4, Math.ceil(approxLen / STEP));
    for (let k = 1; k <= n; k++) push(...f(k / n));
  };
  while (i < tok.length) {
    if (/[a-z]/i.test(tok[i])) cmd = tok[i++].toUpperCase();
    switch (cmd) {
      case "M": x = num(); y = num(); push(x, y); cmd = "L"; break;
      case "L": x = num(); y = num(); push(x, y); break;
      case "H": x = num(); push(x, y); break;
      case "V": y = num(); push(x, y); break;
      case "C": {
        const x0 = x, y0 = y, x1 = num(), y1 = num(), x2 = num(), y2 = num();
        x = num(); y = num();
        const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2);
        const ex = x, ey = y;
        curve((t) => {
          const u = 1 - t;
          return [u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey];
        }, len);
        break;
      }
      case "Q": {
        const x0 = x, y0 = y, x1 = num(), y1 = num();
        x = num(); y = num();
        const ex = x, ey = y;
        curve((t) => {
          const u = 1 - t;
          return [u * u * x0 + 2 * u * t * x1 + t * t * ex, u * u * y0 + 2 * u * t * y1 + t * t * ey];
        }, Math.hypot(x1 - x0, y1 - y0) + Math.hypot(ex - x1, ey - y1));
        break;
      }
      case "A": {
        const rx0 = num(), ry0 = num(), rot = num(), large = num(), sweep = num();
        const x0 = x, y0 = y;
        x = num(); y = num();
        arc(x0, y0, rx0, ry0, rot, large, sweep, x, y, curve);
        break;
      }
      case "Z": cmd = ""; break;
      default: i++;
    }
  }
  if (pts.length > 1 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1e-6) pts.pop();
  return pts;
}

// SVG elliptical arc, endpoint form to centre form (SVG spec F.6.5), then sampled.
function arc(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2, curve) {
  const phi = (phiDeg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  if (fs && dt < 0) dt += 2 * Math.PI;
  curve((t) => {
    const a = t1 + dt * t, ex = rx * Math.cos(a), ey = ry * Math.sin(a);
    return [cp * ex - sp * ey + cx, sp * ex + cp * ey + cy];
  }, Math.abs(dt) * Math.max(rx, ry));
}

// Signed area: positive for a polygon that runs clockwise on screen (y down).
export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

// Clockwise, starting at the top point nearest the middle (so styled edges put their seam there).
function normalise(pts, W) {
  if (signedArea(pts) < 0) pts = pts.slice().reverse();
  let best = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i], [bx, by] = pts[best];
    if (y < by - 0.5 || (Math.abs(y - by) <= 0.5 && Math.abs(x - W / 2) < Math.abs(bx - W / 2))) best = i;
  }
  return [...pts.slice(best), ...pts.slice(0, best)];
}

const cache = new Map();
// The shape's outline, clockwise, as a dense polygon.
// opt: the shape's options (a gonfalon's number of points).
export function outlinePolygon(shape, W, H, opt = {}) {
  const key = `${shape}:${W}:${H}:${shape === "gonfalon" ? opt.points ?? "" : ""}`;
  if (!cache.has(key)) cache.set(key, normalise(samplePath(outlinePath(shape, W, H, opt)), W));
  return cache.get(key);
}

const toPath = (pts) => pts.map(([x, y]) => ({ X: Math.round(x * S), Y: Math.round(y * S) }));
const fromPath = (p) => p.map((q) => [q.X / S, q.Y / S]);

/**
 * The region inside `pts` at least `d` from its edge, as clockwise polygons (several when a narrow
 * neck pinches it apart, none when nothing is left). Inner corners stay pointed unless `round`
 * (styled edges such as engrailed need room to turn a corner).
 * `clip` (optional) is a rectangle {x, y, w, h} the outline is cut to first.
 */
// cached per outline (outlinePolygon hands out one array per shape), then per offset
const insetCache = new WeakMap();
export function insetPolygons(pts, d, W, clip = null, round = false) {
  let byPts = insetCache.get(pts);
  if (!byPts) insetCache.set(pts, (byPts = new Map()));
  const key = `${d}:${W}:${clip ? [clip.x, clip.y, clip.w, clip.h] : ""}:${round}`;
  if (!byPts.has(key)) {
    if (byPts.size > 200) byPts.clear();
    byPts.set(key, computeInset(pts, d, W, clip, round));
  }
  return byPts.get(key);
}

function computeInset(pts, d, W, clip, round) {
  let paths = [toPath(pts)];
  if (clip) {
    const c = new ClipperLib.Clipper();
    c.AddPaths(paths, ClipperLib.PolyType.ptSubject, true);
    c.AddPath(toPath([[clip.x, clip.y], [clip.x + clip.w, clip.y], [clip.x + clip.w, clip.y + clip.h], [clip.x, clip.y + clip.h]]), ClipperLib.PolyType.ptClip, true);
    const out = new ClipperLib.Paths();
    c.Execute(ClipperLib.ClipType.ctIntersection, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
    paths = out;
  }
  // mitred joins: the inset of a notch or the gap between tails comes to a point, as the outline
  // does (the limit only squares off spikes more than 8 widths long)
  const co = new ClipperLib.ClipperOffset(8, 0.05 * S);
  co.AddPaths(paths, round ? ClipperLib.JoinType.jtRound : ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  const out = new ClipperLib.Paths();
  co.Execute(out, -d * S);
  return out
    .map(fromPath)
    .filter((p) => p.length > 2 && Math.abs(signedArea(p)) > 1)
    .map((p) => normalise(p, W))
    .sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
}
