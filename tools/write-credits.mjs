#!/usr/bin/env node
// Write CREDITS.md from the curated Commons list and its licence metadata.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { charges } = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/commons-sources.json"), "utf8"));
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/commons-meta.json"), "utf8"));
const art = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/art-charges.json"), "utf8"));
const hdPath = path.join(ROOT, "src/data/heraldicon-manifest.json");
const heraldicon = fs.existsSync(hdPath) ? JSON.parse(fs.readFileSync(hdPath, "utf8")) : [];
const manifest = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/commons-manifest.json"), "utf8")).map((m) => m.id));

const RANK = [/^public domain|^pdm|^cc0/i, /^cc by \d/i, /^cc by-sa/i, /gfdl/i];
const pick = (m) => {
  const lic = (m?.licenses || []).map((l, i) => ({ l: l === "PDM" ? "Public domain" : l, link: m.links?.[i] || "" }));
  for (const re of RANK) { const hit = lic.find((x) => re.test(x.l)); if (hit) return hit; }
  return lic[0] || { l: "unknown", link: "" };
};
const esc = (s) => String(s || "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

const rows = charges.map((c) => {
  const m = meta[c.file];
  const { l, link } = pick(m);
  const url = "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(c.file.replace(/ /g, "_"));
  return `| ${esc(c.name)} | [${esc(c.file)}](${url}) | ${esc(m?.author || "unknown").slice(0, 90)} | ${link ? `[${esc(l)}](${link})` : esc(l)} | ${manifest.has(c.id) ? "yes" : "not yet"} |`;
});
const hdRows = heraldicon.map((c) => {
  const s = c.source;
  const basedOn = s.nature === "derivative" ? `${esc(s.sourceCreator || "unknown")}${s.sourceName ? `, ${s.sourceLink ? `[${esc(s.sourceName)}](${s.sourceLink})` : esc(s.sourceName)}` : ""}${s.sourceLicense ? ` (${esc(s.sourceLicense)})` : ""}` : "own work";
  return `| ${esc(c.name)} | [${esc(s.file)}](${s.descUrl}) | ${esc(s.uploader)} | ${basedOn} | [${esc(s.license)}](${s.licenseUrl}) |`;
});
const hdCounts = heraldicon.reduce((acc, c) => { const k = c.source.license.replace(/ \d.*$/, ""); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
const counts = charges.reduce((acc, c) => { const k = pick(meta[c.file]).l.replace(/ \d.*$/, ""); acc[k] = (acc[k] || 0) + 1; return acc; }, {});

const md = `# Credits

## Code and original artwork

All code, the heraldic geometry (field divisions, ordinaries, lines of partition, furs) and every
charge whose source is "original" in the app were written or drawn for this project and are
released under the MIT licence (see \`LICENSE\`).

## Libraries

- [Clipper](https://sourceforge.net/projects/jsclipper/) (\`clipper-lib\`, Angus Johnson and Timo Kähkönen, Boost Software License 1.0) offsets shield and flag outlines for bordures and orles.

## Other charge artwork

${art.map((c) => `- ${c.name} (\`public/${c.source.path}\`): ${c.source.author}.`).join("\n")}

## Wikimedia Commons charges

The charges below are curated from Wikimedia Commons, mostly from the *Coa Illustration* series
(many redrawn from A. C. Fox-Davies, *A Complete Guide to Heraldry*, 1909) and the French
*Meuble héraldique* series. Each keeps its own licence. When a design uses a CC BY or CC BY-SA
charge, credit the author; CC BY-SA charges keep that licence in designs you share. The app puts these
credits in exported SVG metadata, in the flag-sheet ZIP and in the Credits dialog.

Licence mix: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ")}.

"In build" says whether the recoloured SVG is present in \`public/charges/commons/\` (run
\`npm run assets:commons\`).

| Charge | Commons file | Author | Licence | In build |
|---|---|---|---|---|
${rows.join("\n")}
${heraldicon.length ? `
## Heraldicon charges

The charges below come from [Heraldicon](https://heraldicon.org/charges/), picked from its most-favourited
public charges whose licence allows reuse (CC BY, CC BY-SA or public domain; non-commercial ones are
left out). Each keeps the licence its uploader chose. "Based on" names the earlier work a derivative
charge was drawn from. As with the Commons charges, the app puts these credits in exported SVG
metadata and in the Credits dialog. The list is in \`tools/heraldicon-sources.json\`; run
\`npm run assets:heraldicon\` to fetch it again.

Licence mix: ${Object.entries(hdCounts).map(([k, v]) => `${v} ${k}`).join(", ")}.

| Charge | Heraldicon charge | Uploader | Based on | Licence |
|---|---|---|---|---|
${hdRows.join("\n")}
` : ""}`;
fs.writeFileSync(path.join(ROOT, "CREDITS.md"), md);
console.log(`CREDITS.md written (${charges.length} Commons charges, ${heraldicon.length} Heraldicon charges).`);
