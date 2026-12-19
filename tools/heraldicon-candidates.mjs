#!/usr/bin/env node
// List Heraldicon charges worth adding: the most-favourited public charges not already in
// tools/heraldicon-sources.json, with their licence, type and colour roles, for curating by hand.
//
//   node tools/heraldicon-candidates.mjs [count=800]     writes tools/heraldicon-candidates.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transitDecode, fetchCharge, isFree, request } from "./heraldicon-fetch.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const count = Number(process.argv[2] || 800);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const have = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "tools/heraldicon-sources.json"), "utf8")).charges.map((c) => c.heraldicon));
const body = JSON.stringify(["^ ", "~:call", "~:fetch-charges-list", "~:data", ["^ "]]);
const list = transitDecode(await request("https://heraldicon.org/api", { method: "POST", headers: { "content-type": "application/transit+json", accept: "application/transit+json" }, body })).success.items;
const top = list.filter((c) => !have.has(c.id)).sort((a, b) => (b["favorite-count"] || 0) - (a["favorite-count"] || 0)).slice(0, count);
const out = [];
for (const [i, c] of top.entries()) {
  try {
    const m = await fetchCharge(c.id);
    const roles = [...new Set(Object.values(m.colours).flat().filter((r) => typeof r === "string" && !/^(shadow|highlight)-/.test(r)))];
    out.push({ id: c.id, fav: c["favorite-count"], name: c.name, type: c.data?.["charge-type"] || "", attitude: c.data?.attitude || "", attributes: Object.keys(c.data?.attributes || {}), landscape: !!c.data?.["landscape?"], free: isFree(m.attribution), license: m.attribution.license || "none", nature: m.attribution.nature || "", roles });
  } catch (e) { console.warn(`! ${c.id}: ${e.message}`); }
  if (i % 50 === 0) console.log(`${i}/${top.length}`);
  await sleep(300);
}
fs.writeFileSync(path.join(ROOT, "tools/heraldicon-candidates.json"), JSON.stringify(out, null, 0).replace(/\},\{/g, "},\n{"));
console.log(`${out.length} candidates, ${out.filter((c) => c.free).length} with a free licence.`);
