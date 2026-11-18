// Cloth view: the flat design drawn in vertical strips displaced along a travelling wave, with
// light and shadow following the slope and a faint weave. Hoist edge stays fixed.

let weave = null;
function weavePattern(ctx) {
  if (!weave) {
    weave = document.createElement("canvas");
    weave.width = weave.height = 64;
    const w = weave.getContext("2d");
    const img = w.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
      const x = (i / 4) % 64, y = Math.floor(i / 4 / 64);
      const v = ((x % 2) ^ (y % 2)) * 18 + Math.random() * 30;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 24 ? 255 : 0;
      img.data[i + 3] = 14 + Math.random() * 10;
    }
    w.putImageData(img, 0, 0);
  }
  return ctx.createPattern(weave, "repeat");
}

export function svgToImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

/**
 * Draw the image as cloth into ctx at (0,0)–(w, h + 2A). t is the wave phase.
 */
export function drawCloth(ctx, img, w, h, t, opts = {}) {
  const amp = (opts.amp ?? 0.04) * h;
  const waves = opts.waves ?? 1.5;
  const k = (waves * Math.PI * 2) / w;
  const strip = Math.max(1, Math.round(w / 400));
  const sx = img.width / w;
  ctx.save();
  ctx.clearRect(0, 0, w, h + amp * 2 + 2);
  for (let x = 0; x < w; x += strip) {
    const f = 0.15 + 0.85 * (x / w);
    const ph = k * x - t;
    const dy = amp * Math.sin(ph) * f;
    ctx.drawImage(img, x * sx, 0, strip * sx, img.height, x, amp + dy, strip + 0.6, h);
  }
  ctx.globalCompositeOperation = "source-atop";
  for (let x = 0; x < w; x += strip) {
    const f = 0.15 + 0.85 * (x / w);
    const ph = k * x - t;
    const slope = Math.cos(ph) * f;
    ctx.fillStyle = slope > 0 ? `rgba(255,255,255,${(0.2 * slope).toFixed(3)})` : `rgba(0,0,0,${(-0.28 * slope).toFixed(3)})`;
    ctx.fillRect(x, 0, strip + 0.6, h + amp * 2);
  }
  ctx.fillStyle = weavePattern(ctx);
  ctx.fillRect(0, 0, w, h + amp * 2);
  ctx.restore();
}

export class ClothView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.t = 0;
    this.playing = true;
    this.img = null;
    this.raf = 0;
  }
  async setSvg(svg, w, h) {
    const scale = Math.min(2, 1400 / w);
    this.w = Math.round(w * scale); this.h = Math.round(h * scale);
    this.img = await svgToImage(svg);
    this.canvas.width = this.w;
    this.canvas.height = Math.round(this.h * 1.1);
    this.draw();
    if (this.playing) this.start();
  }
  draw() { if (this.img) drawCloth(this.ctx, this.img, this.w, this.h, this.t, { amp: 0.04 }); }
  start() {
    cancelAnimationFrame(this.raf);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { this.draw(); return; }
    const tick = () => { this.t += 0.045; this.draw(); this.raf = requestAnimationFrame(tick); };
    this.raf = requestAnimationFrame(tick);
  }
  stop() { cancelAnimationFrame(this.raf); }
  toggle() { this.playing = !this.playing; this.playing ? this.start() : this.stop(); return this.playing; }
}
