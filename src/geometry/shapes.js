// Flag and shield outlines. Every shape has a size, an outline path, a "fess point" (the visual
// centre heraldic geometry radiates from) and a charge box (the area arrangements fill).

export const SHAPES = {
  // ---- flags (hoist on the left) ----
  rect: { kind: "flag", label: "Rectangle" },
  pennant: { kind: "flag", label: "Pennant" },
  swallowtail: { kind: "flag", label: "Swallowtail" },
  burgee: { kind: "flag", label: "Burgee" },
  gonfalon: { kind: "flag", label: "Gonfalon" },
  "double-pennon": { kind: "flag", label: "Double pennon" },
  // ---- shields ----
  heater: { kind: "shield", label: "Heater" },
  french: { kind: "shield", label: "French" },
  iberian: { kind: "shield", label: "Iberian" },
  kite: { kind: "shield", label: "Norman kite" },
  lozenge: { kind: "shield", label: "Lozenge" },
  oval: { kind: "shield", label: "Oval cartouche" },
};
export const FLAG_SHAPES = Object.keys(SHAPES).filter((k) => SHAPES[k].kind === "flag");
export const SHIELD_SHAPES = Object.keys(SHAPES).filter((k) => SHAPES[k].kind === "shield");

export const RATIOS = [
  [1, 1], [3, 2], [2, 1], [5, 3], [4, 3], [8, 5], [7, 4], [19, 10], [28, 37],
];

const FLAG_H = 600;

export function shapeSize(shape, ratio = [3, 2]) {
  const kind = SHAPES[shape]?.kind || "flag";
  if (kind === "shield") {
    if (shape === "kite") return { W: 520, H: 760 };
    if (shape === "lozenge") return { W: 560, H: 720 };
    if (shape === "oval") return { W: 560, H: 700 };
    return { W: 600, H: 700 };
  }
  if (shape === "gonfalon") return { W: 480, H: 720 };
  if (shape === "double-pennon") return { W: 480, H: 600 };
  const [rw, rh] = ratio;
  return { W: Math.round((FLAG_H * rw) / rh), H: FLAG_H };
}

export function isShield(shape) {
  return SHAPES[shape]?.kind === "shield";
}

const r3 = (n) => Math.round(n * 1000) / 1000;

// Number of tails on a gonfalon (1 to 12, three by default).
export const gonfalonPoints = (opt = {}) => Math.max(1, Math.min(12, Math.round(opt.points ?? 3)));

export function outlinePath(shape, W, H, opt = {}) {
  const notch = opt.notch ?? 0.28;
  switch (shape) {
    case "pennant":
      return `M0 0L${W} ${H / 2}L0 ${H}Z`;
    case "swallowtail":
      return `M0 0H${W}L${W * (1 - notch)} ${H / 2}L${W} ${H}H0Z`;
    case "burgee":
      return `M0 0L${W} ${H * 0.08}L${W * 0.62} ${H / 2}L${W} ${H * 0.92}L0 ${H}Z`;
    case "gonfalon": {
      // `points` tails hang from the base, each a V of equal width (three by default)
      const t = H * 0.78, d = H, n = gonfalonPoints(opt), w = W / n;
      let p = `M0 0H${W}V${t}`;
      for (let i = n - 1; i >= 0; i--) p += `L${r3(w * (i + 0.5))} ${d}L${r3(w * i)} ${t}`;
      return p + "Z";
    }
    case "double-pennon":
      return `M0 0L${W} ${H * 0.46}L${W * 0.3} ${H * 0.46}L${W} ${H}H0Z`;
    case "heater":
      return `M0 0H${W}V${H * 0.46}C${W} ${H * 0.73} ${W * 0.78} ${H * 0.9} ${W / 2} ${H}C${W * 0.22} ${H * 0.9} 0 ${H * 0.73} 0 ${H * 0.46}Z`;
    case "french":
      return `M0 0H${W}V${H * 0.84}Q${W} ${H * 0.92} ${W * 0.92} ${H * 0.92}H${W * 0.6}Q${W * 0.52} ${H * 0.92} ${W / 2} ${H}Q${W * 0.48} ${H * 0.92} ${W * 0.4} ${H * 0.92}H${W * 0.08}Q0 ${H * 0.92} 0 ${H * 0.84}Z`;
    case "iberian":
      return `M0 0H${W}V${H - W / 2}A${W / 2} ${W / 2} 0 0 1 0 ${H - W / 2}Z`;
    case "kite":
      return `M${W / 2} 0C${W * 0.86} 0 ${W} ${H * 0.07} ${W} ${H * 0.2}C${W} ${H * 0.52} ${W * 0.74} ${H * 0.8} ${W / 2} ${H}C${W * 0.26} ${H * 0.8} 0 ${H * 0.52} 0 ${H * 0.2}C0 ${H * 0.07} ${W * 0.14} 0 ${W / 2} 0Z`;
    case "lozenge":
      return `M${W / 2} 0L${W} ${H / 2}L${W / 2} ${H}L0 ${H / 2}Z`;
    case "oval":
      return `M${W / 2} 0A${W / 2} ${H / 2} 0 1 1 ${W / 2} ${H}A${W / 2} ${H / 2} 0 1 1 ${W / 2} 0Z`;
    default:
      return `M0 0H${W}V${H}H0Z`;
  }
}

