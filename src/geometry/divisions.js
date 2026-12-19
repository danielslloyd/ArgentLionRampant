// Field divisions. divisionParts() returns the regions drawn over a base fill of slot 0, each with
// the tincture slot it takes. Bands (barry, paly, tierced, flag tribands) share one engine.
import { region, norm, strip, projRange } from "./regions.js";

const P = 4; // pad outside the box for styled edges

export const DIVISIONS = {
  plain: { label: "Plain", slots: 1, blazon: "" },
  "per-pale": { label: "Per pale", slots: 2, blazon: "Per pale", lines: true },
  "per-fess": { label: "Per fess", slots: 2, blazon: "Per fess", lines: true },
  "per-bend": { label: "Per bend", slots: 2, blazon: "Per bend", lines: true },
  "per-bend-sinister": { label: "Per bend sinister", slots: 2, blazon: "Per bend sinister", lines: true },
  "per-chevron": { label: "Per chevron", slots: 2, blazon: "Per chevron", lines: true },
  "per-saltire": { label: "Per saltire", slots: 2, blazon: "Per saltire", lines: true },
  quarterly: { label: "Quarterly", slots: 2, blazon: "Quarterly", lines: true },
  "per-pall": { label: "Tierced per pall", slots: 3, blazon: "Tierced per pall", lines: true },
  "tierced-pale": { label: "Tierced in pale", slots: 3, blazon: "Tierced per pale", lines: true },
  "tierced-fess": { label: "Tierced in fess", slots: 3, blazon: "Tierced per fess", lines: true },
  paly: { label: "Paly", slots: 2, blazon: "Paly", count: 6, lines: true },
  barry: { label: "Barry", slots: 2, blazon: "Barry", count: 6, lines: true },
  bendy: { label: "Bendy", slots: 2, blazon: "Bendy", count: 6, lines: true },
  "bendy-sinister": { label: "Bendy sinister", slots: 2, blazon: "Bendy sinister", count: 6, lines: true },
  chevronny: { label: "Chevronny", slots: 2, blazon: "Chevronny", count: 6 },
  gyronny: { label: "Gyronny", slots: 2, blazon: "Gyronny", count: 8 },
  chequy: { label: "Chequy", slots: 2, blazon: "Chequy", count: 6 },
  lozengy: { label: "Lozengy", slots: 2, blazon: "Lozengy", count: 5 },
  // flag layouts (Modern mode); weights give unequal bands, e.g. Colombia 2:1:1
  "bands-h": { label: "Horizontal bands", slots: 5, blazon: "Barry", flag: true, lines: true },
  "bands-v": { label: "Vertical bands", slots: 5, blazon: "Paly", flag: true, lines: true },
};

function bandsRegions(n, weights, slotsFor, box, splitAt, line) {
  const total = weights.reduce((a, b) => a + b, 0);
  const [lo, hi] = projRange(n, box);
  const parts = [];
  let acc = 0;
  const cuts = [];
  for (let i = 0; i < weights.length - 1; i++) { acc += weights[i]; cuts.push(lo + ((hi - lo) * acc) / total); }
  if (splitAt != null && weights.length === 2) cuts[0] = splitAt;
  for (let i = 1; i < weights.length; i++) {
    const a = cuts[i - 1], b = i < cuts.length ? cuts[i] : hi + P;
    const pts = strip(n, a, b, box);
    // styled edges: the long sides that are interior cuts (edge 0..1 is side a? strip returns
    // [a,-], [a,+], [b,+], [b,-]: edge0 = side a, edge2 = side b)
    const styled = [true, false, i < cuts.length, false];
    parts.push({ reg: region(pts, styled), slot: slotsFor(i), line });
  }
  return parts;
}

