// Charge registry: original drawings, Wikimedia Commons charges listed in the manifest written by
// tools/commons-fetch.mjs, Heraldicon charges from tools/heraldicon-fetch.mjs, and other contributed
// artwork listed in src/data/art-charges.json. SVG templates load lazily: Commons ones from
// public/charges/commons/, others from their source.path.
import { ORIGINAL_CHARGES } from "./original.js";
import commonsManifest from "../data/commons-manifest.json";
import artCharges from "../data/art-charges.json";
import heraldiconManifest from "../data/heraldicon-manifest.json";
import commonsSources from "../../tools/commons-sources.json";

const registry = new Map();
for (const c of ORIGINAL_CHARGES) {
  if (c.hidden) continue;
  registry.set(c.id, { slots: ["main"], vb: [100, 100], ...c, source: { kind: "original" } });
}
for (const c of commonsManifest) registry.set(c.id, { ...c, vb: c.vb || [100, 100] });
for (const c of heraldiconManifest) registry.set(c.id, { ...c, vb: c.vb || [100, 100] });
for (const c of artCharges) registry.set(c.id, { ...c, vb: c.vb || [100, 100] });

// True for charges drawn from a recoloured SVG template (Commons, Heraldicon or contributed art)
// rather than code.
export function isTemplated(c) {
  const k = c?.source?.kind;
  return k === "commons" || k === "heraldicon" || k === "art";
}

// Commons charges that are curated but not downloaded yet (see README → "Commons artwork").
export const PENDING_COMMONS = commonsSources.charges.filter((c) => !registry.has(c.id));

export const CATEGORIES = {
  beast: "Beasts", bird: "Birds", monster: "Monsters", fish: "Sea creatures", plant: "Plants", celestial: "Celestial",
  geometric: "Geometric", cross: "Crosses", object: "Objects", building: "Buildings", weapon: "Weapons & tools",
  symbol: "Symbols", game: "Games", modern: "Modern", national: "Flag emblems",
};

export function getCharge(id) {
  return registry.get(id) || null;
}

export function allCharges() {
  return [...registry.values()];
}

export function chargesFor(mode) {
  return allCharges().filter((c) => (c.modes || []).includes(mode));
}

// ---- Commons template loading ----
const templates = new Map(); // id -> svg text
const pending = new Map();

export function templateFor(id) {
  return templates.get(id) || null;
}

export function setTemplate(id, text) {
  templates.set(id, text);
}

export function ensureLoaded(ids, base = typeof document !== "undefined" ? document.baseURI : "") {
  const want = [...new Set(ids)].filter((id) => isTemplated(registry.get(id)) && !templates.has(id));
  return Promise.all(want.map((id) => {
    if (!pending.has(id)) {
      pending.set(id, fetch(new URL(registry.get(id).source.path || `charges/commons/${id}.svg`, base)).then((r) => (r.ok ? r.text() : null)).then((t) => {
        if (t) templates.set(id, t);
        pending.delete(id);
      }).catch(() => pending.delete(id)));
    }
    return pending.get(id);
  }));
}

export function sourceCredit(c) {
  if (!isTemplated(c)) return null;
  const s = c.source;
  return { kind: s.kind, name: c.name, file: s.file, author: s.author, license: s.license, licenseUrl: s.licenseUrl, descUrl: s.descUrl, sourceLink: s.sourceLink, sourceLicense: s.sourceLicense };
}
