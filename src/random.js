// Seeded random designs per mode and region. Strict designs always obey the rule of tincture.
import { createDoc, ordinaryLayer, chargeLayer } from "./model.js";
import { MODES, pigmentHex, flagColourHex } from "./modes.js";
import { REGIONS, regionWeight } from "./regions.js";
import { chargesFor } from "./charges/index.js";
import { STRICT_CORE, tinctureClass, WHIMSY_COLOURS, FLAG_COLOURS } from "./tinctures.js";
import { SHIELD_SHAPES, FLAG_SHAPES } from "./geometry/shapes.js";
import { schemePalette, DEFAULT_SCHEME } from "./palettes.js";

// pick from the scheme's colours, avoiding `not`; when the scheme runs out, fall back to a neutral, then to `extra`
function pickFrom(R, pal, not, extra) {
  const free = (list) => list.filter((c) => !not.includes(c));
  const a = free(pal);
  if (a.length) return R.pick(a);
  const n = free(["#ffffff", "#1c1c22"]);
  return n.length ? R.pick(n) : R.pick(free(extra).length ? free(extra) : extra);
}

export function rng(seed) {
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const R = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    weighted(entries) {
      const list = Array.isArray(entries) ? entries : Object.entries(entries);
      const total = list.reduce((s, [, w]) => s + Math.max(0, w), 0);
      let x = next() * total;
      for (const [v, w] of list) { x -= Math.max(0, w); if (x <= 0) return v; }
      return list[list.length - 1][0];
    },
  };
  return R;
}

const METALS = ["or", "argent"];
const COLOURS = ["gules", "azure", "vert", "sable", "purpure"];
const COLOUR_W = { gules: 5, azure: 5, vert: 2, sable: 3, purpure: 0.6 };

function opposite(R, t, regionTins) {
  const cls = tinctureClass(t);
  if (cls === "metal") return R.weighted(COLOURS.map((c) => [c, (COLOUR_W[c] || 1) * (regionTins?.includes(c) ? 2 : 1)]));
  if (cls === "colour") return R.weighted(METALS.map((m) => [m, m === "or" ? 5 : 4]));
  return R.chance(0.5) ? R.weighted(COLOURS.map((c) => [c, COLOUR_W[c]])) : R.pick(METALS);
}

function fieldTincture(R, regionTins) {
  if (R.chance(0.07)) return R.weighted([["ermine", 5], ["vair", 2], ["ermines", 1], ["erminois", 1], ["counter-vair", 0.5], ["potent", 0.4]]);
  if (R.chance(0.4)) return R.weighted(METALS.map((m) => [m, m === "or" ? 5 : 5]));
  return R.weighted(COLOURS.map((c) => [c, (COLOUR_W[c] || 1) * (regionTins?.includes(c) ? 2 : 1)]));
}

function pickCharge(R, pool, region, filter = () => true, boost = {}) {
  const list = pool.filter(filter);
  if (!list.length) return null;
  return R.weighted(list.map((c) => [c, regionWeight(c, region) * (boost[c.cat] || 1)]));
}

const LINE_W = [["straight", 78], ["wavy", 5], ["indented", 4], ["engrailed", 5], ["embattled", 3], ["invected", 1.5], ["dancetty", 2], ["nebuly", 1], ["raguly", 0.6], ["dovetailed", 0.4]];

