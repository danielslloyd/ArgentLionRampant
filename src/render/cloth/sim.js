// Cloth simulation shared by every cloth renderer: a grid of particles joined by distance
// constraints (structural, shear and bend), stepped with Verlet integration. Gravity pulls down,
// a gusting wind pushes each triangle along its normal, and one edge is pinned: the hoist for a
// flag flown from a pole, the top for a banner or shield hung from a crossbar.
// Coordinates: x right, y down (screen), z towards the viewer. The cloth at rest spans
// [0, cw] x [0, ch] with max(cw, ch) = 1. Wind is a deterministic function of time, so the same
// number of steps from rest always gives the same pose (used for exports).

const DT = 1 / 60;

export class ClothSim {
  /**
   * @param {number} aspect width / height of the cloth
   * @param {"pole"|"bar"} hang which edge is pinned
   * @param {number} res particles across the longer side
   */
  constructor(aspect, hang = "pole", res = 34) {
    this.hang = hang;
    this.cw = aspect >= 1 ? 1 : aspect;
    this.ch = aspect >= 1 ? 1 / aspect : 1;
    const nx = aspect >= 1 ? res : Math.max(8, Math.round(res * aspect));
    const ny = aspect >= 1 ? Math.max(8, Math.round(res / aspect)) : res;
    this.nx = nx; this.ny = ny;
    const n = nx * ny;
    this.pos = new Float32Array(n * 3);
    this.prev = new Float32Array(n * 3);
    this.force = new Float32Array(n * 3);
    this.normals = new Float32Array(n * 3);
    this.uv = new Float32Array(n * 2);
    this.pinned = new Uint8Array(n);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, u = i / (nx - 1), v = j / (ny - 1);
      this.pos[k * 3] = u * this.cw;
      this.pos[k * 3 + 1] = v * this.ch;
      // a tiny deterministic ripple breaks the symmetry so the cloth folds
      this.pos[k * 3 + 2] = 0.004 * Math.sin(u * 9.1 + v * 4.3);
      this.uv[k * 2] = u; this.uv[k * 2 + 1] = v;
      if (hang === "pole" ? i === 0 : j === 0) this.pinned[k] = 1;
    }
    this.prev.set(this.pos);
    // triangle indices (two per cell)
    const tri = [];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      tri.push(a, c, b, b, c, d);
    }
    this.index = Uint32Array.from(tri);
    // constraints: [a, b, rest, stiffness]
    const cons = [];
    const add = (i0, j0, i1, j1, s) => {
      if (i1 >= nx || j1 >= ny || i1 < 0) return;
      const a = j0 * nx + i0, b = j1 * nx + i1;
      const dx = this.pos[a * 3] - this.pos[b * 3], dy = this.pos[a * 3 + 1] - this.pos[b * 3 + 1];
      cons.push(a, b, Math.hypot(dx, dy), s);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      add(i, j, i + 1, j, 1); add(i, j, i, j + 1, 1);
      add(i, j, i + 1, j + 1, 0.7); add(i + 1, j, i, j + 1, 0.7);
      add(i, j, i + 2, j, 0.25); add(i, j, i, j + 2, 0.25);
    }
    this.cons = Float32Array.from(cons);
    this.t = 0;
    this.computeNormals();
  }

  wind(t) {
    // gusts: a few incommensurate sines, so the motion never visibly repeats
    const g = 1 + 0.45 * Math.sin(t * 0.63) + 0.25 * Math.sin(t * 1.71 + 1.3) + 0.12 * Math.sin(t * 3.9 + 0.4);
    if (this.hang === "pole") return [5.2 * g, -0.4, 1.1 * Math.sin(t * 0.9) * g];
    return [0.6 * Math.sin(t * 0.47) * g, 0, 1.4 * g + 0.7 * Math.sin(t * 1.3)];
  }

  step() {
    const { pos, prev, force, index, nx } = this;
    const n = pos.length / 3;
    const t = this.t;
    const [wx, wy, wz] = this.wind(t);
    const grav = this.hang === "pole" ? 2.2 : 3.2;
    force.fill(0);
    // wind on each triangle along its normal, scaled by the relative wind through it
    for (let f = 0; f < index.length; f += 3) {
      const a = index[f] * 3, b = index[f + 1] * 3, c = index[f + 2] * 3;
      const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
      const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
      const nxv = e1y * e2z - e1z * e2y, nyv = e1z * e2x - e1x * e2z, nzv = e1x * e2y - e1y * e2x;
      const len = Math.hypot(nxv, nyv, nzv) || 1;
      // travelling turbulence across the cloth
      const u = (pos[a] + pos[a + 1] * 0.6) * 6 - t * 4.2;
      const turb = 1 + 0.35 * Math.sin(u) + 0.2 * Math.sin(u * 1.7 + 2);
      const vx = (pos[a] - prev[a]) / DT, vy = (pos[a + 1] - prev[a + 1]) / DT, vz = (pos[a + 2] - prev[a + 2]) / DT;
      const rx = wx * turb - vx, ry = wy * turb - vy, rz = wz * turb - vz;
      // area-weighted normal (len = 2 * area) dotted with relative wind
      const d = (nxv * rx + nyv * ry + nzv * rz) / len;
      const s = d * len * 0.5 * 2.4;
      const fx = (nxv / len) * s, fy = (nyv / len) * s, fz = (nzv / len) * s;
      for (const p of [a, b, c]) { force[p] += fx; force[p + 1] += fy; force[p + 2] += fz; }
    }
    // particle mass: total mass 1 spread evenly
    const invM = n;
    const dt2 = DT * DT;
    const damp = 0.985;
    for (let k = 0; k < n; k++) {
      if (this.pinned[k]) continue;
      const p = k * 3;
      for (let c = 0; c < 3; c++) {
        const x = pos[p + c];
        const acc = force[p + c] * invM / 3 + (c === 1 ? grav : 0);
        pos[p + c] = x + (x - prev[p + c]) * damp + acc * dt2;
        prev[p + c] = x;
      }
    }
    this.solve(14);
    this.t += DT;
  }

  solve(iters) {
    const { pos, cons, pinned } = this;
    for (let it = 0; it < iters; it++) {
      for (let c = 0; c < cons.length; c += 4) {
        const a = cons[c] * 3, b = cons[c + 1] * 3, rest = cons[c + 2], s = cons[c + 3];
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-9;
        const pa = pinned[cons[c]], pb = pinned[cons[c + 1]];
        if (pa && pb) continue;
        // bend constraints only resist compression weakly, so folds can form
        let diff = (d - rest) / d;
        if (s < 0.5 && diff < 0) diff *= 0.4;
        const wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
        const k = diff * s;
        pos[a] += dx * k * wa; pos[a + 1] += dy * k * wa; pos[a + 2] += dz * k * wa;
        pos[b] -= dx * k * wb; pos[b + 1] -= dy * k * wb; pos[b + 2] -= dz * k * wb;
      }
    }
  }

  /** Advance by real elapsed seconds, in fixed steps (capped so a slow frame cannot spiral). */
  advance(seconds) {
    this.acc = (this.acc || 0) + Math.min(seconds, 0.1);
    let steps = 0;
    while (this.acc >= DT && steps < 4) { this.step(); this.acc -= DT; steps++; }
    if (steps) this.computeNormals();
    return steps;
  }

  /** Run from rest to a settled pose; the same seconds always give the same pose. */
  settle(seconds = 6) {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n; i++) this.step();
    this.computeNormals();
  }

  computeNormals() {
    const { pos, normals, nx, ny } = this;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const l = j * nx + Math.max(0, i - 1), r = j * nx + Math.min(nx - 1, i + 1);
      const u = Math.max(0, j - 1) * nx + i, d = Math.min(ny - 1, j + 1) * nx + i;
      const ax = pos[r * 3] - pos[l * 3], ay = pos[r * 3 + 1] - pos[l * 3 + 1], az = pos[r * 3 + 2] - pos[l * 3 + 2];
      const bx = pos[d * 3] - pos[u * 3], by = pos[d * 3 + 1] - pos[u * 3 + 1], bz = pos[d * 3 + 2] - pos[u * 3 + 2];
      // x right, y down: (right) x (down) points towards the viewer (+z)
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      const len = Math.hypot(x, y, z) || 1;
      normals[k * 3] = x / len; normals[k * 3 + 1] = y / len; normals[k * 3 + 2] = z / len;
    }
  }
}

/** Visible window (in cloth units) the renderers frame, with room for droop and billowing. */
export function viewRect(sim) {
  const m = 0.07 * Math.max(sim.cw, sim.ch);
  if (sim.hang === "pole") return { x: -m, y: -m, w: sim.cw + m * 2.2, h: sim.ch + m * 1.5 + 0.12 * sim.cw };
  return { x: -m - 0.06 * sim.cw, y: -m, w: sim.cw + 2 * m + 0.12 * sim.cw, h: sim.ch + m * 2 };
}

/** Camera distance for the shared perspective: screen = centre + (p - centre) * D / (D - z). */
export const CAMERA_D = 3.2;

export const LIGHT = (() => { const l = [-0.45, -0.55, 0.7]; const n = Math.hypot(...l); return l.map((x) => x / n); })();

/** Brightness multiplier for a normal (two-sided: the side facing the viewer is lit). */
export function shadeFor(nx, ny, nz) {
  if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const diff = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  return 0.5 + 0.62 * diff;
}
