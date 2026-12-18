// Original charges drawn for this project (MIT, like the code). Each draw(c) returns SVG markup in
// the charge's viewBox: c.m = main tincture, c.s = second tincture, c.k = ink, c.st = outline attrs.
import { star, starPts, poly, circle, ring, crescent, radial, mirrorX, f, rotatePts } from "./draw.js";
import { shape, uni, sub, radialU, toD, once } from "./union.js";

const P = (d, fill, st = "", extra = "") => `<path d="${d}" fill="${fill}"${st}${extra}/>`;
// Union outline: a doubled stroke underneath, the fill on top, so overlapping sub-shapes show only
// their outer silhouette.
const PU = (d, fill, st = "") => (st ? `<path d="${d}" fill="${fill}"${st.replace(/stroke-width="([\d.]+)"/, (m, w) => `stroke-width="${(+w * 2).toFixed(2)}"`)}/>` : "") + `<path d="${d}" fill="${fill}"/>`;
const EO = ' fill-rule="evenodd"';
// One merged silhouette (see union.js), built once.
const SIL = {};
const sil = (key, fn) => (SIL[key] ??= once(() => toD(fn())))();
const PS = (key, fn, fill, st = "") => P(sil(key, fn), fill, st, EO);
const S = ["strict", "fantasy", "whimsy"];
const F = ["fantasy", "whimsy"];
const W = ["whimsy"];
const M = ["modern"];

// ---- shapes reused by several charges ----
const FLEUR = (() => {
  const petal = "M50 5C58 17 62 30 58 44C56 50 53.5 54 52.5 57.5L47.5 57.5C46.5 54 44 50 42 44C38 30 42 17 50 5Z";
  const right = "M54.5 58C57 45 66 35.5 76.5 34C88 32.5 96.5 42 92.5 52.5C89.5 60 80 61 77.5 54.5C83.5 54.5 86.5 47.5 81.5 43.5C74 38.5 63.5 47 61 58Z";
  const band = "M31 57H69V66H31Z";
  const footR = "M55 66C62 67 71 73 71.5 82C67.5 77 61 75 56 74Z";
  const stem = "M46 66H54L52.5 79C51.5 83 48.5 83 47.5 79Z";
  return [petal, right, mirrorX(right), band, footR, mirrorX(footR), stem];
})();

function sunRays(n, r0, r1, wavy) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const w = (Math.PI / n) * 0.55;
    const isWavy = wavy && i % 2 === 1;
    const x0 = 50 + Math.cos(a - w) * r0, y0 = 50 + Math.sin(a - w) * r0;
    const x1 = 50 + Math.cos(a + w) * r0, y1 = 50 + Math.sin(a + w) * r0;
    const tx = 50 + Math.cos(a) * r1, ty = 50 + Math.sin(a) * r1;
    if (!isWavy) d += `M${f(x0)} ${f(y0)}L${f(tx)} ${f(ty)}L${f(x1)} ${f(y1)}Z`;
    else {
      const mid = (r0 + r1) / 2, off = (r1 - r0) * 0.12;
      const nx = -Math.sin(a), ny = Math.cos(a);
      const m1x = 50 + Math.cos(a) * mid + nx * off, m1y = 50 + Math.sin(a) * mid + ny * off;
      d += `M${f(x0)} ${f(y0)}Q${f(m1x - nx * off * 2)} ${f(m1y - ny * off * 2)} ${f(tx)} ${f(ty)}Q${f(m1x + nx * off * 0.5)} ${f(m1y + ny * off * 0.5)} ${f(x1)} ${f(y1)}Z`;
    }
  }
  return d;
}

function crossPath(arm, w) {
  // greek cross couped centred on 50,50
  const a = arm, h = w / 2;
  return poly([[50 - h, 50 - a], [50 + h, 50 - a], [50 + h, 50 - h], [50 + a, 50 - h], [50 + a, 50 + h], [50 + h, 50 + h], [50 + h, 50 + a], [50 - h, 50 + a], [50 - h, 50 + h], [50 - a, 50 + h], [50 - a, 50 - h], [50 - h, 50 - h]]);
}

// A cross whose four arms are built from one arm's outline (pointing up, listed clockwise from the
// inner left corner at (50 - h, 50 - h)), so the result is a single outline with no seams.
function crossFromArm(arm) {
  const pts = [];
  for (let q = 0; q < 4; q++) pts.push(...rotatePts(arm, q * 90));
  return poly(pts);
}

// One arm of a cross crosslet: a bar across it from d0 to d1 out from the centre.
const crossletArm = (h, a, d0, d1, c) => [[50 - h, 50 - h], [50 - h, 50 - d0], [50 - c, 50 - d0], [50 - c, 50 - d1], [50 - h, 50 - d1], [50 - h, 50 - a], [50 + h, 50 - a], [50 + h, 50 - d1], [50 + c, 50 - d1], [50 + c, 50 - d0], [50 + h, 50 - d0], [50 + h, 50 - h]];

function patteeArm() {
  // one arm of a cross pattée pointing up
  return "M50 50L40 8Q50 11 60 8Z";
}

function gear(teeth, r0, r1, hole) {
  const pts = [];
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i * Math.PI * 2) / (teeth * 4) - Math.PI / 2;
    const r = i % 4 < 2 ? r1 : r0;
    pts.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
  }
  return poly(pts) + (hole ? circle(50, 50, hole) : "");
}

function chakra(spokes, R) {
  let d = ring(50, 50, R, R - 4) + circle(50, 50, 6);
  for (let i = 0; i < spokes; i++) {
    const a = (i * 2 * Math.PI) / spokes;
    const w = 0.035;
    const p = [[50 + Math.cos(a - w * 3) * 6, 50 + Math.sin(a - w * 3) * 6], [50 + Math.cos(a) * (R - 4), 50 + Math.sin(a) * (R - 4)], [50 + Math.cos(a + w * 3) * 6, 50 + Math.sin(a + w * 3) * 6]];
    d += poly(p);
  }
  return d;
}

function mapleLeaf() {
  // 11-point maple leaf built from a polar profile (original construction, not traced)
  const pts = [
    [50, 4], [56, 17], [63, 14], [60, 36], [73, 23], [76, 30], [89, 28], [84, 42], [92, 46], [70, 64], [73, 72], [53, 69],
    [53.5, 92], [46.5, 92], [47, 69], [27, 72], [30, 64], [8, 46], [16, 42], [11, 28], [24, 30], [27, 23], [40, 36], [37, 14], [44, 17],
  ];
  return poly(pts);
}

function tower(x, y, w, h, merlons = 3) {
  const mw = w / (merlons * 2 - 1);
  let d = `M${f(x)} ${f(y + h)}V${f(y)}`;
  for (let i = 0; i < merlons; i++) {
    const mx = x + i * 2 * mw;
    d += `H${f(mx + mw)}${i < merlons - 1 ? `V${f(y + mw * 0.9)}H${f(mx + 2 * mw)}V${f(y)}` : ""}`;
  }
  d += `V${f(y + h)}Z`;
  return d;
}

// Chess pieces share a stepped foot and, all but the pawn and knight, a flared body under the head.
const CHESS_BASE = "M5 97V89C5 85 9 83 13 83H57C61 83 65 85 65 89V97Z M11 84C13 79 17 77 22 77H48C53 77 57 79 59 84Z";
const CHESS_BODY = "M25 47C25 62 22 70 18 79H52C48 70 45 62 45 47Z M18 40H52V48H18Z";