/** Generate a heraldic design (strict or fantasy). */
function heraldic(R, mode, region, opts) {
  const doc = createDoc(mode);
  const reg = REGIONS[mode]?.list?.[region];
  const regionTins = reg?.tinctures;
  const pool = chargesFor(mode);
  const usePigments = mode === "fantasy" && R.chance(0.45) && reg?.palette;
  const pig = (t) => {
    if (!usePigments) return t;
    // swap a tincture for a regional pigment of the same class
    const cls = tinctureClass(t);
    const cands = reg.palette.map(pigmentHex).filter(Boolean).filter((h) => tinctureClass(h) === cls);
    return cands.length && R.chance(0.7) ? R.pick(cands) : t;
  };
  if (opts.shape) doc.shape = opts.shape;
  else if (mode === "strict") doc.shape = reg?.shapes ? R.pick(reg.shapes) : "heater";
  else doc.shape = R.chance(0.3) ? R.pick(["rect", "swallowtail", "gonfalon", "pennant"]) : R.weighted([["heater", 4], ["french", 1.5], ["iberian", 1.5], ["kite", 1], ["oval", 1]]);
  doc.region = region || "any";

  const comp = R.weighted([
    ["charge", 22], ["ordinary", 18], ["ordinary-between", 14], ["ordinary-on", 7], ["group", 11],
    ["party", 6], ["party-charge", 7], ["pattern", 5], ["pattern-ordinary", 4], ["semy", 3],
  ]);
  const ordinaryPick = () => {
    const fav = reg?.favour || [];
    return R.weighted(["fess", "pale", "bend", "bend-sinister", "chevron", "cross", "saltire", "pall", "pile", "bars", "chevronels", "bendlets", "pallets", "flaunches"].map((o) => [o, ({ fess: 6, bend: 6, chevron: 7, cross: 5, saltire: 4, pale: 3, "bend-sinister": 1, pall: 1, pile: 1, bars: 2, chevronels: 1.2, bendlets: 0.8, pallets: 0.6, flaunches: 0.4 }[o] || 1) * (fav.includes(o) ? 2.5 : 1)]));
  };
  const boostSingle = { beast: 4, bird: 3, monster: 2.5, building: 1.5 };
  const boostGroup = { celestial: 3, geometric: 3, plant: 2.5, cross: 2.5, object: 1.5, bird: 1, beast: 0.6 };
  const isBig = (c) => ["beast", "bird", "monster", "fish", "building"].includes(c.cat);
  let fieldT = pig(fieldTincture(R, regionTins));
  doc.field = { type: "plain", tinctures: [fieldT, "argent", "azure"], line: "straight", count: 6 };

  const addCharge = (t, count, opts2 = {}) => {
    const c = pickCharge(R, pool, region, opts2.filter || ((c) => (count > 1 ? !c.cat.match(/beast|monster/) || R.chance(0.25) : true)), count > 1 ? boostGroup : boostSingle);
    if (!c) return null;
    const layer = chargeLayer(c.id, t, { count, ...opts2.extra });
    if (c.slots?.includes("second") && (c.cat === "beast" || c.cat === "monster" || c.cat === "bird")) {
      const groundCls = tinctureClass(opts2.ground || fieldT);
      layer.second = groundCls === "colour" ? (t === "gules" ? "azure" : "gules") : t === "azure" ? "gules" : "azure";
      if (tinctureClass(t) === "colour" && ["gules", "azure"].includes(t)) layer.second = t === "gules" ? "azure" : "gules";
    }
    doc.layers.push(layer);
    return layer;
  };

  switch (comp) {
    case "charge": addCharge(pig(opposite(R, fieldT, regionTins)), 1, { filter: isBig }); break;
    case "group": addCharge(pig(opposite(R, fieldT, regionTins)), R.weighted([[3, 8], [2, 2], [6, 1.5], [4, 1], [5, 0.6], [8, 0.4]])); break;
    case "ordinary":
    case "ordinary-between":
    case "ordinary-on": {
      const ot = pig(opposite(R, fieldT, regionTins));
      const o = ordinaryLayer(ordinaryPick(), ot, { line: R.weighted(LINE_W) });
      if (["bars", "chevronels", "bendlets", "pallets"].includes(o.type)) o.count = R.pick([2, 2, 3]);
      doc.layers.push(o);
      if (comp === "ordinary-between") {
        const share = { cross: 4, saltire: 4, fess: 3, chevron: 3, bend: 2, pale: 2, bars: 3, pile: 2, pallets: 2, "bend-sinister": 2, chevronels: 3, bendlets: 2, pall: 3, flaunches: 2 }[o.type] || 3;
        const n = R.chance(0.2) && ["fess", "bend", "cross", "saltire"].includes(o.type) ? share * 2 : share;
        addCharge(pig(R.chance(0.6) ? ot : opposite(R, fieldT, regionTins)), n);
      }
      if (comp === "ordinary-on" && ["fess", "pale", "bend", "chevron", "cross", "saltire", "bend-sinister"].includes(o.type)) {
        const n = ["cross", "saltire"].includes(o.type) ? 5 : 3;
        const c = pickCharge(R, pool, region, (c) => !isBig(c), boostGroup);
        if (c) doc.layers.push(chargeLayer(c.id, pig(opposite(R, ot, regionTins)), { count: n, placement: "on:" + o.id }));
      }
      break;
    }
    case "party":
    case "party-charge": {
      const type = R.weighted([["per-pale", 5], ["per-fess", 4], ["per-bend", 3], ["quarterly", 5], ["per-chevron", 2], ["per-saltire", 1.5], ["per-bend-sinister", 1], ["gyronny", 1], ["tierced-pale", 0.5]]);
      const a = fieldT, b = pig(opposite(R, a, regionTins));
      doc.field = { type, tinctures: [a, b, pig(opposite(R, b, regionTins))], line: R.weighted(LINE_W), count: 8 };
      if (comp === "party-charge") {
        if (R.chance(0.45)) addCharge("counterchanged", 1, { filter: isBig });
        else addCharge(pig(R.chance(0.5) ? "argent" : "or"), R.chance(0.6) ? 1 : 3, { filter: (c) => R.chance(0.5) ? isBig(c) : !isBig(c) });
        // a single charge in the middle of a party field is exempt; groups must each contrast, so recolour
        const l = doc.layers[doc.layers.length - 1];
        if (l && l.tincture !== "counterchanged" && l.count > 1) {
          // pick a fur or a tincture contrasting both halves when possible
          const ca = tinctureClass(a), cb = tinctureClass(b);
          if (ca !== cb) l.tincture = "counterchanged";
        }
      }
      break;
    }
    case "pattern":
    case "pattern-ordinary": {
      const type = R.weighted([["barry", 4], ["paly", 3], ["bendy", 3], ["chequy", 3], ["lozengy", 2], ["chevronny", 0.6]]);
      const a = R.chance(0.5) ? R.pick(METALS) : R.weighted(COLOURS.map((c) => [c, COLOUR_W[c]]));
      const b = opposite(R, a, regionTins);
      doc.field = { type, tinctures: [pig(a), pig(b), "argent"], line: "straight", count: type === "chequy" ? R.pick([5, 6, 7]) : type === "lozengy" ? 5 : R.pick([6, 6, 8, 10]) };
      if (comp === "pattern-ordinary") {
        const ot = R.chance(0.5) ? "ermine" : R.pick([...COLOURS.slice(0, 3), "sable"]);
        doc.layers.push(ordinaryLayer(R.pick(["chief", "bend", "fess", "canton"]), ot));
      }
      break;
    }
    case "semy": {
      const t = pig(opposite(R, fieldT, regionTins));
      const c = pickCharge(R, pool, region, (c) => ["plant", "cross", "geometric", "celestial"].includes(c.cat), boostGroup);
      if (c) doc.layers.push(chargeLayer(c.id, t, { arrangement: "semy", size: 0.9 }));
      if (R.chance(0.7)) addCharge(pig(t), 1, { filter: isBig });
      break;
    }
  }

  // additions: chief, bordure, canton, gyron, label
  const plain = doc.field.type === "plain";
  if (plain && R.chance(0.16) && !doc.layers.some((l) => l.type === "chief")) {
    const ct = pig(opposite(R, fieldT, regionTins));
    const chief = ordinaryLayer("chief", ct, { line: R.weighted(LINE_W) });
    doc.layers.push(chief);
    if (R.chance(0.45)) {
      const c = pickCharge(R, pool, region, (c) => !isBig(c) || c.cat === "bird", boostGroup);
      if (c) doc.layers.push(chargeLayer(c.id, pig(opposite(R, ct, regionTins)), { count: R.pick([1, 3, 3, 2]), placement: "on:" + chief.id }));
    }
  } else if (plain && R.chance(0.1)) {
    doc.layers.push(ordinaryLayer("bordure", R.chance(0.3) ? "ermine" : pig(opposite(R, fieldT, regionTins)), { line: R.weighted([["straight", 6], ["engrailed", 4], ["indented", 1], ["embattled", 0.5]]) }));
  } else if (plain && R.chance(0.04)) {
    doc.layers.push(ordinaryLayer("canton", R.chance(0.4) ? "ermine" : pig(opposite(R, fieldT, regionTins))));
  } else if (plain && mode === "strict" && R.chance(0.02)) {
    doc.layers.push(ordinaryLayer("gyron", pig(opposite(R, fieldT, regionTins))));
  }
  if (mode === "strict" && R.chance(0.04)) doc.layers.push(ordinaryLayer("label", pig(opposite(R, fieldT, regionTins)), { count: 3 }));
  doc.rendition = R.chance(0.25) ? "medieval" : "vivid";
  return doc;
}

