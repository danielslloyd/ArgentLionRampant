// Tinctures: heraldic metals, colours, stains and furs, plus the wider palettes the non-strict
// modes open up. A tincture value in a document is either a key from TINCTURES or a "#rrggbb" hex.

export const RENDITIONS = {
  vivid: {
    or: "#f2c425", argent: "#f6f5f0", gules: "#c8102e", azure: "#1f4fa3", vert: "#14803c", sable: "#151515",
    purpure: "#7b3f8c", tenne: "#c4671b", sanguine: "#8a1c1c", murrey: "#8c2d55", celeste: "#71a9dc", carnation: "#efc4a4",
  },
  medieval: {
    or: "#d6a52e", argent: "#ebe5d5", gules: "#a62b22", azure: "#2e528b", vert: "#2f6a3c", sable: "#211d1a",
    purpure: "#6b3b6f", tenne: "#b0612a", sanguine: "#7c2621", murrey: "#7a3150", celeste: "#7ea6c9", carnation: "#e2b896",
  },
};

export const TINCTURES = {
  or: { name: "Or", kind: "metal", plain: "gold" },
  argent: { name: "Argent", kind: "metal", plain: "silver" },
  gules: { name: "Gules", kind: "colour", plain: "red" },
  azure: { name: "Azure", kind: "colour", plain: "blue" },
  vert: { name: "Vert", kind: "colour", plain: "green" },
  sable: { name: "Sable", kind: "colour", plain: "black" },
  purpure: { name: "Purpure", kind: "colour", plain: "purple" },
  tenne: { name: "Tenné", kind: "stain", plain: "orange-brown" },
  sanguine: { name: "Sanguine", kind: "stain", plain: "blood red" },
  murrey: { name: "Murrey", kind: "stain", plain: "mulberry" },
  celeste: { name: "Bleu celeste", kind: "colour", plain: "sky blue", modern: true },
  carnation: { name: "Carnation", kind: "proper", plain: "flesh" },
  proper: { name: "Proper", kind: "proper", plain: "natural colours" },
  // furs: base tincture + spot tincture
  ermine: { name: "Ermine", kind: "fur", fur: "ermine", colors: ["argent", "sable"] },
  ermines: { name: "Ermines", kind: "fur", fur: "ermine", colors: ["sable", "argent"] },
  erminois: { name: "Erminois", kind: "fur", fur: "ermine", colors: ["or", "sable"] },
  pean: { name: "Pean", kind: "fur", fur: "ermine", colors: ["sable", "or"] },
  vair: { name: "Vair", kind: "fur", fur: "vair", colors: ["argent", "azure"] },
  "counter-vair": { name: "Counter-vair", kind: "fur", fur: "counter-vair", colors: ["argent", "azure"] },
  "vair-en-pointe": { name: "Vair en pointe", kind: "fur", fur: "vair-en-pointe", colors: ["argent", "azure"] },
  potent: { name: "Potent", kind: "fur", fur: "potent", colors: ["argent", "azure"] },
};

export const STRICT_CORE = ["or", "argent", "gules", "azure", "vert", "sable", "purpure"];
export const STRICT_RARE = ["tenne", "sanguine", "murrey"];
export const STRICT_FURS = ["ermine", "ermines", "erminois", "pean", "vair", "counter-vair", "vair-en-pointe", "potent"];

// Natural dyes and pigments of the pre-modern world, used by Fantasy mode alongside the tinctures.
export const PIGMENTS = [
  ["Madder", "#a51f24"], ["Kermes crimson", "#8c1730"], ["Cinnabar", "#d2452c"], ["Saffron", "#e0861c"],
  ["Ochre", "#b8862b"], ["Henna", "#a8521f"], ["Indigo", "#23305e"], ["Woad", "#3d5a80"],
  ["Lapis", "#2a4fa8"], ["Turquoise", "#2b8c8a"], ["Malachite", "#2e7d4f"], ["Jade", "#4f9d74"],
  ["Tyrian purple", "#66184a"], ["Lac", "#8a2a5b"], ["Umber", "#4b3526"], ["Ivory", "#ece3c8"],
  ["Lamp black", "#1d1b1c"], ["Gold leaf", "#cf9f2d"], ["Silver leaf", "#c9ccc8"], ["Undyed linen", "#e9e1cc"],
];

