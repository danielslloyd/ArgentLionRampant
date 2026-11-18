// Lines of partition. Every styled edge is built the same way: walk a polyline by arc length and
// displace a periodic motif along the local normal. Positive offsets point to the left of the travel
// direction in screen space (outward for clockwise polygons).

export const LINES = {
  straight: { label: "Straight", blazon: "" },
  wavy: { label: "Wavy", blazon: "wavy", amp: 0.035, period: 0.16 },
  indented: { label: "Indented", blazon: "indented", amp: 0.03, period: 0.07 },
  dancetty: { label: "Dancetty", blazon: "dancetty", amp: 0.075, period: 0.3 },
  embattled: { label: "Embattled", blazon: "embattled", amp: 0.05, period: 0.14 },
  engrailed: { label: "Engrailed", blazon: "engrailed", amp: 0.035, period: 0.1 },
  invected: { label: "Invected", blazon: "invected", amp: 0.035, period: 0.1 },
  nebuly: { label: "Nebuly", blazon: "nebuly", amp: 0.04, period: 0.13 },
  raguly: { label: "Raguly", blazon: "raguly", amp: 0.045, period: 0.13 },
  dovetailed: { label: "Dovetailed", blazon: "dovetailed", amp: 0.045, period: 0.15 },
};
export const LINE_ORDER = Object.keys(LINES);

const TAU = Math.PI * 2;
const SAMPLES = 14;

// Each motif returns [u, v] points for one period, u in period units (may run backwards for
// overhanging motifs), v in amplitude units. The last point of a period must equal [1, 0] when
// shifted, so we omit it and let the next period start.
function motif(style) {
  const pts = [];
  switch (style) {
    case "wavy":
      for (let i = 0; i < SAMPLES; i++) { const t = i / SAMPLES; pts.push([t, Math.sin(TAU * t)]); }
      return pts;
    case "engrailed":
    case "invected": {
      const sign = style === "engrailed" ? -1 : 1;
      for (let i = 0; i < SAMPLES; i++) {
        const t = i / SAMPLES; const x = 2 * t - 1;
        pts.push([t, sign * Math.sqrt(Math.max(0, 1 - x * x))]);
      }
      return pts;
    }
    case "nebuly": {
      const k = 0.17, n = SAMPLES * 2;
      for (let i = 0; i < n; i++) { const t = i / n; pts.push([t - k * Math.sin(2 * TAU * t), Math.sin(TAU * t)]); }
      return pts;
    }
    case "indented":
    case "dancetty":
      return [[0, 0], [0.5, 1]];
    case "embattled":
      return [[0, 0], [0.25, 0], [0.25, 1], [0.75, 1], [0.75, 0]];
    case "raguly":
      return [[0, 0], [0.2, 0], [0.38, 1], [0.78, 1], [0.6, 0]];
    case "dovetailed":
      return [[0, 0], [0.22, 0], [0.12, 1], [0.78, 1], [0.68, 0]];
    default:
      return [[0, 0]];
  }
}

function length(points) {
  let L = 0;
  for (let i = 1; i < points.length; i++) L += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return L;
}

// Point and unit tangent at arc length s along a polyline.
function at(points, cum, s) {
  let i = 1;
  while (i < points.length - 1 && cum[i] < s) i++;
  const [x0, y0] = points[i - 1], [x1, y1] = points[i];
  const seg = cum[i] - cum[i - 1] || 1;
  const f = Math.min(1, Math.max(0, (s - cum[i - 1]) / seg));
  const tx = (x1 - x0) / seg, ty = (y1 - y0) / seg;
  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, tx, ty];
}

/**
 * Styled polyline. `ref` is the reference dimension (shield width / flag height) that the line's
 * amplitude and period scale with. Returns a new list of points (start and end are preserved).
 */
export function styleEdge(points, style, ref, opts = {}) {
  const spec = LINES[style];
  if (!spec || style === "straight" || !spec.amp) return points.slice();
  const sign = opts.flip ? -1 : 1;
  const amp = spec.amp * ref * (opts.scale || 1) * sign;
  const L = length(points);
  if (L < 1e-6) return points.slice();
  const n = Math.max(1, Math.round(L / (spec.period * ref * (opts.scale || 1))));
  const P = L / n;
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const m = motif(style);
  const out = [];
  for (let k = 0; k < n; k++) {
    for (const [u, v] of m) {
      const s = Math.min(L, Math.max(0, (k + u) * P));
      const [x, y, tx, ty] = at(points, cum, s);
      // left normal in screen coordinates (y down): (ty, -tx)
      out.push([x + ty * v * amp, y - tx * v * amp]);
    }
  }
  out.push(points[points.length - 1].slice());
  return out;
}

/**
 * Build a closed path from a list of edges. Each edge is { pts: [[x,y],...], style }.
 * Consecutive edges should share endpoints.
 */
export function edgesToPath(edges, ref, opts) {
  const all = [];
  for (const e of edges) {
    const pts = e.style && e.style !== "straight" ? styleEdge(e.pts, e.style, ref, { ...opts, flip: e.flip }) : e.pts;
    for (let i = all.length ? 1 : 0; i < pts.length; i++) all.push(pts[i]);
  }
  return polyPath(all, true);
}

export function polyPath(pts, closed = true) {
  if (!pts.length) return "";
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) d += `L${r(pts[i][0])} ${r(pts[i][1])}`;
  return closed ? d + "Z" : d;
}

export const r = (n) => Math.round(n * 10) / 10;