export const ORIGINAL_CHARGES = [
  // ---------------- geometric / heraldic (all modes) ----------------
  { id: "mullet", name: "Mullet (star)", blazon: "mullet", plural: "mullets", cat: "celestial", modes: [...S, "modern"], regions: ["scotland", "england", "france", "*"], draw: (c) => P(star(5, 50, 52, 48, 0.4), c.m, c.st) },
  { id: "mullet-six", name: "Mullet of six points", blazon: "mullet of six points", plural: "mullets of six points", cat: "celestial", modes: [...S, "modern"], regions: ["scotland", "germany", "*"], draw: (c) => P(star(6, 50, 50, 48, 0.45), c.m, c.st) },
  { id: "mullet-pierced", name: "Mullet pierced", blazon: "mullet pierced", plural: "mullets pierced", cat: "celestial", modes: S, regions: ["scotland", "england"], draw: (c) => P(star(5, 50, 52, 48, 0.4) + circle(50, 52, 9), c.m, c.st, EO) },
  { id: "estoile", name: "Estoile", blazon: "estoile", plural: "estoiles", cat: "celestial", modes: S, regions: ["england", "france", "lowcountries", "*"], draw: (c) => {
    let d = "";
    for (let i = 0; i < 6; i++) {
      const a = -90 + i * 60;
      d += `<path d="M46 50C44 36 52 26 50 3C55 22 50 36 54 50Z" transform="rotate(${a + 90} 50 50)"/>`;
    }
    return `<g fill="${c.m}"${c.st}>${d}</g>` + P(circle(50, 50, 7), c.m, c.st);
  } },
  { id: "sun", name: "Sun in splendour (faceless)", blazon: "sun in splendour", plural: "suns in splendour", cat: "celestial", modes: [...S, "modern"], regions: ["england", "iberia", "andes", "persia", "*"], draw: (c) => P(sunRays(16, 24, 48, true), c.m, c.st) + P(circle(50, 50, 25), c.m, c.st) },
  { id: "crescent", name: "Crescent", blazon: "crescent", plural: "crescents", cat: "celestial", modes: [...S, "modern"], regions: ["poland", "england", "mena", "persia", "steppe", "e-europe", "*"], draw: (c) => P(crescent(50, 56, 42, 34, -13), c.m, c.st) },
  { id: "roundel", name: "Roundel", blazon: "roundel", plural: "roundels", cat: "geometric", modes: [...S, "modern"], regions: ["*", "england", "france", "italy"], draw: (c) => P(circle(50, 50, 46), c.m, c.st) },
  { id: "annulet", name: "Annulet", blazon: "annulet", plural: "annulets", cat: "geometric", modes: S, regions: ["england", "scotland", "*"], draw: (c) => P(ring(50, 50, 46, 32), c.m, c.st, EO) },
  { id: "fountain", name: "Fountain", blazon: "fountain", plural: "fountains", cat: "geometric", modes: S, regions: ["england"], fixed: { m: "argent", s: "azure" }, draw: (c) => {
    let bars = "";
    for (let i = 0; i < 3; i++) {
      const y = 30 + i * 18;
      bars += `M0 ${y}Q12.5 ${y - 6} 25 ${y}T50 ${y}T75 ${y}T100 ${y}V${y + 8}Q87.5 ${y + 14} 75 ${y + 8}T50 ${y + 8}T25 ${y + 8}T0 ${y + 8}Z`;
    }
    return `<clipPath id="__P__fc"><path d="${circle(50, 50, 46)}"/></clipPath>` + P(circle(50, 50, 46), c.m) + `<g clip-path="url(#__P__fc)">${P(bars, c.s)}</g>` + `<path d="${circle(50, 50, 46)}" fill="none"${c.st || ` stroke="${c.k}" stroke-width="2"`}/>`;
  }, slots: ["main", "second"] },
  { id: "lozenge", name: "Lozenge", blazon: "lozenge", plural: "lozenges", cat: "geometric", modes: S, regions: ["germany", "lowcountries", "*"], vb: [70, 100], draw: (c) => P("M35 2L68 50L35 98L2 50Z", c.m, c.st) },
  { id: "mascle", name: "Mascle", blazon: "mascle", plural: "mascles", cat: "geometric", modes: S, regions: ["scotland", "england"], vb: [70, 100], draw: (c) => P("M35 2L68 50L35 98L2 50Z M35 22L54 50L35 78L16 50Z", c.m, c.st, EO) },
  { id: "rustre", name: "Rustre", blazon: "rustre", plural: "rustres", cat: "geometric", modes: S, regions: ["france"], vb: [70, 100], draw: (c) => P("M35 2L68 50L35 98L2 50Z" + circle(35, 50, 11), c.m, c.st, EO) },
  { id: "fusil", name: "Fusil", blazon: "fusil", plural: "fusils", cat: "geometric", modes: S, regions: ["italy", "england"], vb: [44, 100], draw: (c) => P("M22 2L42 50L22 98L2 50Z", c.m, c.st) },
  { id: "billet", name: "Billet", blazon: "billet", plural: "billets", cat: "geometric", modes: S, regions: ["france", "lowcountries"], vb: [52, 100], draw: (c) => P("M3 3H49V97H3Z", c.m, c.st) },
  { id: "goutte", name: "Goutte (drop)", blazon: "goutte", plural: "gouttes", cat: "geometric", modes: S, regions: ["england"], vb: [60, 100], draw: (c) => P("M30 2C34 26 57 48 57 68A27 27 0 0 1 3 68C3 48 26 26 30 2Z", c.m, c.st) },
  { id: "fleur-de-lis-o", name: "Fleur-de-lis (simple)", blazon: "fleur-de-lis", plural: "fleurs-de-lis", cat: "plant", modes: S, regions: ["france", "italy", "england", "w-europe"], draw: (c) => `<g fill="${c.m}"${c.st}>${FLEUR.map((d) => `<path d="${d}"/>`).join("")}</g>` },
  { id: "rose-o", name: "Heraldic rose", blazon: "rose", plural: "roses", cat: "plant", modes: S, regions: ["england", "germany", "persia"], slots: ["main", "second"], second: { label: "Barbed & seeded", default: "or" }, draw: (c) => {
    let petals = "";
    for (let i = 0; i < 5; i++) petals += `<path d="M50 50C34 40 32 14 50 8C54 14 54 14 56 9C70 17 64 42 50 50Z" transform="rotate(${i * 72} 50 52)"/>`;
    let barbs = "";
    for (let i = 0; i < 5; i++) barbs += `<path d="M50 50L45 6L50 0L55 6Z" transform="rotate(${36 + i * 72} 50 52)"/>`;
    return `<g fill="${c.s}"${c.st}>${barbs}</g><g fill="${c.m}"${c.st}>${petals}</g>` + P(circle(50, 52, 11), c.s, c.st);
  } },
  { id: "trefoil", name: "Trefoil slipped", blazon: "trefoil slipped", plural: "trefoils slipped", cat: "plant", modes: S, regions: ["england", "w-europe"], draw: (c) => PU(circle(50, 26, 17) + circle(30, 50, 17) + circle(70, 50, 17) + circle(50, 46, 12) + "M47 52Q49 78 60 96L55 97Q43 78 44 52Z", c.m, c.st) },
  { id: "quatrefoil", name: "Quatrefoil", blazon: "quatrefoil", plural: "quatrefoils", cat: "plant", modes: S, regions: ["england", "france"], draw: (c) => PU(circle(50, 25, 21) + circle(25, 50, 21) + circle(75, 50, 21) + circle(50, 75, 21) + circle(50, 50, 18), c.m, c.st) + P(circle(50, 50, 6), c.k) },
  { id: "cinquefoil", name: "Cinquefoil", blazon: "cinquefoil", plural: "cinquefoils", cat: "plant", modes: S, regions: ["england", "scotland"], draw: (c) => {
    let d = circle(50, 52, 16);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      d += circle(50 + Math.cos(a) * 27, 52 + Math.sin(a) * 27, 18);
    }
    return PU(d, c.m, c.st) + P(circle(50, 52, 7), c.k);
  } },
  { id: "cross-couped", name: "Cross couped", blazon: "cross couped", plural: "crosses couped", cat: "cross", modes: [...S, "modern"], regions: ["england", "*"], draw: (c) => P(crossPath(46, 26), c.m, c.st) },
  { id: "cross-pattee", name: "Cross pattée", blazon: "cross pattée", plural: "crosses pattée", cat: "cross", modes: S, regions: ["germany", "england", "e-europe"], draw: (c) => PS("pattee", () => uni(radialU(4, "M43 50L31 3Q50 9 69 3L57 50Z"), "M43 43H57V57H43Z"), c.m, c.st) },
  { id: "cross-maltese", name: "Maltese cross", blazon: "Maltese cross", plural: "Maltese crosses", cat: "cross", modes: S, regions: ["italy", "mediterranean"], draw: (c) => `<g fill="${c.m}"${c.st}>${radial(4, "M50 50L33 4L50 15L67 4Z")}</g>` },
  { id: "cross-potent", name: "Cross potent", blazon: "cross potent", plural: "crosses potent", cat: "cross", modes: S, regions: ["central", "mediterranean", "germany"], draw: (c) => P(crossFromArm([[42, 42], [42, 16], [30, 16], [30, 4], [70, 4], [70, 16], [58, 16], [58, 42]]), c.m, c.st) },
  { id: "cross-crosslet-o", name: "Cross crosslet (simple)", blazon: "cross crosslet", plural: "crosses crosslet", cat: "cross", modes: S, regions: ["england", "scotland"], draw: (c) => P(crossFromArm(crossletArm(7, 46, 20, 32, 18)), c.m, c.st) },
  { id: "cross-fitchy", name: "Cross crosslet fitchy", blazon: "cross crosslet fitchy", plural: "crosses crosslet fitchy", cat: "cross", modes: S, regions: ["england", "scotland"], vb: [70, 100], draw: (c) => {
    // three crosslet arms round (35, 26) and a long foot sharpened to a point
    const arm = crossletArm(5, 24, 11, 19, 12).map(([x, y]) => [x - 15, y - 24]);
    const top = rotatePts(arm, 0, 35, 26), right = rotatePts(arm, 90, 35, 26), left = rotatePts(arm, 270, 35, 26);
    return P(poly([...top, ...right, [40, 31], [40, 62], [35, 98], [30, 62], [30, 31], ...left]), c.m, c.st);
  } },
  { id: "saltorel", name: "Saltire couped", blazon: "saltire couped", plural: "saltires couped", cat: "cross", modes: S, regions: ["scotland", "iberia"], draw: (c) => `<g transform="rotate(45 50 50)">${P(crossPath(52, 22), c.m, c.st)}</g>` },
  { id: "heart-o", name: "Heart", blazon: "heart", plural: "hearts", cat: "object", modes: [...S], regions: ["scotland", "scandinavia", "lowcountries"], draw: (c) => P("M50 92C20 66 4 50 4 30A22 22 0 0 1 50 20A22 22 0 0 1 96 30C96 50 80 66 50 92Z", c.m, c.st) },
  { id: "crown", name: "Crown", blazon: "crown", plural: "crowns", cat: "object", modes: [...S, "modern"], regions: ["*", "scandinavia", "germany", "england"], slots: ["main", "second"], second: { label: "Jewels", default: "gules" }, vb: [100, 80], draw: (c) => PS("crown", () => shape("M12 64L8 22L30 42L50 12L70 42L92 22L88 64Z" + circle(8, 20, 6) + circle(50, 10, 7) + circle(92, 20, 6) + "M10 62H90V76H10Z"), c.m, c.st) + P(circle(30, 69, 4) + circle(50, 69, 4) + circle(70, 69, 4), c.s) },
  { id: "tower-o", name: "Tower (simple)", blazon: "tower", plural: "towers", cat: "building", modes: S, regions: ["iberia", "france", "italy"], slots: ["main", "second"], second: { label: "Masoned / port", default: "sable" }, vb: [70, 100], draw: (c) => P(tower(8, 4, 54, 94, 3), c.m, c.st) + P("M26 98V78A9 9 0 0 1 44 78V98Z M31 34H39V50H31Z", c.s) },
  { id: "castle-o", name: "Castle (triple-towered)", blazon: "castle triple-towered", plural: "castles triple-towered", cat: "building", modes: S, regions: ["iberia", "scotland", "poland"], slots: ["main", "second"], second: { label: "Masoned / port", default: "sable" }, vb: [100, 90], draw: (c) => PS("castle", () => uni(tower(4, 30, 26, 58, 3), tower(70, 30, 26, 58, 3), tower(37, 6, 26, 60, 3), tower(24, 44, 52, 44, 5)), c.m, c.st) + P("M42 88V72A8 8 0 0 1 58 72V88Z M14 52H20V62H14Z M80 52H86V62H80Z M47 20H53V32H47Z", c.s) },
  { id: "key-o", name: "Key", blazon: "key", plural: "keys", cat: "object", modes: S, regions: ["italy", "germany", "lowcountries"], vb: [40, 100], draw: (c) => P(ring(20, 16, 15, 8) + "M17 30H23V98H17Z M23 74H34V80H23Z M23 86H36V94H23Z", c.m, c.st, EO) },
  { id: "sword-o", name: "Sword", blazon: "sword", plural: "swords", cat: "weapon", modes: S, regions: ["england", "germany", "poland", "scandinavia"], slots: ["main", "second"], second: { label: "Hilted & pommelled", default: "or" }, vb: [36, 100], draw: (c) => P("M14 26L18 2L22 26V74H14Z", c.m, c.st) + P("M2 72H34V78H2Z M15 78H21V92H15Z", c.s, c.st) + P(circle(18, 94, 5), c.s, c.st) },
  { id: "arrow-o", name: "Arrow", blazon: "arrow", plural: "arrows", cat: "weapon", modes: S, regions: ["poland", "central", "steppe"], vb: [30, 100], draw: (c) => P("M15 2L27 22H18V78L26 88V98L15 88L4 98V88L12 78V22H3Z", c.m, c.st) },
  { id: "anchor-o", name: "Anchor", blazon: "anchor", plural: "anchors", cat: "object", modes: [...S, "modern"], regions: ["lowcountries", "england", "mediterranean"], vb: [90, 100], draw: (c) => PS("anchor", () => sub(uni(circle(45, 11, 9), "M41 19H49V88H41Z M22 28H68V35H22Z M6 62C8 82 26 94 45 94C64 94 82 82 84 62L92 66L86 50L74 58L80 60C77 74 63 85 45 85C27 85 13 74 10 60L16 58L4 50L-2 66Z"), circle(45, 11, 4.5)), c.m, c.st) },
  { id: "bell-o", name: "Bell", blazon: "bell", plural: "bells", cat: "object", modes: S, regions: ["england", "germany"], vb: [90, 100], draw: (c) => P("M38 6H52V12C70 16 72 36 74 56C76 72 82 78 88 82V88H2V82C8 78 14 72 16 56C18 36 20 16 38 12Z", c.m, c.st) + P(circle(45, 93, 6), c.m, c.st) },
  { id: "horseshoe-o", name: "Horseshoe", blazon: "horseshoe", plural: "horseshoes", cat: "object", modes: S, regions: ["poland", "central", "england"], vb: [86, 100], draw: (c) => P("M8 92C2 60 2 8 43 6C84 8 84 60 78 92H60C66 64 66 26 43 24C20 26 20 64 26 92Z", c.m, c.st) + P(circle(17, 30, 3) + circle(14, 50, 3) + circle(15, 70, 3) + circle(69, 30, 3) + circle(72, 50, 3) + circle(71, 70, 3), c.k) },
  { id: "escallop-o", name: "Escallop", blazon: "escallop", plural: "escallops", cat: "object", modes: S, regions: ["england", "iberia", "france"], draw: (c) => {
    let ribs = "";
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i + 1) * (Math.PI / 10);
      ribs += `M50 80L${f(50 + Math.cos(a) * 46)} ${f(64 + Math.sin(a) * 52)}`;
    }
    const edge = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI + i * (Math.PI / 10); edge.push([50 + Math.cos(a) * 46, 64 + Math.sin(a) * 52]); }
    let shell = `M50 80L${f(edge[0][0])} ${f(edge[0][1])}`;
    for (let i = 1; i <= 10; i++) shell += `A6 6 0 0 1 ${f(edge[i][0])} ${f(edge[i][1])}`;
    shell += "Z";
    return P(shell, c.m, c.st) + `<path d="${ribs}" fill="none" stroke="${c.k}" stroke-width="2"/>` + P("M36 78H64L70 96H30Z", c.m, c.st);
  } },
  { id: "tree-o", name: "Tree", blazon: "tree", plural: "trees", cat: "plant", modes: S, regions: ["germany", "iberia", "*"], vb: [90, 100], draw: (c) => P("M40 60H50V94H40Z M28 94H62V98H28Z", c.m, c.st) + PU(circle(45, 36, 33) + circle(22, 50, 18) + circle(68, 50, 18), c.m, c.st) },
  { id: "escarbuncle-o", name: "Escarbuncle", blazon: "escarbuncle", plural: "escarbuncles", cat: "object", modes: S, regions: ["germany", "lowcountries", "iberia"], draw: (c) => PS("escarbuncle", () => sub(uni(radialU(8, "M48 50L48 12L44 10L50 2L56 10L52 12L52 50Z"), circle(50, 50, 13)), circle(50, 50, 7)), c.m, c.st) },
  { id: "chess-rook-o", name: "Chess rook", blazon: "chess rook", plural: "chess rooks", cat: "game", modes: S, regions: ["england", "lowcountries", "persia"], vb: [70, 100], draw: (c) => PS("chess-rook", () => shape(CHESS_BASE + "M19 79C22 66 23 52 23 37H47C47 52 48 66 51 79Z M13 6H24V13H30V6H40V13H46V6H57V29L48 38H22L13 29Z"), c.m, c.st) },
  { id: "label-charge", name: "Bezant (gold roundel)", hidden: true, blazon: "bezant", plural: "bezants", cat: "geometric", modes: [], regions: [], draw: (c) => P(circle(50, 50, 46), c.m, c.st) },

  // ---------------- fantasy: regional, pre-modern ----------------
  { id: "rub-el-hizb", name: "Eight-pointed star", blazon: "star of eight points interlaced", plural: "stars of eight points interlaced", cat: "symbol", modes: F, regions: ["mena", "persia", "steppe", "s-asia"], draw: (c) => P(poly([[18, 18], [82, 18], [82, 82], [18, 82]]), c.m, c.st) + `<g transform="rotate(45 50 50)">${P(poly([[18, 18], [82, 18], [82, 82], [18, 82]]), c.m, c.st)}</g>` + P(ring(50, 50, 16, 10), c.k, "", EO) },
  { id: "shamsa", name: "Shamsa rosette", blazon: "shamsa", plural: "shamsas", cat: "symbol", modes: F, regions: ["persia", "mena", "s-asia", "steppe"], slots: ["main", "second"], second: { label: "Centre", default: "azure" }, draw: (c) => P(star(16, 50, 50, 48, 0.72), c.m, c.st) + P(star(8, 50, 50, 30, 0.6, -Math.PI / 2 + Math.PI / 8), c.s, c.st) + P(circle(50, 50, 10), c.m, c.st) },
  { id: "cash-coin", name: "Cash coin", blazon: "cash coin", plural: "cash coins", cat: "object", modes: F, regions: ["e-asia", "se-asia", "steppe"], draw: (c) => P(circle(50, 50, 46) + "M32 32H68V68H32Z", c.m, c.st, EO) + P(ring(50, 50, 40, 38.5), c.k, "", EO) },
  { id: "hanabishi", name: "Four-petal crest", blazon: "four-petalled flower in lozenge", plural: "four-petalled flowers in lozenge", cat: "symbol", modes: F, regions: ["e-asia"], draw: (c) => {
    let d = "";
    for (let i = 0; i < 4; i++) d += `<path d="M50 48C40 40 38 22 50 6C62 22 60 40 50 48Z" transform="rotate(${i * 90} 50 50)"/>`;
    return `<g fill="${c.m}"${c.st}>${d}</g>` + P(circle(50, 50, 5), c.m, c.st);
  } },
  { id: "kikko", name: "Tortoiseshell hexagon", blazon: "hexagon voided", plural: "hexagons voided", cat: "symbol", modes: F, regions: ["e-asia"], draw: (c) => P(poly(starPts(6, 50, 50, 48, 48 * 0.866, -Math.PI / 2).filter((_, i) => i % 2 === 0)) + poly(starPts(6, 50, 50, 38, 38, -Math.PI / 2).filter((_, i) => i % 2 === 0)), c.m, c.st, EO) },
  { id: "triquetra", name: "Triquetra", blazon: "triquetra", plural: "triquetras", cat: "symbol", modes: F, regions: ["w-europe", "nordic", "scotland"], draw: (c) => {
    const arc = "M50 14A34 34 0 0 1 79.4 67A34 34 0 0 1 20.6 67A34 34 0 0 1 50 14Z";
    void arc;
    let d = "";
    for (let i = 0; i < 3; i++) d += `<path d="M50 10C70 34 70 58 50 70C30 58 30 34 50 10Z" transform="rotate(${i * 120} 50 54)"/>`;
    return `<g fill="none" stroke="${c.m}" stroke-width="7">${d}</g>` + (c.o ? `<g fill="none" stroke="${c.k}" stroke-width="1" opacity=".6">${d}</g>` : "");
  } },
  { id: "rune-algiz", name: "Rune ᛉ (algiz)", blazon: "rune algiz", plural: "runes algiz", cat: "symbol", modes: F, regions: ["nordic"], vb: [70, 100], draw: (c) => P("M30 98V44L6 8L14 4L30 28V2H40V28L56 4L64 8L40 44V98Z", c.m, c.st) },
  { id: "rune-othala", name: "Rune ᛟ (othala)", blazon: "rune othala", plural: "runes othala", cat: "symbol", modes: F, regions: ["nordic"], vb: [80, 100], draw: (c) => P("M40 2L70 32L44 58L74 96H62L40 68L18 96H6L36 58L10 32Z M40 16L24 32L40 48L56 32Z", c.m, c.st, EO) },
  { id: "tamga-trident", name: "Tamga (trident form)", blazon: "tamga", plural: "tamgas", cat: "symbol", modes: F, regions: ["steppe", "e-europe"], vb: [80, 100], draw: (c) => PS("tamga-trident", () => shape("M35 98V58H8V6H18V48H35V2H45V48H62V6H72V58H45V98Z M30 76H50V84H30Z"), c.m, c.st) },
  { id: "tamga-forked", name: "Tamga (forked form)", blazon: "tamga", plural: "tamgas", cat: "symbol", modes: F, regions: ["steppe"], vb: [80, 100], draw: (c) => P("M35 98V40L8 10L15 4L40 30L65 4L72 10L45 40V64H66V72H45V98Z", c.m, c.st) },
  { id: "dharma-wheel", name: "Wheel of dharma", blazon: "wheel of eight spokes", plural: "wheels of eight spokes", cat: "symbol", modes: F, regions: ["s-asia", "se-asia", "e-asia"], draw: (c) => {
    let d = ring(50, 50, 40, 33) + circle(50, 50, 9);
    for (let i = 0; i < 8; i++) d += `<path d="M48 48V12H52V48Z" transform="rotate(${i * 45} 50 50)"/>`;
    let knobs = "";
    for (let i = 0; i < 8; i++) knobs += circle(50 + Math.cos((i * Math.PI) / 4) * 45, 50 + Math.sin((i * Math.PI) / 4) * 45, 4);
    return PS("dharma", () => uni(sub(circle(50, 50, 40), circle(50, 50, 33)), circle(50, 50, 9), knobs, radialU(8, "M48 46V10H52V46Z")), c.m, c.st);
  } },
  { id: "chatra", name: "Parasol (chatra)", blazon: "parasol of state", plural: "parasols of state", cat: "object", modes: F, regions: ["se-asia", "s-asia"], vb: [80, 100], draw: (c) => PS("chatra", () => uni("M38 2H42V96H38Z M40 6L66 20H14Z M40 22L72 38H8Z M40 40L78 58H2Z", circle(40, 96, 3)), c.m, c.st) },
  { id: "trishula", name: "Trident (trishula)", blazon: "trident", plural: "tridents", cat: "weapon", modes: F, regions: ["s-asia"], vb: [70, 100], draw: (c) => PS("trishula", () => shape("M31 30H39V98H31Z M35 2L42 18L39 46H31L28 18Z M6 8C10 30 18 42 35 46L35 52C12 50 2 34 2 10Z M64 8C60 30 52 42 35 46L35 52C58 50 68 34 68 10Z"), c.m, c.st) },
  { id: "lotus-o", name: "Lotus (simple)", blazon: "lotus flower", plural: "lotus flowers", cat: "plant", modes: F, regions: ["s-asia", "e-asia", "se-asia", "mena"], vb: [100, 80], draw: (c) => P("M50 4C62 22 62 50 50 70C38 50 38 22 50 4Z M48 70C30 62 22 40 26 20C38 30 46 50 48 70Z M52 70C70 62 78 40 74 20C62 30 54 50 52 70Z M46 72C26 72 8 60 2 44C18 44 36 56 46 72Z M54 72C74 72 92 60 98 44C82 44 64 56 54 72Z", c.m, c.st) },
  { id: "palm", name: "Palm tree", blazon: "palm tree", plural: "palm trees", cat: "plant", modes: F, regions: ["mena", "e-africa", "w-africa", "oceania", "se-asia"], vb: [90, 100], draw: (c) => P("M42 98C44 76 44 50 45 30L50 30C50 50 52 76 54 98Z", c.m, c.st) + `<g fill="${c.m}"${c.st}>${[-60, -25, 15, 50, 85, 120, 160].map((a) => `<path d="M47 30C36 18 18 16 4 26C18 22 32 26 47 32Z" transform="rotate(${a} 47 30)"/>`).join("")}</g>` },
  { id: "adinkrahene", name: "Adinkrahene", blazon: "adinkrahene", plural: "adinkrahene", cat: "symbol", modes: F, regions: ["w-africa"], draw: (c) => P(ring(50, 50, 47, 39) + ring(50, 50, 31, 23) + circle(50, 50, 13), c.m, c.st, EO) },
  { id: "akoma", name: "Heart (akoma)", blazon: "akoma", plural: "akoma", cat: "symbol", modes: F, regions: ["w-africa"], draw: (c) => P("M50 90C22 64 6 48 6 28A20 20 0 0 1 46 22L50 26L54 22A20 20 0 0 1 94 28C94 48 78 64 50 90Z M50 70C66 56 80 44 80 30A10 10 0 0 0 60 30L50 40L40 30A10 10 0 0 0 20 30C20 44 34 56 50 70Z", c.m, c.st, EO) },
  { id: "maasai-shield", name: "Hide shield & spears", blazon: "hide shield with two spears in saltire", plural: "hide shields with spears", cat: "weapon", modes: [...F, "modern"], regions: ["e-africa"], slots: ["main", "second"], second: { label: "Pattern", default: "sable" }, vb: [80, 100], draw: (c) => `<g fill="${c.m}"${c.st}><path d="M8 92L70 6L73 8L12 94Z"/><path d="M72 92L10 6L7 8L68 94Z"/><path d="M68 2L76 2L72 12Z"/><path d="M4 2L12 2L8 12Z"/></g>` + P("M40 6C60 20 62 80 40 96C18 80 20 20 40 6Z", c.m, c.st) + P("M40 16C50 28 52 72 40 86C30 72 32 28 40 16Z", c.s) + P("M36 46H44V56H36Z", c.m) },
  { id: "step-fret", name: "Step fret", blazon: "step fret", plural: "step frets", cat: "symbol", modes: F, regions: ["mesoamerica", "andes"], draw: (c) => P("M4 96V64H20V48H36V32H52V16H68V4H96V36H80V52H64V68H48V84H32V96Z M48 32V48H32V64H16V80H24V72H40V56H56V40H72V24H88V12H76V24H60V32Z", c.m, c.st, EO) },
  { id: "stepped-pyramid", name: "Stepped pyramid", blazon: "stepped pyramid", plural: "stepped pyramids", cat: "building", modes: F, regions: ["mesoamerica", "mena"], vb: [100, 70], draw: (c) => P("M2 68H98V56H90V44H80V32H70V20H62V4H38V20H30V32H20V44H10V56H2Z", c.m, c.st) + P("M44 68V30H56V68Z", c.k) },
  { id: "koru", name: "Koru (unfurling fern)", blazon: "koru", plural: "korus", cat: "plant", modes: F, regions: ["oceania"], vb: [80, 100], draw: (c) => P("M30 98C26 70 10 52 10 34C10 14 26 4 42 4C60 4 72 16 72 32C72 46 62 54 50 54C40 54 34 48 34 40C34 32 40 28 46 28C50 28 54 31 54 35C50 33 44 34 44 40C44 46 50 48 54 46C60 44 62 38 62 32C62 22 54 14 42 14C30 14 20 22 20 34C20 50 36 66 40 98Z", c.m, c.st) },
  { id: "gunungan", name: "Gunungan (tree of life)", blazon: "gunungan", plural: "gunungans", cat: "symbol", modes: F, regions: ["se-asia"], slots: ["main", "second"], second: { label: "Inner tree", default: "vert" }, vb: [70, 100], draw: (c) => P("M35 2C48 18 68 44 68 70L58 96H12L2 70C2 44 22 18 35 2Z", c.m, c.st) + P("M33 92V40L24 50L22 46L33 34V24H37V34L48 46L46 50L37 40V92Z M26 60L33 54V58L28 62Z M44 60L37 54V58L42 62Z", c.s) },
  { id: "drum-o", name: "Frame drum", blazon: "drum", plural: "drums", cat: "object", modes: F, regions: ["w-africa", "steppe", "nordic"], draw: (c) => P(ring(50, 50, 46, 38), c.m, c.st, EO) + P(circle(50, 50, 38), c.m) + `<path d="M50 12V88M12 50H88M23 23L77 77M77 23L23 77" stroke="${c.k}" stroke-width="2"/>` },

  // ---------------- whimsy: modern objects ----------------
  { id: "rocket", name: "Rocket", blazon: "rocket", plural: "rockets", cat: "modern", modes: W, regions: ["space", "science"], slots: ["main", "second"], second: { label: "Fins & flame", default: "gules" }, vb: [70, 100], draw: (c) => P("M35 2C52 14 54 40 50 70H20C16 40 18 14 35 2Z", c.m, c.st) + P("M20 50L4 72L6 84L20 72Z M50 50L66 72L64 84L50 72Z M24 70H46L42 82H28Z M30 84L35 98L40 84Z", c.s, c.st) + P(circle(35, 34, 8), c.k) },
  { id: "lightbulb", name: "Light bulb", blazon: "light bulb", plural: "light bulbs", cat: "modern", modes: W, regions: ["science", "industry"], vb: [70, 100], draw: (c) => P("M35 2A32 32 0 0 1 56 58C52 62 50 66 50 72H20C20 66 18 62 14 58A32 32 0 0 1 35 2Z", c.m, c.st) + P("M20 74H50V80H20Z M22 82H48V88H22Z M27 90H43L39 97H31Z", c.k) },
  { id: "atom-o", name: "Atom", blazon: "atom", plural: "atoms", cat: "modern", modes: W, regions: ["science", "space"], draw: (c) => `<g fill="none" stroke="${c.m}" stroke-width="5"><ellipse cx="50" cy="50" rx="46" ry="16"/><ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(120 50 50)"/></g>` + P(circle(50, 50, 9), c.m, c.st) },
  { id: "cog-o", name: "Cogwheel", blazon: "cogwheel", plural: "cogwheels", cat: "modern", modes: [...W, "modern"], regions: ["industry", "*"], draw: (c) => P(gear(10, 38, 48, 14), c.m, c.st, EO) },
  { id: "coffee", name: "Coffee cup", blazon: "coffee cup", plural: "coffee cups", cat: "modern", modes: W, regions: ["food"], vb: [100, 90], draw: (c) => P("M8 30H74V58C74 74 62 86 46 86H36C20 86 8 74 8 58Z M74 38H82C92 38 96 46 96 52C96 60 90 66 80 66H74V58H80C86 58 88 55 88 52C88 48 86 46 82 46H74Z", c.m, c.st) + `<path d="M28 22C22 16 34 10 28 4M44 22C38 16 50 10 44 4M60 22C54 16 66 10 60 4" fill="none" stroke="${c.m}" stroke-width="4" stroke-linecap="round"/>` },
  { id: "pizza", name: "Pizza slice", blazon: "pizza slice", plural: "pizza slices", cat: "modern", modes: W, regions: ["food"], slots: ["main", "second"], second: { label: "Toppings", default: "gules" }, vb: [90, 100], draw: (c) => P("M45 98L4 14C30 2 60 2 86 14Z", c.m, c.st) + P("M4 14C30 2 60 2 86 14L82 22C58 11 32 11 8 22Z", c.k, "", ' opacity=".35"') + P(circle(40, 34, 7) + circle(58, 48, 6) + circle(36, 60, 6) + circle(50, 76, 5), c.s) },
  { id: "cat-face", name: "Cat's face", blazon: "cat's face", plural: "cats' faces", cat: "modern", modes: W, regions: ["arts", "nature"], draw: (c) => P("M10 6L36 30C44 27 56 27 64 30L90 6L92 50C92 76 74 94 50 94C26 94 8 76 8 50Z", c.m, c.st) + P(circle(34, 52, 6) + circle(66, 52, 6) + "M44 66H56L50 74Z", c.k) },
  { id: "paw", name: "Paw print", blazon: "paw print", plural: "paw prints", cat: "modern", modes: W, regions: ["nature"], draw: (c) => P("M50 50C66 50 82 68 78 82C74 94 62 88 50 88C38 88 26 94 22 82C18 68 34 50 50 50Z" + circle(21, 42, 10) + circle(38.5, 22, 10) + circle(61.5, 22, 10) + circle(79, 42, 10), c.m, c.st) },
  { id: "note", name: "Music note", blazon: "musical note", plural: "musical notes", cat: "modern", modes: W, regions: ["arts"], vb: [80, 100], draw: (c) => P("M30 10L76 2V70A14 11 0 1 1 68 60V24L38 30V84A14 11 0 1 1 30 74Z", c.m, c.st) },
  { id: "bolt", name: "Lightning bolt", blazon: "lightning bolt", plural: "lightning bolts", cat: "modern", modes: [...W, "modern"], regions: ["science", "nature", "industry"], vb: [70, 100], draw: (c) => P("M42 2L6 58H32L22 98L64 36H38Z", c.m, c.st) },
  { id: "wifi", name: "Wi-Fi", blazon: "wireless signal", plural: "wireless signals", cat: "modern", modes: W, regions: ["science"], vb: [100, 80], draw: (c) => `<g fill="none" stroke="${c.m}" stroke-width="9" stroke-linecap="round"><path d="M8 28A60 60 0 0 1 92 28"/><path d="M22 44A40 40 0 0 1 78 44"/><path d="M36 60A20 20 0 0 1 64 60"/></g>` + P(circle(50, 72, 7), c.m) },
  { id: "cloud", name: "Cloud", blazon: "cloud", plural: "clouds", cat: "modern", modes: W, regions: ["nature"], vb: [100, 64], draw: (c) => P("M20 60A18 18 0 0 1 18 24A22 22 0 0 1 58 14A20 20 0 0 1 90 30A16 16 0 0 1 84 60Z", c.m, c.st) },
  { id: "planet", name: "Ringed planet", blazon: "ringed planet", plural: "ringed planets", cat: "modern", modes: W, regions: ["space"], slots: ["main", "second"], second: { label: "Ring", default: "or" }, vb: [100, 70], draw: (c) => P(circle(50, 35, 26), c.m, c.st) + `<ellipse cx="50" cy="35" rx="47" ry="11" fill="none" stroke="${c.s}" stroke-width="5" transform="rotate(-14 50 35)"/>` },
  { id: "robot", name: "Robot head", blazon: "robot's head", plural: "robots' heads", cat: "modern", modes: W, regions: ["science", "industry"], slots: ["main", "second"], second: { label: "Eyes", default: "gules" }, vb: [90, 100], draw: (c) => PS("robot", () => shape("M43 4H47V19H43Z M10 18H80V84H10Z M2 40H11V62H2Z M79 40H88V62H79Z"), c.m, c.st) + P(circle(45, 6, 5), c.s) + P(circle(30, 44, 9) + circle(60, 44, 9), c.s) + P("M26 66H64V74H26Z", c.k) },
  { id: "controller", name: "Game controller", blazon: "game controller", plural: "game controllers", cat: "modern", modes: W, regions: ["arts"], vb: [100, 64], draw: (c) => P("M24 6H76C90 6 98 30 98 46C98 58 90 62 82 56L70 44H30L18 56C10 62 2 58 2 46C2 30 10 6 24 6Z", c.m, c.st) + P("M20 22H26V16H32V22H38V28H32V34H26V28H20Z" + circle(68, 20, 4) + circle(78, 28, 4), c.k) },
  { id: "bicycle", name: "Bicycle", blazon: "bicycle", plural: "bicycles", cat: "modern", modes: W, regions: ["sport"], vb: [100, 64], draw: (c) => `<g fill="none" stroke="${c.m}" stroke-width="5" stroke-linejoin="round"><circle cx="22" cy="42" r="18"/><circle cx="78" cy="42" r="18"/><path d="M22 42L40 14H70L78 42M40 14L52 42L70 14M52 42H22M36 8H46M66 6L70 14"/></g>` },
  { id: "paper-plane", name: "Paper plane", blazon: "paper aeroplane", plural: "paper aeroplanes", cat: "modern", modes: W, regions: ["arts", "space"], vb: [100, 80], draw: (c) => P("M2 36L98 2L70 78L48 54Z", c.m, c.st) + P("M48 54L98 2L40 46L44 72Z", c.k, "", ' opacity=".3"') },
  { id: "ice-cream", name: "Ice cream cone", blazon: "ice cream cone", plural: "ice cream cones", cat: "modern", modes: W, regions: ["food"], slots: ["main", "second"], second: { label: "Cone", default: "or" }, vb: [70, 100], draw: (c) => P("M12 42L35 98L58 42Z", c.s, c.st) + PS("ice-cream", () => shape(circle(35, 28, 22) + circle(18, 40, 10) + circle(52, 40, 10)), c.m, c.st) },
  { id: "cactus", name: "Cactus", blazon: "cactus", plural: "cacti", cat: "modern", modes: W, regions: ["nature"], vb: [80, 100], draw: (c) => PS("cactus", () => shape("M30 98V18A10 10 0 0 1 50 18V98Z M31 60H18A10 10 0 0 1 8 50V32A6 6 0 0 1 20 32V48H31Z M49 50H62V24A6 6 0 0 1 74 24V44A10 10 0 0 1 64 58H49Z"), c.m, c.st) },
  { id: "magnifier", name: "Magnifying glass", blazon: "magnifying glass", plural: "magnifying glasses", cat: "modern", modes: W, regions: ["science"], draw: (c) => PS("magnifier", () => sub(uni(circle(40, 40, 34), "M60 68L68 60L96 84A6 6 0 0 1 88 92Z"), circle(40, 40, 25)), c.m, c.st) },
  { id: "smiley-sun", name: "Smiling sun", blazon: "sun with a smile", plural: "suns with a smile", cat: "modern", modes: W, regions: ["nature", "arts"], draw: (c) => P(sunRays(12, 30, 48, false), c.m, c.st) + P(circle(50, 50, 30), c.m, c.st) + P(circle(40, 44, 4) + circle(60, 44, 4), c.k) + `<path d="M36 58Q50 70 64 58" fill="none" stroke="${c.k}" stroke-width="4" stroke-linecap="round"/>` },
  { id: "peace", name: "Peace symbol", blazon: "peace symbol", plural: "peace symbols", cat: "modern", modes: W, regions: ["arts"], draw: (c) => PS("peace", () => uni(sub(circle(50, 50, 46), circle(50, 50, 38)), "M46 10H54V90H46Z", radialU(1, "M46 50H54V90H46Z", 50, 50, 45), radialU(1, "M46 50H54V90H46Z", 50, 50, -45)), c.m, c.st) },

  // ---------------- games: chess pieces and card suits ----------------
  { id: "chess-king", name: "Chess king", blazon: "chess king", plural: "chess kings", cat: "game", modes: F, regions: ["arts", "persia", "s-asia", "*"], vb: [70, 100], draw: (c) => PS("chess-king", () => shape(CHESS_BASE + CHESS_BODY + "M32 1H38V7H44V13H38V19H32V13H26V7H32Z M21 20C28 16 42 16 49 20L45 40H25Z"), c.m, c.st) },
  { id: "chess-queen", name: "Chess queen", blazon: "chess queen", plural: "chess queens", cat: "game", modes: F, regions: ["arts", "persia", "s-asia", "*"], vb: [70, 100], draw: (c) => PS("chess-queen", () => shape(CHESS_BASE + CHESS_BODY + "M12 18L23.5 30L35 12L46.5 30L58 18L50 41H20Z" + circle(12, 16, 4) + circle(23.5, 13, 4) + circle(35, 9, 4.5) + circle(46.5, 13, 4) + circle(58, 16, 4)), c.m, c.st) },
  { id: "chess-bishop", name: "Chess bishop", blazon: "chess bishop", plural: "chess bishops", cat: "game", modes: F, regions: ["arts", "persia", "s-asia", "*"], vb: [70, 100], draw: (c) => PS("chess-bishop", () => sub(uni(shape(CHESS_BASE + CHESS_BODY + "M35 8C49 17 53 31 46 42H24C17 31 21 17 35 8Z" + circle(35, 7, 4.5))), "M37 15L49 28L46 31L34 18Z"), c.m, c.st) },
  { id: "chess-knight", name: "Chess knight", blazon: "chess knight", plural: "chess knights", cat: "game", modes: F, regions: ["arts", "persia", "s-asia", "*"], vb: [70, 100], draw: (c) => PS("chess-knight", () => sub(shape(CHESS_BASE + "M18 79C21 68 30 61 31 53C25 54 20 53 16 52L10 50C5 49 3 44 6 40L22 18C26 13 30 12 34 12L38 3L42 11C53 15 59 29 59 45C59 59 55 69 53 79Z"), circle(31, 24, 2.8)), c.m, c.st) },
  { id: "chess-pawn", name: "Chess pawn", blazon: "chess pawn", plural: "chess pawns", cat: "game", modes: F, regions: ["arts", "persia", "s-asia", "*"], vb: [70, 100], draw: (c) => PS("chess-pawn", () => shape(CHESS_BASE + "M24 46C24 61 22 70 18 79H52C48 70 46 61 46 46Z M19 40H51V47H19Z M30 30H40V41H30Z" + circle(35, 22, 13)), c.m, c.st) },
  { id: "suit-heart", name: "Heart (card suit)", blazon: "heart", plural: "hearts", cat: "game", modes: W, regions: ["arts"], draw: (c) => P("M50 95C38 76 4 58 4 32A23 23 0 0 1 50 24A23 23 0 0 1 96 32C96 58 62 76 50 95Z", c.m, c.st) },
  { id: "suit-diamond", name: "Diamond (card suit)", blazon: "diamond", plural: "diamonds", cat: "game", modes: W, regions: ["arts"], vb: [76, 100], draw: (c) => P("M38 2Q50 30 74 50Q50 70 38 98Q26 70 2 50Q26 30 38 2Z", c.m, c.st) },
  { id: "suit-spade", name: "Spade (card suit)", blazon: "spade", plural: "spades", cat: "game", modes: W, regions: ["arts"], draw: (c) => PS("suit-spade", () => shape("M50 3C62 24 96 40 96 62A22 22 0 0 1 55 72C57 84 62 90 71 97H29C38 90 43 84 45 72A22 22 0 0 1 4 62C4 40 38 24 50 3Z"), c.m, c.st) },
  { id: "suit-club", name: "Club (card suit)", blazon: "club", plural: "clubs", cat: "game", modes: W, regions: ["arts"], draw: (c) => PS("suit-club", () => shape(circle(50, 26, 22) + circle(26, 58, 22) + circle(74, 58, 22) + circle(50, 50, 14) + "M45 56C45 76 40 88 29 97H71C60 88 55 76 55 56Z"), c.m, c.st) },

  // ---------------- modern: national-flag components (original constructions) ----------------
  { id: "star-flag", name: "Five-pointed star (flag)", blazon: "star", plural: "stars", cat: "national", modes: M, regions: ["*"], draw: (c) => P(star(5, 50, 52.5, 50, 0.382), c.m) },
  { id: "star-seven", name: "Seven-pointed star", blazon: "seven-pointed star", plural: "seven-pointed stars", cat: "national", modes: M, regions: ["sea-oceania", "mena"], draw: (c) => P(star(7, 50, 50, 50, 0.44), c.m) },
  { id: "star-fourteen", name: "Fourteen-pointed star", blazon: "fourteen-pointed star", plural: "fourteen-pointed stars", cat: "national", modes: M, regions: ["sea-oceania"], draw: (c) => P(star(14, 50, 50, 50, 0.52), c.m) },
  { id: "crescent-star", name: "Crescent and star", blazon: "crescent and star", plural: "crescents and stars", cat: "national", modes: M, regions: ["mena", "s-asia", "central-asia", "europe"], draw: (c) => P(crescent(40, 50, 40, 32, 0, 10.5), c.m) + P(star(5, 74, 50, 14, 0.382, Math.PI), c.m) },
  { id: "crescent-flag", name: "Crescent (flag)", blazon: "crescent", plural: "crescents", cat: "national", modes: M, regions: ["mena", "central-asia", "s-asia"], draw: (c) => P(crescent(50, 50, 44, 36, 0, 14), c.m) },
  { id: "disc", name: "Disc", blazon: "disc", plural: "discs", cat: "national", modes: M, regions: ["e-asia", "s-asia", "*"], draw: (c) => P(circle(50, 50, 50), c.m) },
  { id: "sun-may", name: "Sun with 32 rays", blazon: "sun of thirty-two rays", plural: "suns", cat: "national", modes: M, regions: ["americas"], slots: ["main", "second"], second: { label: "Outline", default: "#843511" }, draw: (c) => `<g stroke="${c.s}" stroke-width="1">` + P(sunRays(32, 22, 48, true), c.m) + P(circle(50, 50, 21), c.m) + "</g>" },
  { id: "sun-eight", name: "Sun with eight rays", blazon: "sun of eight rays", plural: "suns of eight rays", cat: "national", modes: M, regions: ["sea-oceania"], draw: (c) => {
    let d = circle(50, 50, 18);
    for (let i = 0; i < 8; i++) d += `<path d="M50 50L44 30L50 2L56 30Z" transform="rotate(${i * 45} 50 50)"/><path d="M50 50L47 30L50 10L53 30Z" transform="rotate(${i * 45 - 9} 50 50)"/><path d="M50 50L47 30L50 10L53 30Z" transform="rotate(${i * 45 + 9} 50 50)"/>`;
    return `<g fill="${c.m}">${d.replace(/^M[^<]*/, "")}</g>` + P(circle(50, 50, 18), c.m);
  } },
  { id: "sun-rays-32", name: "Sun with straight rays", blazon: "sun rayonny", plural: "suns rayonny", cat: "national", modes: M, regions: ["central-asia", "s-asia"], draw: (c) => P(sunRays(32, 30, 50, false), c.m) + P(circle(50, 50, 26), c.m) },
  { id: "chakra-24", name: "Wheel of 24 spokes", blazon: "wheel of twenty-four spokes", plural: "wheels of twenty-four spokes", cat: "national", modes: M, regions: ["s-asia"], draw: (c) => P(chakra(24, 48), c.m, "", EO) },
  { id: "maple-o", name: "Eleven-point maple leaf", blazon: "maple leaf", plural: "maple leaves", cat: "national", modes: M, regions: ["americas"], draw: (c) => P(mapleLeaf(), c.m) },
  { id: "star-david", name: "Six-pointed star (interlaced)", blazon: "star of six points voided", plural: "stars of six points voided", cat: "national", modes: M, regions: ["mena"], draw: (c) => {
    const t1 = poly(starPts(3, 50, 50, 48, 48, -Math.PI / 2).filter((_, i) => i % 2 === 0));
    const t2 = poly(starPts(3, 50, 50, 48, 48, Math.PI / 2).filter((_, i) => i % 2 === 0));
    return `<g fill="none" stroke="${c.m}" stroke-width="6.5" stroke-linejoin="miter"><path d="${t1}"/><path d="${t2}"/></g>`;
  } },
  { id: "taegeuk", name: "Red-and-blue taegeuk", blazon: "taegeuk", plural: "taegeuks", cat: "national", modes: M, regions: ["e-asia"], slots: ["main", "second"], second: { label: "Lower half", default: "#0047a0" }, fixed: { m: "#cd2e3a" }, draw: (c) => P("M2 50A48 48 0 0 1 98 50A24 24 0 0 1 50 50A24 24 0 0 0 2 50Z", c.m) + P("M2 50A24 24 0 0 0 50 50A24 24 0 0 1 98 50A48 48 0 0 1 2 50Z", c.s) },
  { id: "trigram", name: "Trigram ☰", blazon: "trigram", plural: "trigrams", cat: "national", modes: M, regions: ["e-asia"], vb: [100, 70], draw: (c) => P("M2 2H98V18H2Z M2 27H98V43H2Z M2 52H98V68H2Z", c.m) },
  { id: "southern-cross", name: "Southern Cross", blazon: "Southern Cross", plural: "Southern Crosses", cat: "national", modes: M, regions: ["sea-oceania", "americas"], draw: (c) => P(star(7, 50, 10, 9, 0.44) + star(7, 22, 46, 9, 0.44) + star(7, 78, 38, 9, 0.44) + star(7, 50, 88, 10, 0.44) + star(5, 62, 58, 5, 0.42), c.m) },
  { id: "union", name: "Union (crosses combined)", blazon: "union", plural: "unions", cat: "national", modes: M, regions: ["sea-oceania", "europe", "caribbean"], vb: [120, 60], slots: ["main", "second"], second: { label: "Crosses", default: "#c8102e" }, fixed: { m: "#012169" }, draw: (c) => `<clipPath id="__P__u"><path d="M0 0H120V60H0Z"/></clipPath><g clip-path="url(#__P__u)"><path d="M0 0H120V60H0Z" fill="${c.m}"/><path d="M0 0L120 60M120 0L0 60" stroke="#ffffff" stroke-width="12"/><path d="M0 0L120 60M120 0L0 60" stroke="${c.s}" stroke-width="4" stroke-dasharray="67 200" stroke-dashoffset="0"/><path d="M60 0V60M0 30H120" stroke="#ffffff" stroke-width="20"/><path d="M60 0V60M0 30H120" stroke="${c.s}" stroke-width="12"/></g>` },
  { id: "triangle", name: "Triangle", blazon: "triangle", plural: "triangles", cat: "national", modes: M, regions: ["*"], vb: [100, 88], draw: (c) => P("M50 2L98 86H2Z", c.m) },
  { id: "kris-o", name: "Ceremonial dagger", blazon: "dagger", plural: "daggers", cat: "national", modes: M, regions: ["mena", "se-asia"], vb: [40, 100], draw: (c) => P("M16 98L14 70H26L24 98Z M6 62H34V70H6Z M14 62C10 50 22 40 16 28C12 18 20 10 20 2C26 14 18 22 24 32C30 44 22 52 26 62Z", c.m) },
];

// rotate helper used by a few draw functions above
void rotatePts;

export function originalById(id) {
  return ORIGINAL_CHARGES.find((c) => c.id === id);
}