// Colours found on modern national flags (approximate, not official specifications).
export const FLAG_COLOURS = [
  ["Red", "#ce1126"], ["Crimson", "#b22234"], ["Maroon", "#8d1b3d"], ["Orange", "#ff8200"], ["Saffron", "#ff9933"],
  ["Gold", "#fcd116"], ["Yellow", "#ffde00"], ["Pan-African green", "#078930"], ["Emerald", "#009a49"],
  ["Pan-Arab green", "#007a3d"], ["Dark green", "#006233"], ["Teal", "#00778b"], ["Sky blue", "#75aadb"],
  ["Nordic blue", "#006aa7"], ["Royal blue", "#0038a8"], ["Navy", "#012169"], ["Old Glory blue", "#0a3161"],
  ["White", "#ffffff"], ["Black", "#000000"], ["Brown", "#7b3f00"],
];

export const WHIMSY_COLOURS = [
  ["Bubblegum", "#ff7eb6"], ["Coral", "#ff6f59"], ["Tangerine", "#ff9f1c"], ["Lemon", "#ffe156"], ["Lime", "#9bdb3c"],
  ["Mint", "#7ee8c2"], ["Teal", "#169b9b"], ["Electric blue", "#2f6bff"], ["Lavender", "#b69cff"], ["Grape", "#6c3fb5"],
  ["Charcoal", "#2c2c34"], ["Cream", "#fff4dc"], ["Hot pink", "#ff2e93"], ["Sky", "#8fd3ff"],
];

export function isHex(t) {
  return typeof t === "string" && /^#[0-9a-f]{6}$/i.test(t);
}

export function hexFor(t, rendition = "vivid") {
  if (isHex(t)) return t;
  const pal = RENDITIONS[rendition] || RENDITIONS.vivid;
  if (pal[t]) return pal[t];
  const def = TINCTURES[t];
  if (def?.colors) return pal[def.colors[0]];
  if (t === "proper") return "#9a8a72";
  return "#888888";
}

export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

// "metal", "colour", "fur", "proper" — hex tinctures are classified by lightness so the rule of
// tincture can still advise in the open modes.
export function tinctureClass(t) {
  if (!t) return null;
  if (t === "counterchanged") return "counterchanged";
  if (isHex(t)) return luminance(t) > 0.36 ? "metal" : "colour";
  const def = TINCTURES[t];
  if (!def) return null;
  if (def.kind === "stain") return "colour";
  return def.kind;
}

export function tinctureName(t, opts = {}) {
  if (!t) return "";
  if (t === "counterchanged") return "counterchanged";
  if (isHex(t)) {
    const named = [...PIGMENTS, ...FLAG_COLOURS, ...WHIMSY_COLOURS].find(([, h]) => h.toLowerCase() === t.toLowerCase());
    return named ? named[0] : opts.hexLabel ? t : nearestName(t);
  }
  return TINCTURES[t]?.name || t;
}

function nearestName(hex) {
  // describe an arbitrary colour by its nearest heraldic tincture, e.g. "a shade of Azure"
  const pal = RENDITIONS.vivid;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  let best = "colour", bd = Infinity;
  for (const [k, h] of Object.entries(pal)) {
    const [r2, g2, b2] = rgb(h);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  return `a shade of ${TINCTURES[best]?.name || best}`;
}

// Ink colour for outlines and internal detail lines: dark on light tinctures, light on dark.
export function inkFor(hex) {
  return luminance(hex) < 0.045 ? "#9a9a9a" : "#111111";
}
