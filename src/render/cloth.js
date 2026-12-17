// Cloth view: the flat design rasterised to a texture and draped over a simulated cloth
// (render/cloth/sim.js), drawn by one of three renderers the user can compare:
//   "2d"    canvas 2D, triangle by triangle (no GPU needed)
//   "webgl" raw WebGL (falls back to 2D)
//   "three" three.js with shadows, loaded on demand (falls back to WebGL, then 2D)
// Flags fly from a pole on the hoist; shields and gonfalons hang from a crossbar.
import { ClothSim, viewRect } from "./cloth/sim.js";
import { createCanvas2D } from "./cloth/canvas2d.js";
import { createWebGL } from "./cloth/webgl.js";
import { createThree } from "./cloth/three.js";

export const CLOTH_RENDERERS = [
  ["2d", "Cloth 2D"],
  ["webgl", "Cloth WebGL"],
  ["three", "Cloth 3D"],
];

export function svgToImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

function rasterise(img, w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  return c;
}

async function makeRenderer(kind, canvas, tex, opts) {
  if (kind === "three") {
    try { const r = await createThree(canvas, tex); if (r) return r; } catch (e) { console.warn("three.js cloth unavailable", e); }
    kind = "webgl";
  }
  if (kind === "webgl") {
    try { const r = createWebGL(canvas, tex, opts); if (r) return r; } catch (e) { console.warn("WebGL cloth unavailable", e); }
  }
  return createCanvas2D(canvas, tex);
}

/** Size a canvas for the view rect so the cloth's rest width maps to about `clothPx` pixels. */
function sizeCanvas(canvas, sim, view, clothPx) {
  const sc = clothPx / sim.cw;
  canvas.width = Math.round(view.w * sc);
  canvas.height = Math.round(view.h * sc);
}

export class ClothView {
  /** host: an element the view puts its canvas into (a canvas is replaced when the renderer changes). */
  constructor(host) {
    this.host = host;
    this.playing = true;
    this.kind = "webgl";
    this.raf = 0;
    this.token = 0;
  }
  /**
   * @param svg flat design as an SVG string, rendered at width w
   * @param hang "pole" or "bar"
   */
  async show(kind, svg, w, h, hang) {
    const token = ++this.token;
    this.stop();
    const img = await svgToImage(svg);
    if (token !== this.token) return;
    const texScale = Math.min(1, 2048 / Math.max(w, h));
    const tex = rasterise(img, Math.round(w * texScale), Math.round(h * texScale));
    const sim = new ClothSim(w / h, hang, kind === "2d" ? 26 : 40);
    sim.settle(1.5);
    const view = viewRect(sim);
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-label", "Design shown as cloth");
    sizeCanvas(canvas, sim, view, Math.min(kind === "2d" ? 900 : 1400, w));
    const renderer = await makeRenderer(kind, canvas, tex);
    if (token !== this.token) { renderer.dispose(); return; }
    this.renderer?.dispose();
    Object.assign(this, { renderer, sim, view, kind, canvas });
    this.host.replaceChildren(canvas);
    renderer.draw(sim, view);
    this.fallback = renderer.kind !== kind ? renderer.kind : null;
    if (this.playing) this.start();
  }
  start() {
    cancelAnimationFrame(this.raf);
    if (!this.renderer) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = performance.now();
    const tick = (now) => {
      const steps = this.sim.advance((now - last) / 1000);
      last = now;
      if (steps) this.renderer.draw(this.sim, this.view);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { cancelAnimationFrame(this.raf); }
  hide() { this.token++; this.stop(); this.renderer?.dispose(); this.renderer = null; this.host.replaceChildren(); }
  toggle() { this.playing = !this.playing; this.playing ? this.start() : this.stop(); return this.playing; }
}

/**
 * Export: the cloth after a fixed settling time, so the same design always gives the same picture.
 * Draws with WebGL where available, else 2D, then crops to the cloth.
 */
export async function renderClothStill(img, width, hang) {
  const w = img.width, h = img.height;
  const tex = rasterise(img, w, h);
  const sim = new ClothSim(w / h, hang, 48);
  sim.settle(6);
  const view = viewRect(sim);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((view.h / view.w) * width);
  const r = await makeRenderer("webgl", canvas, tex, { preserve: true });
  r.draw(sim, view);
  // copy out to a plain 2D canvas, cropped to the cloth plus a small margin
  const full = document.createElement("canvas");
  full.width = canvas.width; full.height = canvas.height;
  const fctx = full.getContext("2d", { willReadFrequently: true });
  fctx.drawImage(canvas, 0, 0);
  r.dispose();
  const { data } = fctx.getImageData(0, 0, full.width, full.height);
  let x0 = full.width, y0 = full.height, x1 = -1, y1 = -1;
  for (let y = 0; y < full.height; y++) for (let x = 0; x < full.width; x++) {
    if (data[(y * full.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return full;
  const m = Math.round(width * 0.02);
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(full.width - 1, x1 + m); y1 = Math.min(full.height - 1, y1 + m);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext("2d").drawImage(full, -x0, -y0);
  return out;
}

export function hangFor(doc, isShieldShape) {
  return isShieldShape || doc.shape === "gonfalon" ? "bar" : "pole";
}