function whimsy(R, region, opts) {
  const doc = createDoc("whimsy");
  const all = WHIMSY_COLOURS.map(([, h]) => h);
  const cols = schemePalette(R, opts.colours || DEFAULT_SCHEME.whimsy, "whimsy");
  const pickCol = (not = []) => pickFrom(R, cols, not, all);
  doc.shape = opts.shape || (R.chance(0.6) ? R.pick(FLAG_SHAPES) : R.pick(SHIELD_SHAPES));
  doc.region = region || "any";
  const a = pickCol(), b = pickCol([a]), c = pickCol([a, b]);
  doc.field = { type: R.weighted([["plain", 4], ["per-bend", 2], ["bands-h", 2], ["chequy", 1], ["gyronny", 1.5], ["per-saltire", 1], ["barry", 1], ["quarterly", 1]]), tinctures: [a, b, c], line: R.weighted([["straight", 5], ["wavy", 2], ["nebuly", 1], ["dancetty", 1], ["embattled", 1]]), count: 8, weights: [1, 1, 1] };
  const pool = chargesFor("whimsy");
  const modern = pool.filter((x) => x.cat === "modern");
  const main = R.chance(0.75) && modern.length ? R.weighted(modern.map((x) => [x, regionWeight(x, region)])) : R.pick(pool);
  const arr = R.weighted([["auto", 5], ["in-orle", 1], ["semy", 1], ["in-annulo", 1], ["grid", 1]]);
  const count = arr === "auto" ? R.weighted([[1, 6], [3, 2], [2, 1]]) : arr === "semy" ? 1 : R.pick([5, 6, 8]);
  if (R.chance(0.35)) doc.layers.push(ordinaryLayer(R.pick(["bend", "chevron", "cross", "saltire", "bordure", "chief", "pale"]), pickCol([a, b]), { line: doc.field.line }));
  doc.layers.push(chargeLayer(main.id, pickCol([a]), { count, arrangement: arr, second: pickCol() }));
  doc.outline = R.chance(0.6);
  doc.finish = "flat";
  return doc;
}

