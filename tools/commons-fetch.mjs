#!/usr/bin/env node
// Download the curated Wikimedia Commons charges, make them recolourable and write the manifest.
//
//   npm run assets:commons            fetch anything missing, then rebuild the manifest
//   npm run assets:commons -- --only lion-rampant,eagle-displayed
//   COMMONS_CONTACT="you@example.org" npm run assets:commons   (recommended by Wikimedia's UA policy)
//
// Files are cached in .cache/commons/ so re-runs are cheap. Requests are sequential with a delay and
// honour Retry-After, per https://meta.wikimedia.org/wiki/User-Agent_policy.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { processSvg } from "./svg-recolor.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = path.join(ROOT, "tools/commons-sources.json");
const META = path.join(ROOT, "tools/commons-meta.json");
const CACHE = path.join(ROOT, ".cache/commons");
const OUT_DIR = path.join(ROOT, "public/charges/commons");
const MANIFEST = path.join(ROOT, "src/data/commons-manifest.json");
const DELAY = Number(process.env.COMMONS_DELAY_MS || 1500);

const contact = process.env.COMMONS_CONTACT ? `; ${process.env.COMMONS_CONTACT}` : "";
const UA = `ArgentLionRampant/0.1 (heraldry editor asset fetch${contact})`;

const args = process.argv.slice(2);
const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(",")) : null;
const offline = args.includes("--offline"); // rebuild manifest from cache only

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, { binary = false } = {}) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "user-agent": UA, "api-user-agent": UA } });
    if (res.ok) return binary ? Buffer.from(await res.arrayBuffer()) : res.text();
    if (res.status === 404) return null;
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 5000 * (attempt + 1);
      console.warn(`  ${res.status} — waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Gave up on ${url} (rate limited). Try again later or set COMMONS_DELAY_MS higher.`);
}

const decode = (s) => s.replace(/<[^>]+>/g, "").replace(/&#95;/g, "_").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

async function describe(file) {
  const page = await get("https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file.replace(/ /g, "_")));
  if (!page) return null;
  const all = (cls) => [...page.matchAll(new RegExp(`class="licensetpl(?:_|&#95;)${cls}"[^>]*>(.*?)</span>`, "gs"))].map((m) => decode(m[1]));
  const aut = page.match(/id="fileinfotpl(?:_|&#95;)aut"[^>]*>.*?<\/td>\s*<td[^>]*>(.*?)<\/td>/s);
  return { licenses: all("short"), links: all("link"), author: aut ? decode(aut[1]).slice(0, 300) : "" };
}

function originalUrl(file) {
  const name = file.replace(/ /g, "_");
  const h = crypto.createHash("md5").update(name).digest("hex");
  return `https://upload.wikimedia.org/wikipedia/commons/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(name)}`;
}

// Prefer the most permissive of several offered licences.
const RANK = [/^public domain|^pdm|^cc0/i, /^cc by \d/i, /^cc by-sa/i, /gfdl/i];
function pickLicense(m) {
  const lic = (m.licenses || []).map((l, i) => ({ l, link: m.links?.[i] || m.links?.[0] || "" }));
  for (const re of RANK) {
    const hit = lic.find((x) => re.test(x.l));
    if (hit) return { license: hit.l === "PDM" ? "Public domain" : hit.l, licenseUrl: hit.link };
  }
  return { license: lic[0]?.l || "unknown", licenseUrl: lic[0]?.link || "" };
}

async function main() {
  const { charges } = JSON.parse(fs.readFileSync(SOURCES, "utf8"));
  const meta = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, "utf8")) : {};
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifest = [];
  let fetched = 0, failed = 0;
  for (const c of charges) {
    if (only && !only.has(c.id)) continue;
    try {
      if (!meta[c.file]?.licenses?.length && !offline) {
        const d = await describe(c.file);
        await sleep(DELAY);
        if (!d) { console.warn(`! ${c.id}: ${c.file} not found on Commons`); failed++; continue; }
        meta[c.file] = { ...d, url: originalUrl(c.file) };
      }
      const cached = path.join(CACHE, c.id + ".svg");
      if (!fs.existsSync(cached)) {
        if (offline) continue;
        process.stdout.write(`↓ ${c.id} … `);
        const svg = await get(meta[c.file]?.url || originalUrl(c.file));
        await sleep(DELAY);
        if (!svg || !svg.includes("<svg")) { console.log("not an SVG, skipped"); failed++; continue; }
        fs.writeFileSync(cached, svg);
        fetched++;
        console.log("ok");
      }
      const raw = fs.readFileSync(cached, "utf8");
      const out = processSvg(raw, { second: c.second });
      fs.writeFileSync(path.join(OUT_DIR, c.id + ".svg"), out.svg);
      const m = meta[c.file] || {};
      manifest.push({
        id: c.id, name: c.name, blazon: c.blazon, plural: c.plural, cat: c.cat, modes: c.modes, regions: c.regions,
        slots: out.hasSecond ? ["main", "second"] : ["main"], vb: out.vb,
        source: {
          kind: "commons", file: c.file, author: m.author || "unknown",
          descUrl: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(c.file.replace(/ /g, "_")),
          ...pickLicense(m),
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
  console.log(`\n${manifest.length} charges in manifest, ${fetched} downloaded, ${failed} failed.`);
  console.log("Run `npm run assets:credits` to refresh CREDITS.md.");
}

main().catch((e) => { console.error(e); process.exit(1); });
