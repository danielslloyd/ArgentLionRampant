#!/usr/bin/env node
// Download the curated Heraldicon charges, make them recolourable and write the manifest.
//
//   npm run assets:heraldicon            fetch anything missing, then rebuild the manifest
//   npm run assets:heraldicon -- --only hd-anchor-fouled,hd-ash-tree
//   npm run assets:heraldicon -- --offline   rebuild from .cache/heraldicon only
//
// Each charge's licence, uploader and original source come from Heraldicon's API. Only CC BY,
// CC BY-SA and public-domain charges are kept (a derivative also needs a free source licence).
// Heraldicon says what every colour in a charge is (primary, outline, armed, ...), so the colours
// are mapped from those roles instead of guessed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { processSvg } from "./svg-recolor.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = path.join(ROOT, "tools/heraldicon-sources.json");
const CACHE = path.join(ROOT, ".cache/heraldicon");
const OUT_DIR = path.join(ROOT, "public/charges/heraldicon");
const MANIFEST = path.join(ROOT, "src/data/heraldicon-manifest.json");
const META = path.join(ROOT, "tools/heraldicon-meta.json");
const API = "https://heraldicon.org/api";
const DELAY = Number(process.env.HERALDICON_DELAY_MS || 400);
const UA = "ArgentLionRampant/0.1 (heraldry editor asset fetch)";

const args = process.argv.slice(2);
const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(",")) : null;
const offline = args.includes("--offline");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- minimal transit+json decoder (maps, keywords, cache refs, tagged values) ----
export function transitDecode(text) {
  const cache = [];
  const B = 44;
  const idx = (s) => (s.length === 2 ? s.charCodeAt(1) - 48 : (s.charCodeAt(1) - 48) * B + (s.charCodeAt(2) - 48));
  const str = (s, asKey) => {
    if (s.length > 1 && s[0] === "^" && s !== "^ ") return cache[idx(s)];
    let v = s;
    if (s.startsWith("~:") || s.startsWith("~$")) v = s.slice(2);
    else if (s.startsWith("~~") || s.startsWith("~^")) v = s.slice(1);
    else if (s.startsWith("~#")) v = { __tag: s.slice(2) };
    if (s.length > 3 && (asKey || s.startsWith("~:") || s.startsWith("~$") || s.startsWith("~#"))) {
      if (cache.length === B * B) cache.length = 0;
      cache.push(v);
    }
    return v;
  };
  const dec = (x, asKey) => {
    if (typeof x === "string") return str(x, asKey);
    if (!Array.isArray(x)) return x;
    if (x[0] === "^ ") {
      const o = {};
      for (let i = 1; i < x.length; i += 2) {
        const k = dec(x[i], true);
        o[typeof k === "object" ? JSON.stringify(k) : k] = dec(x[i + 1]);
      }
      return o;
    }
    if (x.length === 2 && typeof x[0] === "string") {
      const head = dec(x[0]);
      if (head && head.__tag) return dec(x[1]);
      return [head, dec(x[1])];
    }
    return x.map((y) => dec(y));
  };
  return dec(JSON.parse(text));
}

export async function request(url, init = {}) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { ...init, headers: { "user-agent": UA, ...(init.headers || {}) } });
    if (res.ok) return res.text();
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 4000 * (attempt + 1);
      console.warn(`  ${res.status}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Gave up on ${url}`);
}

export async function fetchCharge(id) {
  const body = JSON.stringify(["^ ", "~:call", "~:fetch-charge", "~:data", ["^ ", "~:id", id, "~:version", null]]);
  const text = await request(API, { method: "POST", headers: { "content-type": "application/transit+json", accept: "application/transit+json" }, body });
  const res = text && transitDecode(text);
  if (!res?.success) throw new Error(res?.error?.message || "no data");
  const c = res.success;
  return { id: c.id, name: c.name, username: c.username, version: c.version, attribution: c.attribution || {}, colours: c.data?.colours || {}, svgUrl: c.data?.["svg-data-url"] };
}