export function divisionParts(div, ctx) {
  const { W, H, fx, fy } = ctx;
  const box = { x: 0, y: 0, w: W, h: H };
  const type = div.type || "plain";
  const line = div.line || "straight";
  const count = Math.max(2, div.count || DIVISIONS[type]?.count || 6);
  const alt = (i) => i % 2;
  switch (type) {
    case "per-pale": return bandsRegions([1, 0], [1, 1], () => 1, box, fx, line);
    case "per-fess": return bandsRegions([0, 1], [1, 1], () => 1, box, fy, line);
    case "tierced-pale": return bandsRegions([1, 0], [1, 1, 1], (i) => i, box, null, line);
    case "tierced-fess": return bandsRegions([0, 1], [1, 1, 1], (i) => i, box, null, line);
    case "paly": return bandsRegions([1, 0], Array(count).fill(1), alt, box, null, line);
    case "barry": return bandsRegions([0, 1], Array(count).fill(1), alt, box, null, line);
    case "bands-h":
    case "bands-v": {
      const w = div.weights?.length ? div.weights : [1, 1, 1];
      const nrm = type === "bands-h" ? [0, 1] : [1, 0];
      const slots = div.bandSlots?.length ? div.bandSlots : w.map((_, i) => i);
      return bandsRegions(nrm, w, (i) => slots[i] ?? i % 2, box, null, line);
    }
    case "per-bend":
    case "per-bend-sinister":
    case "bendy":
    case "bendy-sinister": {
      const sin = type.endsWith("sinister");
      // bend runs from dexter chief through the fess point
      const u = sin ? norm([-(W - fx), fy]) : norm([fx, fy]);
      const n = [-u[1], u[0]];
      const split = fx * n[0] + fy * n[1];
      if (type.startsWith("per-")) return bandsRegions(n, [1, 1], () => 1, box, split, line);
      return bandsRegions(n, Array(count).fill(1), alt, box, null, line);
    }
    case "per-chevron": {
      const apex = [fx, fy - ctx.ref * 0.12];
      const slope = ctx.shield ? 0.95 : H / W;
      const left = [-P, apex[1] + (apex[0] + P) * slope];
      const right = [W + P, apex[1] + (W + P - apex[0]) * slope];
      const pts = [left, apex, right, [W + P, H + 4000], [-P, H + 4000]];
      return [{ reg: region(pts, [true, true, false, false, false]), slot: 1, line }];
    }
    case "chevronny": {
      const slope = ctx.shield ? 0.95 : H / W;
      const step = (H * 1.25) / count;
      const parts = [];
      for (let i = 1; i < count + 2; i += 2) {
        const y0 = -H * 0.25 + i * step, y1 = y0 + step;
        const band = [[-P, y0 + fx * slope], [fx, y0], [W + P, y0 + (W - fx) * slope], [W + P, y1 + (W - fx) * slope], [fx, y1], [-P, y1 + fx * slope]];
        parts.push({ reg: region(band, false), slot: 1, line: "straight" });
      }
      return parts;
    }
    case "per-saltire": {
      const p = [fx, fy];
      const u1 = norm([fx, fy]), u2 = norm([fx - W, fy]);
      const far = 3 * Math.max(W, H);
      const A = [p[0] - u1[0] * far, p[1] - u1[1] * far]; // towards dexter chief
      const D = [p[0] + u1[0] * far, p[1] + u1[1] * far]; // towards sinister base
      const B = [p[0] - u2[0] * far, p[1] - u2[1] * far]; // towards sinister chief
      const C = [p[0] + u2[0] * far, p[1] + u2[1] * far]; // towards dexter base
      // flanks take slot 1; styled edges are clipped by the motif engine only near the box, so we
      // use short arms that end just outside the box instead of far points
      const arm = (q) => clipFar(p, q, box);
      return [
        { reg: region([arm(A), p, arm(C), [-4000, fy]], [true, true, false, false]), slot: 1, line },
        { reg: region([arm(B), [4000 + W, fy], arm(D), p], [false, false, true, true]), slot: 1, line },
      ];
    }
    case "quarterly": {
      return [
        { reg: region([[fx, -P], [W + P, -P], [W + P, fy], [fx, fy]], [false, false, true, true]), slot: 1, line },
        { reg: region([[-P, fy], [fx, fy], [fx, H + P], [-P, H + P]], [true, true, false, false]), slot: 1, line },
      ];
    }
    case "per-pall": {
      // Y from the chief corners to the fess point, then down to base: three regions
      const p = [fx, fy];
      const tl = clipFar(p, [p[0] - fx * 3, p[1] - fy * 3], box);
      const tr = clipFar(p, [p[0] + (W - fx) * 3, p[1] - fy * 3], box);
      const bt = [fx, H + P];
      return [
        { reg: region([tl, p, bt, [-P, H + P], [-P, -P]], [true, true, false, false, false]), slot: 1, line },
        { reg: region([tr, [W + P, -P], [W + P, H + P], bt, p], [false, false, false, true, true]), slot: 2, line },
      ];
    }
    case "gyronny": {
      const n = count % 2 ? count + 1 : count;
      const parts = [];
      const far = 3 * Math.max(W, H);
      // Lines run from the fess point through the pale line upward and round towards dexter;
      // the first tincture takes the gyron beside the top of the pale on the dexter side.
      const s = (2 * Math.PI) / n;
      for (let i = 1; i < n; i += 2) {
        const a1 = -Math.PI / 2 - i * s;
        const a0 = a1 - s;
        const p = [fx, fy];
        parts.push({ reg: region([p, [fx + Math.cos(a0) * far, fy + Math.sin(a0) * far], [fx + Math.cos(a1) * far, fy + Math.sin(a1) * far]], false), slot: 1, line: "straight" });
      }
      return parts;
    }
    case "chequy": {
      const cols = count, s = W / cols, rows = Math.ceil(H / s);
      const parts = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if ((r + c) % 2 === 1) parts.push({ reg: region([[c * s, r * s], [(c + 1) * s, r * s], [(c + 1) * s, (r + 1) * s], [c * s, (r + 1) * s]], false), slot: 1, line: "straight" });
      }
      return parts;
    }
    case "lozengy": {
      const cols = count, w = W / cols, h = w * 1.5, rows = Math.ceil((2 * H) / h) + 2;
      const parts = [];
      // diamonds in offset rows tile the plane; colouring alternate rows gives the lozengy pattern
      for (let r = 0; r <= rows; r += 2) for (let c = 0; c <= cols; c++) {
        const cx = c * w, cy = r * (h / 2);
        parts.push({ reg: region([[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]], false), slot: 1, line: "straight" });
      }
      return parts;
    }
    default:
      return [];
  }
}

// Point where the ray p->q leaves the box (plus pad), so styled edges stay short.
function clipFar(p, q, box) {
  const dx = q[0] - p[0], dy = q[1] - p[1];
  let t = 1;
  if (dx > 0) t = Math.min(t, (box.x + box.w + P - p[0]) / dx);
  if (dx < 0) t = Math.min(t, (box.x - P - p[0]) / dx);
  if (dy > 0) t = Math.min(t, (box.y + box.h + P - p[1]) / dy);
  if (dy < 0) t = Math.min(t, (box.y - P - p[1]) / dy);
  return [p[0] + dx * t, p[1] + dy * t];
}

export function divisionSlots(div) {
  const def = DIVISIONS[div.type || "plain"];
  if (!def) return 1;
  if (div.type === "bands-h" || div.type === "bands-v") {
    const s = div.bandSlots?.length ? div.bandSlots : (div.weights || [1, 1, 1]).map((_, i) => i);
    return Math.max(...s) + 1;
  }
  return def.slots;
}
