// Turn an arbitrary heraldic SVG into a recolourable charge template.
// Colours are mapped to placeholders the renderer substitutes:
//   __MAIN__   the charge's tincture (the dominant non-ink colour)
//   __SHADE__  darker neutrals used for shading (rendered as main mixed with ink)
//   __SECOND__ the detail tincture (armed and langued, crowned, etc.) when the charge has one
//   __INK__    outlines and black detail lines
// opts.roles (hex -> placeholder, "none" or "keep") replaces the colour guessing for sources that
// say what each colour is, such as Heraldicon. Colours it does not list are kept as they are.
// IDs are prefixed with __P__ so several copies can live in one document.
import { optimize } from "svgo";

const NAMED = { black: "#000000", white: "#ffffff", red: "#ff0000", blue: "#0000ff", green: "#008000", yellow: "#ffff00", gray: "#808080", grey: "#808080", none: "none" };

function hex(c) {
  if (!c) return null;
  c = c.trim().toLowerCase();
  if (NAMED[c]) return NAMED[c];
  if (/^#[0-9a-f]{3}$/.test(c)) return "#" + c.slice(1).split("").map((x) => x + x).join("");
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  const m = c.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (m) return "#" + [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, "0")).join("");
  return null;
}

function rgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); }
function lum(h) {
  const c = rgb(h).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function sat(h) { const [r, g, b] = rgb(h); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }

export function processSvg(raw, opts = {}) {
  // 1. normalise with SVGO
  // (convertPathData crashes on a few files, such as Commons' Kiwi proper.svg: retry without it)
  const run = (pathData) => optimize(raw, {
    multipass: true,
    floatPrecision: 2,
    plugins: [
      { name: "preset-default", params: { overrides: { removeViewBox: false, cleanupIds: false, inlineStyles: { onlyMatchedOnce: false }, ...(opts.roles ? { convertColors: { shortname: false } } : {}), ...(pathData ? {} : { convertPathData: false }) } } },
      "convertStyleToAttrs",
      "removeDimensions",
      "removeScriptElement",
      "removeOffCanvasPaths",
      { name: "removeAttrs", params: { attrs: ["data-name", "class", "style:display"] } },
    ],
  });
  let res;
  try { res = run(true); } catch { res = run(false); }
  let svg = res.data;
  // drop event handlers and external references outright
  svg = svg.replace(/\son[a-z]+="[^"]*"/gi, "").replace(/<(foreignObject|script|image)\b[\s\S]*?(<\/\1>|\/>)/gi, "");
  svg = svg.replace(/xlink:href="(?!#)[^"]*"|href="(?!#)[^"]*"/g, "");

  const vbm = svg.match(/viewBox="([^"]+)"/);
  const vbNums = vbm ? vbm[1].trim().split(/[\s,]+/).map(Number) : [0, 0, 100, 100];
  const vb = [vbNums[2], vbNums[3]];

  // 2. measure colour usage, weighting by path length as a stand-in for area
  const usage = new Map();
  const add = (c, w) => { const h = hex(c); if (!h || h === "none") return; usage.set(h, (usage.get(h) || 0) + w); };
  for (const m of svg.matchAll(/<(path|rect|circle|ellipse|polygon|polyline|g|use)\b([^>]*)>/g)) {
    const attrs = m[2];
    const d = attrs.match(/\sd="([^"]*)"/);
    const w = d ? Math.max(10, d[1].length) : 40;
    const fill = attrs.match(/\sfill="([^"]+)"/);
    const stroke = attrs.match(/\sstroke="([^"]+)"/);
    if (fill) add(fill[1], w);
    if (stroke) add(stroke[1], w * 0.25);
  }
  const ranked = [...usage.entries()].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((a, [, w]) => a + w, 0) || 1;
  const isInk = (h) => lum(h) < 0.03;
  const main = ranked.find(([h]) => !isInk(h))?.[0] || null;
  const mainNeutral = main ? sat(main) < 0.12 : true;
  const map = new Map();
  let hasSecond = false;
  if (opts.roles) {
    for (const [c, role] of Object.entries(opts.roles)) { const h = hex(c); if (h) map.set(h, role); }
    for (const [h] of ranked) if (!map.has(h)) map.set(h, "keep");
    hasSecond = [...usage.keys()].some((h) => map.get(h) === "__SECOND__");
  }
  for (const [h, w] of opts.roles ? [] : ranked) {
    if (isInk(h)) map.set(h, "__INK__");
    else if (h === main) map.set(h, "__MAIN__");
    else if (sat(h) < 0.12 && mainNeutral && lum(h) < lum(main)) map.set(h, "__SHADE__");
    else if (sat(h) < 0.12 && mainNeutral) map.set(h, "__MAIN__");
    else if (opts.second !== false && w / total > 0.004) { map.set(h, "__SECOND__"); hasSecond = true; }
    else map.set(h, "__MAIN__");
  }
  // 3. replace colours
  svg = svg.replace(/\s(fill|stroke|stop-color)="([^"]+)"/g, (all, attr, val) => {
    const h = hex(val);
    if (!h || h === "none") return all;
    const to = map.get(h) || (opts.roles ? "keep" : "__MAIN__");
    return to === "keep" ? ` ${attr}="${h}"` : ` ${attr}="${to}"`;
  });
  // gradients become flat main colour
  svg = svg.replace(/\s(fill|stroke)="url\(#[^)]*\)"/g, ' $1="__MAIN__"');
  // 4. root defaults: SVG's implicit fill is black
  svg = svg.replace(/<svg\b([^>]*)>/, (all, attrs) => {
    let a = attrs.replace(/\s(width|height|fill|xmlns:[a-z]+)="[^"]*"/g, "");
    // an element with no fill is black: with roles, black takes whatever role the source gave it
    const black = opts.roles ? map.get("#000000") : null;
    return `<svg${a} fill="${black && black !== "keep" ? black : "__INK__"}">`;
  });
  // 5. prefix ids
  svg = svg.replace(/\sid="([^"]+)"/g, ' id="__P__$1"').replace(/url\(#([^)]+)\)/g, "url(#__P__$1)").replace(/href="#([^"]+)"/g, 'href="#__P__$1"');
  return { svg, vb, hasSecond, colors: Object.fromEntries(map) };
}