// ---- licences ----
const FREE = { "public-domain": "Public domain", "cc-attribution": "CC BY", "cc-attribution-share-alike": "CC BY-SA" };
const ver = (v) => { const n = String(v || "v4").replace(/^v/, "").replace(/[-_]/g, "."); return n.includes(".") ? n : n + ".0"; };
function licence(kind, version) {
  if (kind === "public-domain") return { license: "Public domain", licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/" };
  const v = ver(version);
  const slug = kind === "cc-attribution" ? "by" : "by-sa";
  return { license: `${FREE[kind]} ${v}`, licenseUrl: `https://creativecommons.org/licenses/${slug}/${v}/` };
}
export function isFree(a) {
  if (!FREE[a.license]) return false;
  return a.nature !== "derivative" || !a["source-license"] || !!FREE[a["source-license"]];
}

// ---- colour roles -> app placeholders ----
// A role is a keyword ("primary", "outline", "keep", "armed", ...) or [role, qualifier] where the
// qualifier is a shading such as "shadow-40" or "highlight-10". "shadow"/"highlight" on their own are
// translucent overlays and "layer-separator" marks the part hidden behind a shield; Heraldicon drops
// all three when it draws a charge flat, and so do we.
export function placeholderFor(role) {
  const [kind, qual] = Array.isArray(role) ? role : [role, null];
  if (kind === "keep") return "keep";
  if (kind === "outline") return "__INK__";
  if (kind === "shadow" || kind === "highlight" || kind === "layer-separator") return "none";
  const dark = /^shadow-(\d+)/.exec(qual || "");
  // Heraldicon paints secondary and tertiary like primary unless a tincture is chosen for them
  if (kind === "primary" || kind === "secondary" || kind === "tertiary") return dark && Number(dark[1]) >= 25 ? "__SHADE__" : "__MAIN__";
  return "__SECOND__"; // details: armed, langued, crowned, attired, leaved, ...
}

function credit(m) {
  const a = m.attribution;
  const by = `${m.username} on Heraldicon`;
  if (a.nature === "derivative" && (a["source-creator-name"] || a["source-name"])) {
    return `${by}, after ${a["source-creator-name"] || "unknown"}${a["source-name"] ? ` ("${a["source-name"]}")` : ""}`;
  }
  return by;
}

async function main() {
  const { charges } = JSON.parse(fs.readFileSync(SOURCES, "utf8"));
  const meta = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, "utf8")) : {};
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifest = [];
  let fetched = 0, failed = 0, skipped = 0;
  for (const c of charges) {
    if (only && !only.has(c.id)) continue;
    try {
      if (!meta[c.heraldicon] && !offline) {
        meta[c.heraldicon] = await fetchCharge(c.heraldicon);
        await sleep(DELAY);
      }
      const m = meta[c.heraldicon];
      if (!m) continue;
      if (!isFree(m.attribution)) { console.warn(`- ${c.id}: licence ${m.attribution.license || "none"} is not free, skipped`); skipped++; continue; }
      const cached = path.join(CACHE, c.heraldicon.replace(":", "_") + ".svg");
      if (!fs.existsSync(cached)) {
        if (offline) continue;
        process.stdout.write(`↓ ${c.id} … `);
        const svg = await request(m.svgUrl);
        await sleep(DELAY);
        if (!svg || !svg.includes("<svg")) { console.log("not an SVG, skipped"); failed++; continue; }
        fs.writeFileSync(cached, svg);
        fetched++;
        console.log("ok");
      }
      const roles = Object.fromEntries(Object.entries(m.colours).map(([hex, role]) => [hex, placeholderFor(role)]));
      const out = processSvg(fs.readFileSync(cached, "utf8"), { roles });
      // a few uploads have no viewBox or lots of empty canvas: sources.json can give a tight one
      if (c.viewBox) {
        out.svg = out.svg.replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\sviewBox="[^"]*"/, "").replace(/^<svg/, `<svg viewBox="${c.viewBox}"`));
        const n = c.viewBox.split(/\s+/).map(Number);
        out.vb = [n[2], n[3]];
      }
      fs.writeFileSync(path.join(OUT_DIR, c.id + ".svg"), out.svg);
      const a = m.attribution;
      manifest.push({
        id: c.id, name: c.name, blazon: c.blazon, plural: c.plural, cat: c.cat, modes: c.modes, regions: c.regions,
        slots: out.hasSecond ? ["main", "second"] : ["main"], vb: out.vb,
        source: {
          kind: "heraldicon", path: `charges/heraldicon/${c.id}.svg`,
          file: m.name, author: credit(m), uploader: m.username,
          descUrl: `https://heraldicon.org/charges/${c.heraldicon.replace("charge:", "")}/${m.version}`,
          ...licence(a.license, a["license-version"]),
          nature: a.nature === "derivative" ? "derivative" : "own work",
          ...(a.nature === "derivative" ? {
            sourceName: a["source-name"] || "", sourceLink: a["source-link"] || "",
            sourceCreator: a["source-creator-name"] || "", sourceCreatorLink: a["source-creator-link"] || "",
            sourceLicense: a["source-license"] ? licence(a["source-license"], a["source-license-version"]).license : "",
          } : {}),
        },
      });
    } catch (err) {
      failed++;
      console.warn(`! ${c.id}: ${err.message}`);
    }
  }
  fs.writeFileSync(META, JSON.stringify(meta, null, 1));
  if (!only) fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
  else {
    const prev = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : [];
    const ids = new Set(manifest.map((m) => m.id));
    fs.writeFileSync(MANIFEST, JSON.stringify([...prev.filter((m) => !ids.has(m.id)), ...manifest], null, 1));
  }
  console.log(`\n${manifest.length} charges in manifest, ${fetched} downloaded, ${skipped} skipped (licence), ${failed} failed.`);
  console.log("Run `npm run assets:credits` to refresh CREDITS.md.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((e) => { console.error(e); process.exit(1); });