// Fess point: shields sit a little above centre so the base has room for charges.
export function fessPoint(shape, W, H) {
  switch (shape) {
    case "heater": return { x: W / 2, y: H * 0.43 };
    case "french": return { x: W / 2, y: H * 0.45 };
    case "iberian": return { x: W / 2, y: H * 0.46 };
    case "kite": return { x: W / 2, y: H * 0.36 };
    case "lozenge":
    case "oval": return { x: W / 2, y: H / 2 };
    case "gonfalon": return { x: W / 2, y: H * 0.39 };
    default: return { x: W / 2, y: H / 2 };
  }
}

// The region arrangements of charges should fill (x, y, w, h).
export function chargeBox(shape, W, H, opt = {}) {
  switch (shape) {
    case "pennant": return { x: 0, y: H * 0.2, w: W * 0.5, h: H * 0.6 };
    case "burgee": return { x: 0, y: H * 0.08, w: W * 0.6, h: H * 0.84 };
    case "swallowtail": return { x: 0, y: 0, w: W * (1 - (opt.notch ?? 0.28)), h: H };
    case "gonfalon": return { x: 0, y: 0, w: W, h: H * 0.78 };
    case "double-pennon": return { x: 0, y: H * 0.46, w: W * 0.55, h: H * 0.54 };
    default: return { x: 0, y: 0, w: W, h: H };
  }
}

// x on a cubic Bézier whose y increases monotonically, found by bisection.
function cubicXAtY(p0, p1, p2, p3, y) {
  const cub = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
  let lo = 0, hi = 1;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (cub(p0[1], p1[1], p2[1], p3[1], mid) < y) lo = mid; else hi = mid;
  }
  return cub(p0[0], p1[0], p2[0], p3[0], lo);
}

// Lowest y of the shape's body: below it only a small point or tail hangs (the French shield's
// point), which charges should not be squeezed into.
export function bodyBottom(shape, H) {
  return shape === "french" ? H * 0.92 : H;
}

// x on a quadratic Bézier whose y does not decrease, found by bisection.
function quadXAtY(p0, p1, p2, y) {
  const q = (a, b, c, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;
  let lo = 0, hi = 1;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (q(p0[1], p1[1], p2[1], mid) < y) lo = mid; else hi = mid;
  }
  return q(p0[0], p1[0], p2[0], hi);
}

// Horizontal extent of the outline at height y, sampled from the path geometry analytically
// where easy and by approximation elsewhere. Used to keep arranged charges inside shields.
export function widthAt(shape, W, H, y) {
  const clamp = (v) => Math.max(0, Math.min(W / 2, v));
  switch (shape) {
    case "heater": {
      if (y <= H * 0.46) return [0, W];
      // right flank is a cubic from (W,.46H) via (W,.73H),(.78W,.9H) to (.5W,H); y is monotonic in t
      const cub = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
      let lo = 0, hi = 1;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (cub(0.46 * H, 0.73 * H, 0.9 * H, H, mid) < y) lo = mid; else hi = mid;
      }
      const x = cub(W, W, 0.78 * W, 0.5 * W, lo);
      const half = clamp(x - W / 2);
      return [W / 2 - half, W / 2 + half];
    }
    case "french": {
      // straight flanks, a rounded corner into the flat base, then a small ogee point (see outlinePath)
      if (y <= H * 0.84) return [0, W];
      let x;
      if (y <= H * 0.92) x = quadXAtY([W, H * 0.84], [W, H * 0.92], [W * 0.92, H * 0.92], y);
      else x = quadXAtY([W * 0.6, H * 0.92], [W * 0.52, H * 0.92], [W / 2, H], y);
      const half = clamp(x - W / 2);
      return [W / 2 - half, W / 2 + half];
    }
    case "iberian": {
      const top = H - W / 2;
      if (y <= top) return [0, W];
      const dy = y - top, half = Math.sqrt(Math.max(0, (W / 2) ** 2 - dy * dy));
      return [W / 2 - half, W / 2 + half];
    }
    case "kite": {
      // two cubics on the right flank, mirrored on the left (see outlinePath)
      const x = y <= H * 0.2
        ? cubicXAtY([W / 2, 0], [W * 0.86, 0], [W, H * 0.07], [W, H * 0.2], y)
        : cubicXAtY([W, H * 0.2], [W, H * 0.52], [W * 0.74, H * 0.8], [W / 2, H], y);
      const half = clamp(x - W / 2);
      return [W / 2 - half, W / 2 + half];
    }
    case "lozenge": {
      const half = (W / 2) * (1 - Math.abs(y - H / 2) / (H / 2));
      return [W / 2 - half, W / 2 + half];
    }
    case "oval": {
      const dy = (y - H / 2) / (H / 2), half = (W / 2) * Math.sqrt(Math.max(0, 1 - dy * dy));
      return [W / 2 - half, W / 2 + half];
    }
    case "pennant": {
      const half = Math.abs(y - H / 2) / (H / 2);
      return [0, W * (1 - half)];
    }
    default:
      return [0, W];
  }
}
