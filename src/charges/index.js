// Charge registry: original drawings plus Wikimedia Commons charges listed in the manifest written by
// tools/commons-fetch.mjs. Commons SVG templates load lazily from public/charges/commons/.
import { ORIGINAL_CHARGES } from "./original.js";
import commonsManifest from "../data/commons-manifest.json";
import commonsSources from "../../tools/commons-sources.json";

const registry = new Map();
for (const c of ORIGINAL_CHARGES) {
  if (c.hidden) continue;
  registry.set(c.id, { slots: ["main"], vb: [100, 100], ...c, source: { kind: "original" } });
}
for (const c of commonsManifest) registry.set(c.id, { ...c, vb: c.vb || [100, 100] });

// Commons charges that are curated but not downloaded yet (see README → "Commons artwork").
export const PENDING_COMMONS = commonsSources.charges.filter((c) => !registry.has(c.id));

export const CATEGORIES = {
  beast: "Beasts", bird: "Birds", monster: "Monsters", fish: "Sea creatures", plant: "Plants", celestial: "Celestial",
  geometric: "Geometric", cross: "Crosses", object: "Objects", building: "Buildings", weapon: "Weapons & tools",
  symbol: "Symbols", modern: "Modern", national: "Flag emblems",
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
  const want = [...new Set(ids)].filter((id) => registry.get(id)?.source?.kind === "commons" && !templates.has(id));
  return Promise.all(want.map((id) => {
    if (!pending.has(id)) {
      pending.set(id, fetch(new URL(`charges/commons/${id}.svg`, base)).then((r) => (r.ok ? r.text() : null)).then((t) => {
        if (t) templates.set(id, t);
        pending.delete(id);
      }).catch(() => pending.delete(id)));
    }
    return pending.get(id);
  }));
}

export function sourceCredit(c) {
  if (!c?.source || c.source.kind !== "commons") return null;
  return { name: c.name, file: c.source.file, author: c.source.author, license: c.source.license, licenseUrl: c.source.licenseUrl, descUrl: c.source.descUrl };
}
