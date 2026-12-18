// Generate a blazon (heraldic description) from a document. Strict and Fantasy read as heraldry;
// Whimsy uses the same grammar with plain colour names; Modern reads like a flag description.
import { DIVISIONS, divisionSlots } from "./geometry/divisions.js";
import { ORDINARIES, FRAME_ORDINARIES } from "./geometry/ordinaries.js";
import { LINES } from "./geometry/lines.js";
import { ARRANGEMENTS, rowPattern } from "./geometry/arrange.js";
import { tinctureName, TINCTURES } from "./tinctures.js";
import { getCharge } from "./charges/index.js";
import { MODES } from "./modes.js";

const NUM = ["", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"];
const ORD_NUM = { 4: "four", 6: "six", 8: "eight", 10: "ten", 12: "twelve", 14: "fourteen", 16: "sixteen", 5: "five", 7: "seven", 9: "nine", 3: "three" };
const ROUNDELS = { or: "bezant", argent: "plate", gules: "torteau", azure: "hurt", vert: "pomme", sable: "pellet", purpure: "golpe", tenne: "orange", sanguine: "guze", murrey: "mulberry" };
const ROUNDEL_PL = { torteau: "torteaux", pomme: "pommes", golpe: "golpes", guze: "guzes" };
const SEMY = { "fleur-de-lis": "semé-de-lis", "fleur-de-lis-o": "semé-de-lis", "cross-crosslet": "crusily", "cross-crosslet-o": "crusily", billet: "billetty", goutte: "goutty", mullet: "semé of mullets", roundel: "semé of roundels", estoile: "semé of estoiles", "heart-o": "semé of hearts", heart: "semé of hearts" };
const GOUTTES = { or: "goutty d'or", argent: "goutty d'eau", gules: "goutty de sang", azure: "goutty de larmes", vert: "goutty d'huile", sable: "goutty de poix" };
const SEMY_ROUNDEL = { or: "bezanty", argent: "platy", gules: "semé of torteaux", azure: "semé of hurts", sable: "pellety" };

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const article = (word) => (/^[aeiou]/i.test(word) && !/^(uni|eu|one)/i.test(word) ? "an" : "a");

function T(t, mode) {
  if (t === "counterchanged") return "counterchanged";
  const n = tinctureName(t);
  return mode === "whimsy" || mode === "modern" ? n : n;
}

function lineWord(line) {
  return line && line !== "straight" ? LINES[line]?.blazon || line : "";
}

export function fieldBlazon(field, mode, semyLayer) {
  const tins = field.tinctures || ["argent"];
  const type = field.type || "plain";
  const lw = lineWord(field.line);
  let s;
  if (type === "plain") s = T(tins[0], mode);
  else {
    const def = DIVISIONS[type];
    const n = divisionSlots(field);
    const names = tins.slice(0, n).map((t) => T(t, mode));
    let head = def.blazon;
    if (["paly", "barry", "bendy", "bendy-sinister", "chevronny", "gyronny"].includes(type)) head += ` of ${ORD_NUM[field.count || def.count] || field.count || def.count}`;
    if (type === "bands-h" || type === "bands-v") {
      const w = field.weights || [1, 1, 1];
      const slots = field.bandSlots?.length ? field.bandSlots : w.map((_, i) => i);
      const equal = w.every((x) => x === w[0]);
      if (w.length === 2) head = type === "bands-h" ? "Per fess" : "Per pale";
      else if (w.length === 3 && new Set(slots).size === 3) head = type === "bands-h" ? "Tierced per fess" : "Tierced per pale";
      else head = (type === "bands-h" ? "Barry" : "Paly") + ` of ${ORD_NUM[w.length] || w.length}`;
      if (!equal) head += ` (${w.join(":")})`;
      names.length = 0;
      for (const k of [...new Set(slots)]) names.push(T(tins[k] ?? tins[0], mode));
    }
    if (lw && def.lines) head += " " + lw;
    s = `${head} ${names.length > 2 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names.join(" and ")}`;
  }
  if (semyLayer) {
    const c = getCharge(semyLayer.charge);
    const t = semyLayer.tincture;
    const id = semyLayer.charge;
    let term;
    if (id === "goutte" && GOUTTES[t]) term = GOUTTES[t];
    else if (id === "roundel" && SEMY_ROUNDEL[t]) term = SEMY_ROUNDEL[t];
    else term = SEMY[id] ? `${SEMY[id]} ${T(t, mode)}` : `semé of ${c?.plural || "charges"} ${T(t, mode)}`;
    if (id === "goutte" && GOUTTES[t]) s += " " + term;
    else if (id === "roundel" && SEMY_ROUNDEL[t]) s += " " + term;
    else s += " " + term;
  }
  return s;
}

function detailPhrase(c, layer, mode) {
  if (!layer.second || !c?.slots?.includes("second")) return "";
  const t = T(layer.second, mode);
  if (c.cat === "beast" || c.cat === "monster") return `armed and langued ${t}`;
  if (c.cat === "bird") return `beaked and membered ${t}`;
  if (c.second?.label) return `${c.second.label.toLowerCase().replace(/&/g, "and")} ${t}`;
  return `charged ${t}`;
}

function attitude(layer, c) {
  const bits = [];
  const r = ((layer.rotation || 0) % 360 + 360) % 360;
  if (r === 180) bits.push(c?.cat === "beast" || c?.cat === "bird" ? "reversed" : "inverted");
  else if (r === 90 || r === 270) bits.push("fesswise");
  else if (r === 45 || r === 315) bits.push(r === 45 ? "bendwise" : "bendwise sinister");
  if (layer.pairing && (layer.count || 1) > 1 && !(layer.placement || "").startsWith("on:") && !["free", "semy"].includes(layer.arrangement)) bits.push(layer.pairing);
  if (layer.flip) bits.push(c && ["beast", "monster", "bird", "fish"].includes(c.cat) ? "contourné" : "reversed");
  return bits.join(" ");
}

const isRing = (o) => o.type === "bordure" || o.type === "orle";

export function chargeBlazon(layer, mode, opts = {}) {
  const c = getCharge(layer.charge);
  if (!c) return "";
  const n = Math.max(1, layer.count || 1);
  let noun = n === 1 ? c.blazon : c.plural;
  let tincture = T(layer.tincture, mode);
  // heraldic roundels take their name from their tincture
  if ((c.id === "roundel" || c.id === "disc") && ROUNDELS[layer.tincture] && mode !== "modern") {
    noun = ROUNDELS[layer.tincture];
    if (n > 1) noun = ROUNDEL_PL[noun] || noun + "s";
    tincture = "";
  }
  const count = opts.asMany ? "as many" : n === 1 ? article(noun) : NUM[n] || String(n);
  const arr = layer.arrangement || "auto";
  let arrWord = "";
  if (!opts.between && arr !== "auto" && arr !== "free" && arr !== "semy" && arr !== "grid" && arr !== "rows" && n > 1) arrWord = ARRANGEMENTS[arr]?.blazon || "";
  if (arr === "auto" && !opts.between && !opts.on && n > 1) {
    const rp = rowPattern(n).join(" and ");
    // three charges two and one is the default and goes unsaid
    if (n !== 3 && n <= 6 && rp !== "1 and 1") arrWord = rp.replace(/\d+/g, (d) => NUM[d] === "a" ? "one" : NUM[d]);
    if (rp === "1 and 1") arrWord = "in pale";
  }
  const parts = [count, noun, attitude(layer, c), arrWord, tincture, detailPhrase(c, layer, mode)].filter(Boolean);
  const ring = opts.on ? opts.ring : ["in-orle", "in-annulo"].includes(arr);
  const formed = !opts.on && arr !== "free" && arr !== "semy";
  const face = n > 1 && (ring ? { in: "their tops to the centre", out: "their tops to the edge" } : formed ? { in: "their tops to the centre", out: "their tops outward" } : {})[layer.facing];
  return parts.join(" ") + (face ? ", " + face : "");
}

function ordinaryBlazon(o, mode) {
  const def = ORDINARIES[o.type] || { blazon: o.type };
  const n = o.count || def.count || 1;
  let noun = def.blazon;
  if (["bars", "pallets", "bendlets", "chevronels"].includes(o.type)) noun = n === 1 ? def.blazon : `${NUM[n]} ${def.plural}`;
  if (o.type === "label") noun = `label of ${NUM[n] === "a" ? "one" : NUM[n]} points`;
  if (o.type === "flaunches") noun = "flaunches";
  if (o.type === "canton" && o.sinister) noun = "canton sinister";
  const lw = lineWord(o.line);
  const art = ["bars", "pallets", "bendlets", "chevronels"].includes(o.type) && n > 1 ? "" : o.type === "flaunches" ? "" : article(noun);
  let s = [art, noun, lw, T(o.tincture, mode)].filter(Boolean).join(" ");
  if (o.fimbriation?.tincture) s += ` fimbriated ${T(o.fimbriation.tincture, mode)}`;
  return s;
}

export function blazon(doc) {
  const mode = doc.mode || "strict";
  if (MODES[mode]?.blazon === "vexillological") return flagDescription(doc);
  const layers = doc.layers.filter((l) => !l.hidden);
  const semy = layers.find((l) => l.kind === "charge" && l.arrangement === "semy" && (!l.placement || l.placement === "field"));
  const ords = layers.filter((l) => l.kind === "ordinary");
  const principal = ords.find((o) => !FRAME_ORDINARIES.has(o.type) && !["canton", "quarter", "label"].includes(o.type));
  const secondary = ords.filter((o) => o !== principal);
  const chargesOn = (o) => layers.filter((l) => l.kind === "charge" && l.placement === "on:" + o.id);
  const fieldCharges = layers.filter((l) => l.kind === "charge" && l !== semy && (!l.placement || l.placement === "field" || !ords.some((o) => l.placement === "on:" + o.id)));

  const out = [fieldBlazon(doc.field || {}, mode, semy)];
  const main = [];
  if (principal) {
    const on = chargesOn(principal);
    const between = fieldCharges.length ? " between " + fieldCharges.map((l) => chargeBlazon(l, mode, { between: true })).join(" and ") : "";
    if (on.length) {
      const sameCount = fieldCharges.length === 1 && on.length === 1 && (fieldCharges[0].count || 1) === (on[0].count || 1) && (on[0].count || 1) > 1;
      main.push(`on ${ordinaryBlazon(principal, mode)}${between} ${on.map((l) => chargeBlazon(l, mode, { on: true, asMany: sameCount, ring: isRing(principal) })).join(" and ")}`);
    } else main.push(ordinaryBlazon(principal, mode) + between);
  } else if (fieldCharges.length) {
    main.push(fieldCharges.map((l) => chargeBlazon(l, mode)).join(", and "));
  }
  for (const o of secondary) {
    const on = chargesOn(o);
    main.push(on.length ? `on ${ordinaryBlazon(o, mode)} ${on.map((l) => chargeBlazon(l, mode, { on: true, ring: isRing(o) })).join(" and ")}` : ordinaryBlazon(o, mode));
  }
  let s = out[0];
  if (main.length) s += ", " + main.join(", ");
  return cap(s.replace(/\s+/g, " ").trim()) + ".";
}

// ---- Modern: a flag description in plain vexillological English ----
function flagDescription(doc) {
  const f = doc.field || {};
  const tins = (f.tinctures || []).map((t) => tinctureName(t).toLowerCase());
  const type = f.type || "plain";
  let s;
  const list = (a) => (a.length > 2 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a.join(" and "));
  switch (type) {
    case "plain": s = `A ${tins[0]} field`; break;
    case "per-fess": s = `A horizontal bicolour of ${list(tins.slice(0, 2))}`; break;
    case "per-pale": s = `A vertical bicolour of ${list(tins.slice(0, 2))}`; break;
    case "tierced-fess": s = `A horizontal triband of ${list(tins.slice(0, 3))}`; break;
    case "tierced-pale": s = `A vertical tricolour of ${list(tins.slice(0, 3))}`; break;
    case "bands-h":
    case "bands-v": {
      const w = f.weights || [1, 1, 1];
      const slots = f.bandSlots?.length ? f.bandSlots : w.map((_, i) => i);
      const names = slots.map((k) => tins[k] || tins[0]);
      s = `${type === "bands-h" ? "Horizontal" : "Vertical"} bands of ${list(names)} in the ratio ${w.join(":")}`;
      break;
    }
    case "barry": s = `${cap(NUM[f.count || 6])} horizontal stripes alternating ${list(tins.slice(0, 2))}`; break;
    case "paly": s = `${cap(NUM[f.count || 6])} vertical stripes alternating ${list(tins.slice(0, 2))}`; break;
    case "per-bend": case "per-bend-sinister": s = `Divided diagonally ${list(tins.slice(0, 2))}`; break;
    case "per-saltire": s = `Divided per saltire, ${tins[0]} above and below and ${tins[1]} at the sides`; break;
    case "quarterly": s = `Quartered ${list(tins.slice(0, 2))}`; break;
    default: s = `A ${tins[0]} field`;
  }
  const lw = f.line && f.line !== "straight" ? ` separated by a ${LINES[f.line]?.label.toLowerCase()} line` : "";
  s += lw;
  const bits = [];
  for (const l of doc.layers.filter((x) => !x.hidden)) {
    if (l.kind === "ordinary") {
      const name = { "nordic-cross": "an off-centre Nordic cross", "hoist-triangle": "a triangle at the hoist", "y-pall": "a horizontal Y from the hoist", stripe: "a diagonal band", canton: "a canton", cross: "a centred cross", saltire: "a saltire", bordure: "a border", chevron: "a chevron", pale: "a central vertical band", fess: "a central horizontal band", pile: "a pile from the top" }[l.type] || "a " + (ORDINARIES[l.type]?.label || l.type).toLowerCase();
      let b = `${name} in ${tinctureName(l.tincture).toLowerCase()}`;
      if (l.fimbriation?.tincture) b += ` edged ${tinctureName(l.fimbriation.tincture).toLowerCase()}`;
      bits.push(b);
    } else {
      const c = getCharge(l.charge);
      if (!c) continue;
      const n = l.count || 1;
      const where = l.placement?.startsWith("on:") ? " on it" : l.arrangement === "in-canton" ? " in the canton" : "";
      bits.push(`${n === 1 ? article(c.blazon) : NUM[n] || n} ${tinctureName(l.tincture).toLowerCase()} ${n === 1 ? c.blazon : c.plural}${where}`);
    }
  }
  if (bits.length) s += ", with " + list(bits);
  return s + ".";
}

export { TINCTURES };
