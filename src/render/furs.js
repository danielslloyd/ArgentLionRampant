// Heraldic furs as SVG patterns, drawn for this project.
import { TINCTURES, hexFor } from "../tinctures.js";

const SPOT = "M0 -3.5C1.4 2 3 6 6.2 10.5L2.6 8.8L0 13.5L-2.6 8.8L-6.2 10.5C-3 6 -1.4 2 0 -3.5Z";
const DOTS = (x, y, s) => [[0, -7.5], [-3.6, -4.8], [3.6, -4.8]].map(([dx, dy]) => `<circle cx="${x + dx * s}" cy="${y + dy * s}" r="${2.1 * s}"/>`).join("");

export function furPattern(id, key, ref, rendition) {
  const def = TINCTURES[key];
  if (!def?.fur) return "";
  // colouring sheet: blank ground, spots and bells drawn as black outlines
  const lineArt = rendition === "line-art";
  const [a, b] = lineArt ? ["#ffffff", "#ffffff"] : def.colors.map((c) => hexFor(c, rendition));
  const spots = lineArt ? ` stroke="#000000" stroke-width="${ref * 0.0025}" stroke-linejoin="round"` : "";
  if (def.fur === "ermine") {
    const w = ref * 0.13, h = w * 1.25, s = w / 26;
    const spot = (x, y) => `<path d="${SPOT}" transform="translate(${x} ${y}) scale(${s})"/>` + DOTS(x, y, s);
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${a}"/><g fill="${b}"${spots}>${spot(w / 4, h * 0.28)}${spot((w * 3) / 4, h * 0.78)}</g></pattern>`;
  }
  const w = ref * 0.16, h = w * 0.62;
  const bell = (x, y, flip) => {
    const t = flip ? (yy) => y + h - yy : (yy) => y + yy;
    return `<path d="M${x} ${t(h)}L${x + w * 0.125} ${t(h * 0.62)}V${t(h * 0.3)}L${x + w * 0.25} ${t(0)}H${x + w * 0.75}L${x + w * 0.875} ${t(h * 0.3)}V${t(h * 0.62)}L${x + w} ${t(h)}Z"/>`;
  };
  const crutch = (x, y, flip) => {
    const t = flip ? (yy) => y + h - yy : (yy) => y + yy;
    return `<path d="M${x + w * 0.25} ${t(h)}V${t(h * 0.5)}H${x}V${t(0)}H${x + w}V${t(h * 0.5)}H${x + w * 0.75}V${t(h)}Z"/>`;
  };
  const shape = def.fur === "potent" ? crutch : bell;
  let row2;
  if (def.fur === "counter-vair") row2 = shape(0, h, true);
  else if (def.fur === "vair-en-pointe") row2 = shape(-w / 2, h, true) + shape(w / 2, h, true);
  else row2 = shape(-w / 2, h, false) + shape(w / 2, h, false);
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h * 2}"><rect width="${w}" height="${h * 2}" fill="${a}"/><g fill="${b}"${spots}>${shape(0, 0, false)}${row2}</g></pattern>`;
}
