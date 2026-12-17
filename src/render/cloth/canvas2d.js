// Option A: draw the simulated cloth with the 2D canvas API. Each triangle of the mesh is clipped
// and drawn with an affine transform of the flat design, then darkened or lightened by how it
// faces the light. No GPU needed; slower than WebGL and can show hairline seams.
import { CAMERA_D, shadeFor } from "./sim.js";

export function createCanvas2D(canvas, tex) {
  const ctx = canvas.getContext("2d");
  let order = null, depth = null;
  return {
    kind: "2d",
    draw(sim, view) {
      const { pos, uv, normals, index } = sim;
      const W = canvas.width, H = canvas.height;
      const sc = W / view.w;
      const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
      const n = pos.length / 3;
      const sx = new Float32Array(n), sy = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const z = pos[k * 3 + 2], f = CAMERA_D / (CAMERA_D - z);
        sx[k] = (cx + (pos[k * 3] - cx) * f - view.x) * sc;
        sy[k] = (cy + (pos[k * 3 + 1] - cy) * f - view.y) * sc;
      }
      const nt = index.length / 3;
      if (!order || order.length !== nt) { order = new Uint32Array(nt); depth = new Float32Array(nt); }
      for (let t = 0; t < nt; t++) {
        order[t] = t;
        depth[t] = pos[index[t * 3] * 3 + 2] + pos[index[t * 3 + 1] * 3 + 2] + pos[index[t * 3 + 2] * 3 + 2];
      }
      order.sort((a, b) => depth[a] - depth[b]); // back to front
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const tw = tex.width, th = tex.height;
      for (let o = 0; o < nt; o++) {
        const t = order[o];
        const a = index[t * 3], b = index[t * 3 + 1], c = index[t * 3 + 2];
        let x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
        const u0 = uv[a * 2] * tw, v0 = uv[a * 2 + 1] * th, u1 = uv[b * 2] * tw, v1 = uv[b * 2 + 1] * th, u2 = uv[c * 2] * tw, v2 = uv[c * 2 + 1] * th;
        // affine map from texture space to screen space
        const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
        if (Math.abs(den) < 1e-9) continue;
        const ma = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / den;
        const mb = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / den;
        const mc = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / den;
        const md = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / den;
        const me = x0 - ma * u0 - mc * v0, mf = y0 - mb * u0 - md * v0;
        // grow the clip triangle a little so neighbours overlap and seams close
        const gx = (x0 + x1 + x2) / 3, gy = (y0 + y1 + y2) / 3;
        const grow = (x, y) => { const dx = x - gx, dy = y - gy, l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * 0.7, y + (dy / l) * 0.7]; };
        [x0, y0] = grow(x0, y0); [x1, y1] = grow(x1, y1); [x2, y2] = grow(x2, y2);
        ctx.save();
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath();
        ctx.clip();
        ctx.setTransform(ma, mb, mc, md, me, mf);
        ctx.drawImage(tex, 0, 0);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const fx = normals[a * 3] + normals[b * 3] + normals[c * 3];
        const fy = normals[a * 3 + 1] + normals[b * 3 + 1] + normals[c * 3 + 1];
        const fz = normals[a * 3 + 2] + normals[b * 3 + 2] + normals[c * 3 + 2];
        const fl = Math.hypot(fx, fy, fz) || 1;
        const s = shadeFor(fx / fl, fy / fl, fz / fl);
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = s < 1 ? `rgba(0,0,0,${(1 - s).toFixed(3)})` : `rgba(255,255,255,${((s - 1) * 0.8).toFixed(3)})`;
        ctx.fillRect(Math.min(x0, x1, x2), Math.min(y0, y1, y2), Math.max(x0, x1, x2) - Math.min(x0, x1, x2) + 1, Math.max(y0, y1, y2) - Math.min(y0, y1, y2) + 1);
        ctx.restore();
      }
    },
    dispose() {},
  };
}
