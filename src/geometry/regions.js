// Shared polygon helpers. A region is { pts: [[x,y]...], styled: [bool per edge] } where edge i runs
// from pts[i] to pts[i+1]. Regions are normalised to clockwise order (screen space) so that a line of
// partition's positive offset always points away from the region.
import { edgesToPath, polyPath } from "./lines.js";

export const BIG = 4000;

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

export function region(pts, styled) {
  const s = Array.isArray(styled) ? styled : pts.map(() => !!styled);
  if (signedArea(pts) < 0) {
    // reverse points; edge i (p_i -> p_i+1) becomes edge (n-2-i) in the reversed list
    const n = pts.length;
    const rp = pts.slice().reverse();
    const rs = new Array(n);
    for (let i = 0; i < n; i++) rs[(n - 2 - i + n) % n] = s[i];
    return { pts: rp, styled: rs };
  }
  return { pts, styled: s };
}

// Build the SVG path for a region, merging consecutive styled edges into continuous polylines so a
// motif flows through corners (e.g. the apex of a chevron).
export function regionPath(reg, line, ref, opts = {}) {
  const { pts, styled } = reg;
  const n = pts.length;
  if (!line || line === "straight" || !styled.some(Boolean)) return polyPath(pts, true);
  // rotate so we start at the beginning of a run of styled edges (or anywhere if all styled)
  let start = 0;
  if (!styled.every(Boolean)) {
    for (let i = 0; i < n; i++) if (styled[i] && !styled[(i - 1 + n) % n]) { start = i; break; }
  }
  const edges = [];
  let cur = null;
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    const a = pts[i], b = pts[(i + 1) % n];
    const st = styled[i];
    if (cur && cur.styled === st && st) cur.pts.push(b);
    else {
      if (cur) edges.push(cur);
      cur = { styled: st, pts: [a, b] };
    }
  }
  if (cur) edges.push(cur);
  return edgesToPath(edges.map((e) => ({ pts: e.pts, style: e.styled ? line : "straight" })), ref, opts);
}

// Clip an infinite line through p with direction u to a big box, returning two far points.
export function farLine(p, u) {
  return [[p[0] - u[0] * BIG, p[1] - u[1] * BIG], [p[0] + u[0] * BIG, p[1] + u[1] * BIG]];
}

export function norm(v) {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
}

// Clip segment endpoints of a styled boundary to the drawing box, so motifs are laid out over the
// visible length rather than over the far-away construction length.
export function clipToBox(p0, p1, box, pad = 0) {
  const [x0, y0] = p0, [x1, y1] = p1;
  const dx = x1 - x0, dy = y1 - y0;
  let t0 = 0, t1 = 1;
  const xmin = box.x - pad, xmax = box.x + box.w + pad, ymin = box.y - pad, ymax = box.y + box.h + pad;
  for (const [p, q] of [[-dx, x0 - xmin], [dx, xmax - x0], [-dy, y0 - ymin], [dy, ymax - y0]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
  }
  if (t0 > t1) return null;
  return [[x0 + dx * t0, y0 + dy * t0], [x0 + dx * t1, y0 + dy * t1]];
}

// Strip polygon perpendicular to a unit normal n: points p with a <= p·n <= b. Long sides styled.
export function strip(n, a, b, box) {
  const u = [-n[1], n[0]]; // along-strip direction
  const c = [box.x + box.w / 2, box.y + box.h / 2];
  const cn = c[0] * n[0] + c[1] * n[1];
  const half = Math.hypot(box.w, box.h) / 2 + 2;
  const at = (s, t) => [c[0] + n[0] * (s - cn) + u[0] * t, c[1] + n[1] * (s - cn) + u[1] * t];
  return [at(a, -half), at(a, half), at(b, half), at(b, -half)];
}

export function projRange(n, box) {
  const corners = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]];
  const vals = corners.map((p) => p[0] * n[0] + p[1] * n[1]);
  return [Math.min(...vals), Math.max(...vals)];
}
