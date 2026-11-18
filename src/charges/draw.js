// Small drawing helpers for the original charges. All coordinates are in the charge's own viewBox.

export const f = (n) => Math.round(n * 100) / 100;

export function starPts(n, cx, cy, r1, r2, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = rot + (i * Math.PI) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

export const poly = (pts) => "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z";

export function star(n, cx = 50, cy = 50, r1 = 48, ratio = 0.4, rot) {
  return poly(starPts(n, cx, cy, r1, r1 * ratio, rot));
}

export const circle = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

export const ring = (cx, cy, r1, r2) => circle(cx, cy, r1) + circle(cx, cy, r2);

// Crescent between an outer circle and an offset inner circle (horns up when dy < 0).
export function crescent(cx = 50, cy = 56, R = 42, r = 35, dy = -12, dx = 0) {
  const ix = cx + dx, iy = cy + dy;
  const d = Math.hypot(dx, dy);
  const a = (R * R - r * r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, R * R - a * a));
  const ux = dx / d, uy = dy / d;
  const px = cx + ux * a, py = cy + uy * a;
  // p1 is to the right of the centre line looking along u; outer arc runs away from the inner circle
  const p1 = [px - uy * h, py + ux * h], p2 = [px + uy * h, py - ux * h];
  void ix; void iy;
  const outerLarge = a > 0 ? 1 : 0, innerLarge = a - d > 0 ? 1 : 0;
  return `M${f(p1[0])} ${f(p1[1])}A${R} ${R} 0 ${outerLarge} 1 ${f(p2[0])} ${f(p2[1])}A${r} ${r} 0 ${innerLarge} 0 ${f(p1[0])} ${f(p1[1])}Z`;
}

export function rotatePts(pts, deg, cx = 50, cy = 50) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

// Repeat a path string rotated around a centre.
export function radial(n, d, cx = 50, cy = 50, offset = 0) {
  let out = "";
  for (let i = 0; i < n; i++) out += `<path d="${d}" transform="rotate(${f(offset + (i * 360) / n)} ${cx} ${cy})"/>`;
  return out;
}

export function mirrorX(d, w = 100) {
  // mirror an absolute-coordinate path (M/L/C/Q/H/V/Z only) across x = w/2
  return d.replace(/([MLCQHVAZ])([^MLCQHVAZ]*)/gi, (m, cmd, args) => {
    const nums = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === "H") return "H" + nums.map((x) => f(w - x)).join(" ");
    if (cmd === "V" || cmd === "Z") return cmd + args;
    if (cmd === "A") {
      const out = [];
      for (let i = 0; i < nums.length; i += 7) out.push(nums[i], nums[i + 1], nums[i + 2], nums[i + 3], nums[i + 4] ? 0 : 1, f(w - nums[i + 5]), nums[i + 6]);
      return "A" + out.join(" ");
    }
    return cmd + nums.map((v, i) => (i % 2 === 0 ? f(w - v) : v)).join(" ");
  });
}