function modern(R, region, opts) {
  const doc = createDoc("modern");
  doc.shape = opts.shape || "rect";
  doc.ratio = R.pick([[3, 2], [3, 2], [2, 1], [5, 3], [4, 3]]);
  doc.region = region || "any";
  doc.finish = "flat";
  doc.outline = false;
  const reg = REGIONS.modern.list[region];
  const pal = schemePalette(R, opts.colours || DEFAULT_SCHEME.modern, "modern", reg?.palette);
  const all = FLAG_COLOURS.map(([, h]) => h);
  const pick = (not = []) => pickFrom(R, pal, not, all);
  const white = "#ffffff";
  const layout = R.pick(reg?.layouts || ["triband-h", "tricolour-v", "nordic", "bicolour", "hoist-triangle", "disc", "canton-stars", "diagonal"]);
  const emblems = chargesFor("modern");
  const emblem = (filter = () => true) => {
    const list = emblems.filter(filter);
    return list.length ? R.weighted(list.map((c) => [c, regionWeight(c, region)])) : null;
  };
  const small = (c) => !["union", "southern-cross", "taegeuk"].includes(c.id);
  const a = pick(), b = pick([a]), c = pick([a, b]);
  switch (layout) {
    case "triband-h":
    case "tricolour-v": {
      const middleWhite = R.chance(0.4);
      doc.field = { type: layout === "triband-h" ? "tierced-fess" : "tierced-pale", tinctures: [a, middleWhite ? white : b, c] };
      if (R.chance(0.35) && layout === "triband-h") doc.field = { type: "bands-h", tinctures: [a, middleWhite ? white : b, c], weights: R.pick([[2, 1, 1], [1, 2, 1], [1, 1, 1]]) };
      if (R.chance(0.45)) { const e = emblem(small); if (e) doc.layers.push(chargeLayer(e.id, middleWhite ? pick([white]) : white, { size: 0.55 })); }
      break;
    }
    case "bicolour":
      doc.field = { type: R.pick(["per-fess", "per-pale"]), tinctures: [a, R.chance(0.5) && a !== white ? white : b] };
      if (R.chance(0.4)) { const e = emblem(small); if (e) doc.layers.push(chargeLayer(e.id, pick([a]), { arrangement: "in-canton", size: 0.8 })); }
      break;
    case "nordic": {
      doc.field = { type: "plain", tinctures: [a] };
      const fim = R.chance(0.4);
      doc.layers.push(ordinaryLayer("nordic-cross", fim ? pick([a]) : R.pick([white, pick([a])]), fim ? { fimbriation: { tincture: white, width: 0.035 } } : {}));
      doc.ratio = R.pick([[37, 28], [16, 10], [18, 11]]).map((v) => v);
      if (doc.ratio[0] / doc.ratio[1] > 2.2) doc.ratio = [8, 5];
      break;
    }
    case "hoist-triangle":
    case "pan-arab": {
      doc.field = layout === "pan-arab" ? { type: "tierced-fess", tinctures: [flagColourHex("Black"), white, flagColourHex("Pan-Arab green")] } : { type: R.pick(["tierced-fess", "per-fess", "plain"]), tinctures: [a, b, c] };
      const t = layout === "pan-arab" ? flagColourHex("Red") : pick(doc.field.tinctures);
      const tri = ordinaryLayer("hoist-triangle", t, { size: R.pick([0.55, 0.7, 0.9]) });
      doc.layers.push(tri);
      if (R.chance(0.55)) { const e = emblem((x) => ["star-flag", "star-seven", "sun-eight", "crescent-star"].includes(x.id)); if (e) doc.layers.push(chargeLayer(e.id, white, { placement: "on:" + tri.id })); }
      break;
    }
    case "disc":
      doc.field = { type: "plain", tinctures: [R.chance(0.5) ? white : a] };
      doc.layers.push(chargeLayer(R.chance(0.7) ? "disc" : "chakra-24", pick([doc.field.tinctures[0]]), { size: 0.85 }));
      break;
    case "canton-stars":
    case "stripes-canton": {
      doc.field = layout === "stripes-canton" ? { type: "barry", tinctures: [a, white], count: R.pick([7, 9, 11, 13]) } : { type: "plain", tinctures: [a] };
      const cant = ordinaryLayer("canton", pick([a]), { size: layout === "stripes-canton" ? 1.05 : 1 });
      doc.layers.push(cant);
      const e = emblem((x) => ["star-flag", "star-seven", "sun-eight", "star-fourteen"].includes(x.id)) || { id: "star-flag" };
      doc.layers.push(chargeLayer(e.id, white, { placement: "on:" + cant.id, count: R.pick([1, 1, 3, 5]) }));
      break;
    }
    case "diagonal": {
      doc.field = { type: R.pick(["per-bend", "per-bend-sinister", "plain"]), tinctures: [a, b] };
      const band = pick([a, b]);
      const edge = [white, flagColourHex("Gold")].filter((x) => x !== band);
      doc.layers.push(ordinaryLayer("stripe", band, { fimbriation: R.chance(0.6) ? { tincture: R.pick(edge), width: 0.03 } : null, sinister: R.chance(0.3) }));
      break;
    }
    case "y-pall":
      doc.field = { type: "per-fess", tinctures: [a, b] };
      doc.layers.push(ordinaryLayer("y-pall", pick([a, b]), { fimbriation: { tincture: white, width: 0.03 } }));
      doc.layers.push(ordinaryLayer("hoist-triangle", pick([a, b]), { size: 0.5 }));
      break;
    case "saltire":
      doc.field = { type: "per-saltire", tinctures: [a, b] };
      doc.layers.push(ordinaryLayer("saltire", pick([a, b]), { size: 0.8 }));
      break;
    case "crescent":
      if (R.chance(0.5)) {
        doc.field = { type: "plain", tinctures: [a] };
        doc.layers.push(chargeLayer("crescent-star", white, { size: 0.6 }));
      } else {
        // white hoist panel, emblem centred on the coloured part
        doc.field = { type: "bands-v", tinctures: [white, a], weights: [1, 3], bandSlots: [0, 1] };
        doc.layers.push(chargeLayer("crescent-star", white, { arrangement: "free", positions: [{ x: 0.625, y: 0.5, s: 0.5 }] }));
      }
      break;
    case "sun-field":
      doc.field = { type: "plain", tinctures: [a] };
      doc.layers.push(chargeLayer(R.pick(["sun-rays-32", "sun-eight", "sun-may"]), flagColourHex("Gold"), { size: 0.6 }));
      break;
    case "ensign":
      doc.field = { type: "plain", tinctures: [flagColourHex(R.pick(["Navy", "Red"]))] };
      doc.ratio = [2, 1];
      doc.layers.push(chargeLayer("union", "#012169", { arrangement: "in-canton", size: 1.25 }));
      doc.layers.push(chargeLayer(R.pick(["southern-cross", "star-seven", "star-flag"]), white, { arrangement: "free", count: 1, positions: [{ x: 0.72, y: 0.5, s: 0.55 }] }));
      break;
    case "canton-panel":
      doc.field = { type: "bands-v", tinctures: [white, flagColourHex("Emerald")], weights: [1, 3], bandSlots: [0, 1] };
      doc.layers.push(chargeLayer("crescent-star", white, { arrangement: "free", positions: [{ x: 0.62, y: 0.5, s: 0.5 }] }));
      break;
    default:
      doc.field = { type: "tierced-fess", tinctures: [a, b, c] };
  }
  doc.field = { line: "straight", count: 6, ...doc.field };
  return doc;
}

export function randomDoc(mode = "strict", region = "any", seed = Date.now(), opts = {}) {
  const R = rng(seed);
  let reg = region;
  if (!reg || reg === "any") reg = R.chance(0.7) ? R.pick(Object.keys(REGIONS[mode]?.list || {})) : "any";
  let doc;
  if (mode === "whimsy") doc = whimsy(R, reg, opts);
  else if (mode === "modern") doc = modern(R, reg, opts);
  else doc = heraldic(R, mode, reg, opts);
  doc.region = region || "any";
  doc.seed = seed;
  return doc;
}

export { STRICT_CORE, MODES };
