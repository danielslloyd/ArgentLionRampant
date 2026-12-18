// Colour schemes for the open modes (Whimsy and Modern) when a design is generated:
//  - theory: a colour-wheel harmony (complementary, analogous, triadic, split-complementary, square)
//  - flags:  a set of colours that national flags often put together
//  - random: any colours from the mode's own palette, picked independently
import { FLAG_COLOURS, WHIMSY_COLOURS } from "./tinctures.js";

export const COLOUR_SCHEMES = {
  theory: { label: "Colour theory", blurb: "Harmonies from the colour wheel: complementary pairs, triads, analogous runs." },
  flags: { label: "World flags", blurb: "Colours that national flags often pair: red–white–blue, pan-African, pan-Arab, black–red–gold…" },
  random: { label: "Random colours", blurb: "Any colours from the mode's palette." },
};
export const SCHEME_MODES = ["whimsy", "modern"];
export const DEFAULT_SCHEME = { whimsy: "random", modern: "flags" };

const FLAG_HEX = Object.fromEntries(FLAG_COLOURS);

// Frequently paired flag colours, by FLAG_COLOURS name, with a rough weight for how common each set is.
export const FLAG_COMBOS = [
  [["Red", "White", "Royal blue"], 10], // France, Netherlands, Russia, Thailand…
  [["Red", "White", "Navy"], 6], // UK, USA, Australia, New Zealand…
  [["Red", "White"], 8], // Poland, Japan, Canada, Denmark, Switzerland, Austria…
  [["Nordic blue", "Yellow"], 3], // Sweden, Ukraine
  [["Royal blue", "White"], 4], // Greece, Finland, Israel, Somalia
  [["Sky blue", "White"], 3], // Argentina, Guatemala, Nicaragua, Uruguay
  [["Sky blue", "White", "Gold"], 2], // Argentina's sun, Uruguay
  [["Pan-African green", "Gold", "Red"], 6], // Ghana, Senegal, Mali, Cameroon, Ethiopia…
  [["Pan-African green", "Gold", "Red", "Black"], 3], // Ghana's star, Mozambique, Zimbabwe
  [["Black", "Red", "Gold"], 4], // Germany, Belgium
  [["Black", "Gold", "Red"], 2], // Uganda
  [["Red", "White", "Black", "Pan-Arab green"], 5], // UAE, Jordan, Kuwait, Palestine, Sudan
  [["Red", "White", "Black"], 3], // Egypt, Yemen, Iraq, Syria
  [["Emerald", "White", "Red"], 5], // Italy, Mexico, Hungary, Bulgaria, Iran
  [["Emerald", "White", "Orange"], 2], // Ireland, Côte d'Ivoire
  [["Saffron", "White", "Emerald"], 2], // India, Niger
  [["Dark green", "White"], 3], // Nigeria, Pakistan, Saudi Arabia, Algeria
  [["Dark green", "White", "Red"], 2], // Algeria, Burundi
  [["Red", "Gold"], 5], // Spain, China, Vietnam, Kyrgyzstan, Montenegro
  [["Royal blue", "Gold", "Red"], 4], // Romania, Chad, Colombia, Moldova, Andorra
  [["Royal blue", "Gold"], 2], // Bosnia, Kosovo, Palau
  [["Maroon", "White"], 2], // Qatar, Latvia, Bahrain
  [["Crimson", "White", "Old Glory blue"], 2], // USA, Liberia, Malaysia
  [["Teal", "Gold", "Black"], 1], // Bahamas
  [["Black", "Gold", "Emerald"], 2], // Jamaica, South Africa
  [["Sky blue", "Gold"], 2], // Kazakhstan, Palau
  [["Teal", "White", "Red"], 1], // Turkmenistan-ish, Sierra Leone
  [["Royal blue", "White", "Emerald"], 1], // Sierra Leone, Rwanda
  [["Red", "Royal blue", "White", "Gold"], 1], // Philippines, Cambodia, Haiti
];

/**
 * The colours (hex) a generated design should draw from.
 * @param R seeded rng from random.js
 * @param scheme "theory" | "flags" | "random"
 * @param mode "whimsy" | "modern"
 * @param regionPalette optional list of FLAG_COLOURS names that the region favours
 */
export function schemePalette(R, scheme, mode, regionPalette) {
  if (scheme === "theory") return theoryPalette(R, mode);
  if (scheme === "flags") {
    const fav = new Set(regionPalette || []);
    const combo = R.weighted(FLAG_COMBOS.map(([names, w]) => {
      const fit = fav.size ? names.filter((n) => fav.has(n)).length / names.length : 0;
      return [names, w * (fav.size ? 0.2 + 4 * fit * fit : 1)];
    }));
    return combo.map((n) => FLAG_HEX[n]);
  }
  if (mode === "modern") {
    const names = regionPalette?.length && R.chance(0.5) ? regionPalette : FLAG_COLOURS.map(([n]) => n);
    return names.map((n) => FLAG_HEX[n]).filter(Boolean);
  }
  return WHIMSY_COLOURS.map(([, h]) => h);
}

const HARMONIES = [
  ["complementary", [0, 180], 4],
  ["split-complementary", [0, 150, 210], 4],
  ["triadic", [0, 120, 240], 4],
  ["analogous", [0, 30, 60], 3],
  ["square", [0, 90, 180, 270], 1.5],
];

function theoryPalette(R, mode) {
  const [, offsets] = R.weighted(HARMONIES.map((h) => [h, h[2]]));
  const base = R.next() * 360;
  // spread the lightness so neighbouring colours read apart: one dark, one mid, one light…
  const lights = mode === "modern" ? [32, 48, 62, 78] : [38, 55, 70, 84];
  const order = shuffle(R, lights.slice(0, Math.max(3, offsets.length)));
  const sat = mode === "modern" ? [70, 95] : [55, 90];
  const cols = offsets.map((o, i) => hsl((base + o + (R.next() - 0.5) * 12) % 360, sat[0] + R.next() * (sat[1] - sat[0]), order[i]));
  // a two-colour harmony gets a near-neutral third so three-part fields still have something to use
  if (cols.length === 2) cols.push(R.chance(0.5) ? hsl(base, 12, 96) : hsl(base, 25, 14));
  return cols;
}

function shuffle(R, arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(R.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

export function hsl(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
