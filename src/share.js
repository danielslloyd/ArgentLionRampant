// Share links. A design is written as short, readable URL parameters, for example
//   ?f=per-pale_ar_gu&l=fess_or_l:wavy,mullet_sa_n:3_on:0&v=3d
// Only what differs from a new design is written. Any field this file has no short form for still
// travels, under its own name with a JSON value, so new features never break links.
// Older links (#d=<deflated JSON>) still open: see decodeDoc.
import { createDoc, chargeLayer, ordinaryLayer, normalizeDoc, uid } from "./model.js";
import { ORDINARIES } from "./geometry/ordinaries.js";
import { DIVISIONS, divisionSlots } from "./geometry/divisions.js";

// ---------- short forms ----------
const flip = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));

// Heraldic abbreviations; any other tincture is written in full, a hex colour as its six digits.
const TINCT = { or: "or", argent: "ar", gules: "gu", azure: "az", vert: "vt", sable: "sa", purpure: "pu", tenne: "tn", sanguine: "sn", murrey: "mu", celeste: "ce", carnation: "ca", proper: "ppr", ermine: "erm", ermines: "ers", erminois: "eri", pean: "pea", counterchanged: "cc" };
const TINCT_IN = flip(TINCT);
const MODE = { strict: "s", fantasy: "f", whimsy: "w", modern: "m" };
const MODE_IN = flip(MODE);
export const VIEWS = { flat: "flat", "cloth:2d": "2d", "cloth:webgl": "webgl", "cloth:three": "3d" };
const VIEW_IN = flip(VIEWS);

// Document-level settings: key -> param name.
const TOP = { mode: "m", region: "r", shape: "s", ratio: "p", points: "g", rendition: "c", outline: "o", outlineWeight: "ow", finish: "fi", name: "n" };
const TOP_IN = flip(TOP);
const SKIP = new Set(["format", "version", "seed", "field", "layers"]);

// Layer and field settings written as key:value tokens (bare key = true).
const LKEY = { count: "n", arrangement: "a", size: "z", rotation: "r", flip: "f", hidden: "h", reverse: "rv", line: "l", second: "s", outlineWeight: "w", facing: "x", fimbriation: "fm", positions: "p", weights: "wt", bandSlots: "bs", spread: "sp", turn: "tn", pairing: "pr" };
const LKEY_IN = flip(LKEY);
const BOOLS = new Set(["flip", "hidden", "reverse"]);
const NUMS = new Set(["count", "size", "rotation", "outlineWeight", "points", "spread", "turn"]);
const TINCT_KEYS = new Set(["second"]);

