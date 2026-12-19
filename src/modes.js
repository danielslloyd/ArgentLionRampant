// The four design modes. Each decides which tinctures, field divisions, ordinaries, shapes and
// charges are offered, whether the rule of tincture is checked, and how the blazon reads.
import { STRICT_CORE, STRICT_RARE, STRICT_FURS, PIGMENTS, FLAG_COLOURS, WHIMSY_COLOURS } from "./tinctures.js";
import { FLAG_SHAPES, SHIELD_SHAPES } from "./geometry/shapes.js";

const HERALDIC_DIVISIONS = ["plain", "per-pale", "per-fess", "per-bend", "per-bend-sinister", "per-chevron", "per-saltire", "quarterly", "per-pall", "tierced-pale", "tierced-fess", "paly", "barry", "bendy", "bendy-sinister", "chevronny", "gyronny", "chequy", "lozengy"];
const HERALDIC_ORDINARIES = ["chief", "base", "pale", "fess", "bend", "bend-sinister", "chevron", "cross", "saltire", "pall", "pile", "bordure", "orle", "canton", "quarter", "gyron", "flaunches", "label", "bars", "pallets", "bendlets", "chevronels"];
const HERALDIC_LINES = ["straight", "wavy", "indented", "dancetty", "embattled", "engrailed", "invected", "nebuly", "raguly", "dovetailed"];

export const MODES = {
  strict: {
    label: "Strict",
    blurb: "Traditional European heraldry: the seven tinctures, furs, ordinaries and charges with a documented history. The rule of tincture is checked.",
    tinctures: [...STRICT_CORE, ...STRICT_FURS, ...STRICT_RARE],
    customColours: false,
    divisions: HERALDIC_DIVISIONS,
    ordinaries: HERALDIC_ORDINARIES,
    lines: HERALDIC_LINES,
    shapes: [...SHIELD_SHAPES, "rect", "swallowtail", "gonfalon"],
    defaultShape: "heater",
    rule: true,
    blazon: "heraldic",
  },
  fantasy: {
    label: "Fantasy",
    blurb: "Medieval-feeling arms from anywhere in the world: regional beasts, weapons and symbols, natural-dye colours beside the tinctures, still drawn in the heraldic manner.",
    tinctures: [...STRICT_CORE, "ermine", "vair", ...STRICT_RARE],
    pigments: PIGMENTS,
    customColours: false,
    divisions: HERALDIC_DIVISIONS,
    ordinaries: HERALDIC_ORDINARIES,
    lines: HERALDIC_LINES,
    shapes: [...SHIELD_SHAPES, ...FLAG_SHAPES],
    defaultShape: "heater",
    rule: "advice",
    blazon: "heraldic",
  },
  whimsy: {
    label: "Whimsy",
    blurb: "Anything goes: modern objects and symbols, any colour, any shape.",
    tinctures: [...STRICT_CORE, "ermine"],
    pigments: [...WHIMSY_COLOURS, ...PIGMENTS.slice(0, 8)],
    customColours: true,
    divisions: [...HERALDIC_DIVISIONS, "bands-h", "bands-v"],
    ordinaries: [...HERALDIC_ORDINARIES, "hoist-triangle", "y-pall", "nordic-cross", "stripe"],
    lines: HERALDIC_LINES,
    shapes: [...SHIELD_SHAPES, ...FLAG_SHAPES],
    defaultShape: "rect",
    rule: false,
    blazon: "plain",
  },
  modern: {
    label: "Modern",
    blurb: "National-flag vocabulary: bands, Nordic crosses, hoist triangles, cantons, stars, suns, crescents and fimbriation.",
    tinctures: [],
    pigments: FLAG_COLOURS,
    customColours: true,
    divisions: ["plain", "per-pale", "per-fess", "per-bend", "per-bend-sinister", "per-saltire", "quarterly", "tierced-pale", "tierced-fess", "barry", "paly", "bands-h", "bands-v"],
    ordinaries: ["nordic-cross", "cross", "saltire", "canton", "hoist-triangle", "y-pall", "stripe", "chevron", "pale", "fess", "bordure", "pile"],
    lines: ["straight", "indented", "dancetty", "wavy"],
    shapes: FLAG_SHAPES,
    defaultShape: "rect",
    rule: false,
    blazon: "vexillological",
  },
};

export const MODE_ORDER = ["strict", "fantasy", "whimsy", "modern"];

// Palette entries for the picker: [{ value, name, group }]
export function paletteFor(mode) {
  const m = MODES[mode] || MODES.strict;
  const out = m.tinctures.map((t) => ({ value: t, group: STRICT_FURS.includes(t) ? "Furs" : STRICT_RARE.includes(t) ? "Stains (rare)" : "Tinctures" }));
  for (const [name, hex] of m.pigments || []) out.push({ value: hex, name, group: mode === "modern" ? "Flag colours" : mode === "whimsy" ? "Colours" : "Pigments & dyes" });
  return out;
}

export function pigmentHex(key) {
  const k = key.toLowerCase();
  const hit = PIGMENTS.find(([n]) => n.toLowerCase().startsWith(k)) || PIGMENTS.find(([n]) => n.toLowerCase().includes(k));
  return hit ? hit[1] : null;
}

export function flagColourHex(name) {
  const hit = FLAG_COLOURS.find(([n]) => n === name);
  return hit ? hit[1] : null;
}

export function chargeAllowed(charge, mode) {
  return (charge.modes || []).includes(mode);
}