// ---------- helpers ----------
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Escape a piece so it can't contain our separators: , _ : ~ !
const esc = (s) => encodeURIComponent(String(s)).replace(/[_~!']/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const unesc = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const num = (n) => String(Math.round(n * 1000) / 1000);
const tOut = (t) => (typeof t === "string" && /^#[0-9a-f]{6}$/i.test(t) ? t.slice(1).toLowerCase() : TINCT[t] || esc(t));
const tIn = (s) => (/^[0-9a-f]{6}$/i.test(s) ? "#" + s.toLowerCase() : TINCT_IN[s] || unesc(s));

function valOut(key, v) {
  if (TINCT_KEYS.has(key)) return tOut(v);
  if (key === "fimbriation") return tOut(v.tincture) + (v.width !== undefined ? "~" + num(v.width) : "");
  if (key === "positions") return v.map((p) => {
    // x~y~size~rotation~flipped, dropping trailing defaults
    const a = [p.x, p.y, p.s ?? 1, p.r || 0, p.f ? 1 : 0].map(num), dflt = [null, null, "1", "0", "0"];
    while (a.length > 2 && a[a.length - 1] === dflt[a.length - 1]) a.pop();
    return a.join("~");
  }).join("!");
  if (Array.isArray(v) && v.every((x) => typeof x === "number")) return v.map(num).join("~");
  if (NUMS.has(key) && typeof v === "number") return num(v);
  if (typeof v === "string") { try { JSON.parse(v); } catch { return esc(v); } }
  return esc(JSON.stringify(v));
}
function valIn(key, s) {
  if (TINCT_KEYS.has(key)) return tIn(s);
  if (key === "fimbriation") { const [t, w] = s.split("~"); return { tincture: tIn(t), width: w !== undefined ? +w : 0.035 }; }
  if (key === "positions") return s.split("!").map((e) => { const [x, y, sc = 1, r = 0, f = 0] = e.split("~").map(Number); return { x, y, s: sc, r, ...(f ? { f: true } : {}) }; });
  if (key === "weights" || key === "bandSlots") return s.split("~").map(Number);
  if (NUMS.has(key)) return +s;
  const raw = unesc(s);
  try { return JSON.parse(raw); } catch { return raw; }
}

// Extra settings of a layer or the field, as tokens.
function extras(obj, defaults, skip) {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (skip.has(k) || v === undefined || v === null || same(v, defaults[k])) continue;
    if (BOOLS.has(k) && v === true) out.push(LKEY[k]);
    else if (BOOLS.has(k) && v === false && defaults[k] === undefined) continue;
    else out.push((LKEY[k] || esc(k)) + ":" + valOut(k, v));
  }
  return out;
}
function readExtras(tokens, into) {
  for (const t of tokens) {
    const i = t.indexOf(":");
    const k = i < 0 ? t : t.slice(0, i);
    const key = LKEY_IN[k] || unesc(k);
    into[key] = i < 0 ? true : valIn(key, t.slice(i + 1));
  }
}

// ---------- encode ----------
/** The query string (without "?") for a design and, optionally, a view ("flat", "cloth:three"…). */
export function encodeParams(doc, view = "flat") {
  const base = createDoc(doc.mode);
  const q = [];
  for (const [k, v] of Object.entries(doc)) {
    if (SKIP.has(k) || v === undefined || v === null || (k === "mode" ? v === "strict" : same(v, base[k]))) continue;
    if (k === "mode") q.push("m=" + (MODE[v] || esc(v)));
    else if (k === "ratio") q.push("p=" + v.join("x"));
    else if (k === "outline") q.push("o=" + (v ? 1 : 0));
    else if (TOP[k]) q.push(TOP[k] + "=" + (typeof v === "number" ? num(v) : esc(v)));
    else q.push(esc(k) + "=" + esc(JSON.stringify(v)));
  }

  const f = doc.field;
  const slots = Math.max(1, divisionSlots(f));
  const ft = [...(f.type !== "plain" ? [f.type] : []), ...f.tinctures.slice(0, slots).map(tOut), ...extras(f, base.field, new Set(["type", "tinctures"]))];
  if (!same(ft, ["ar"])) q.push("f=" + ft.join("_"));

  const index = new Map(doc.layers.map((l, i) => [l.id, i]));
  const layers = doc.layers.map((l) => {
    const def = l.kind === "charge" ? chargeLayer("", "") : ordinaryLayer("", "");
    const head = [esc(l.kind === "charge" ? l.charge : l.type), tOut(l.tincture)];
    if (l.kind === "charge" && ORDINARIES[l.charge]) head[0] = "c:" + head[0];
    const tail = extras(l, def, new Set(["id", "kind", "type", "charge", "tincture", "placement"]));
    if (l.placement && l.placement !== "field") {
      const on = l.placement.startsWith("on:") && index.get(l.placement.slice(3));
      tail.push(on !== undefined && on !== false ? "on:" + on : "placement:" + valOut("placement", l.placement));
    }
    return [...head, ...tail].join("_");
  });
  if (layers.length) q.push("l=" + layers.join(","));

  if (view && view !== "flat") q.push("v=" + (VIEWS[view] || esc(view)));
  return q.join("&");
}

// ---------- decode ----------
/** Read a query string ("?…" or "…") into { doc, view }, or null when it holds no design. */
export function decodeParams(search) {
  const qs = String(search || "").replace(/^[?#]/, "");
  if (!qs) return null;
  const p = new Map();
  for (const part of qs.split("&")) {
    const i = part.indexOf("=");
    if (i > 0) p.set(part.slice(0, i), part.slice(i + 1));
  }
  const known = ["m", "f", "l", ...Object.values(TOP)];
  if (![...p.keys()].some((k) => known.includes(k))) return { doc: null, view: VIEW_IN[p.get("v")] || null };

  const mode = MODE_IN[p.get("m")] || unesc(p.get("m") || "strict");
  const doc = createDoc(mode);
  for (const [k, raw] of p) {
    if (["m", "f", "l", "v"].includes(k)) continue;
    const key = TOP_IN[k] || unesc(k);
    if (key === "ratio") doc.ratio = raw.split("x").map(Number);
    else if (key === "outline") doc.outline = raw !== "0";
    else if (TOP_IN[k]) doc[key] = NUMS.has(key) || key === "outlineWeight" ? +raw : unesc(raw);
    else { try { doc[key] = JSON.parse(unesc(raw)); } catch { doc[key] = unesc(raw); } }
  }

  if (p.has("f")) {
    const t = p.get("f").split("_");
    const field = { ...doc.field };
    if (DIVISIONS[t[0]] && !TINCT_IN[t[0]]) field.type = t.shift();
    else field.type = "plain";
    const tinct = [];
    while (t.length && !t[0].includes(":") && !LKEY_IN[t[0]]) tinct.push(tIn(t.shift()));
    readExtras(t, field);
    // pad unwritten slots with the defaults, skipping tinctures already used
    const pad = createDoc(mode).field.tinctures.filter((x) => !tinct.includes(x));
    field.tinctures = [...tinct, ...pad].slice(0, Math.max(tinct.length, 3));
    doc.field = field;
  }

  if (p.has("l")) {
    const ids = [];
    const layers = p.get("l").split(",").map((s) => {
      const t = s.split("_");
      let name = unesc(t.shift());
      const forceCharge = name.startsWith("c:");
      if (forceCharge) name = name.slice(2);
      const tincture = tIn(t.shift() || "or");
      const l = !forceCharge && ORDINARIES[name] ? ordinaryLayer(name, tincture) : chargeLayer(name, tincture);
      l.id = uid(l.kind[0]);
      ids.push(l.id);
      readExtras(t, l);
      return l;
    });
    for (const l of layers) {
      if (typeof l.on === "number") { l.placement = ids[l.on] ? "on:" + ids[l.on] : "field"; delete l.on; }
    }
    doc.layers = layers;
  }
  return { doc: normalizeDoc(doc), view: VIEW_IN[p.get("v")] || null };
}

// ---------- legacy #d= links ----------
function fromB64url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function inflate(bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
}
export async function decodeDoc(code) {
  const v = code[0];
  let bytes = fromB64url(code.slice(1));
  if (v === "1") bytes = await inflate(bytes);
  else if (v !== "0") throw new Error("Unknown share-link version");
  return normalizeDoc(JSON.parse(new TextDecoder().decode(bytes)));
}
export function codeFromHash(hash) {
  const m = /^#?(?:.*&)?d=([A-Za-z0-9_-]+)/.exec(hash || "");
  return m ? m[1] : null;
}

export function shareUrl(doc, view, base = location.href) {
  const u = new URL(base);
  u.hash = "";
  const qs = encodeParams(doc, view);
  return u.origin + u.pathname + (qs ? "?" + qs : "");
}
