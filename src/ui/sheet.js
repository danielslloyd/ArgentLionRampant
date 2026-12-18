// Flag sheet: a grid of generated designs; open one in the editor or download them all as a ZIP.
import JSZip from "jszip";
import { el, dialog, download, select, toast } from "./dom.js";
import { randomDoc } from "../random.js";
import { renderDoc } from "../render/svg.js";
import { blazon } from "../blazon.js";
import { ensureLoaded } from "../charges/index.js";
import { REGIONS } from "../regions.js";
import { MODES, MODE_ORDER } from "../modes.js";
import { COLOUR_SCHEMES, SCHEME_MODES, DEFAULT_SCHEME } from "../palettes.js";
import { pngBlob, slug, creditText } from "./exporting.js";

export function openSheet({ mode, region, colours, onOpen }) {
  const schemes = { ...DEFAULT_SCHEME, ...colours };
  let count = 12, seed = Date.now() % 1e9, docs = [];
  let m = mode, reg = region || "any";
  const grid = el("div", { class: "sheet-grid" });
  async function build() {
    docs = Array.from({ length: count }, (_, i) => randomDoc(m, reg, seed + i * 7919, { colours: schemes[m] }));
    await ensureLoaded(docs.flatMap((d) => d.layers.map((l) => l.charge).filter(Boolean)));
    grid.replaceChildren(...docs.map((d, i) => el("button", { class: "sheet-cell", type: "button", title: "Open in editor", onclick: () => { onOpen(d); dlg.close(); } },
      el("span", { html: renderDoc(d, { idPrefix: `sh${i}-` }) }), el("p", { text: blazon(d) }))));
  }
  const modeSel = select(MODE_ORDER.map((k) => [k, MODES[k].label]), m, (v) => { m = v; reg = "any"; regionSel.replaceWith(regionSel = mkRegion()); coloursSel.replaceWith(coloursSel = mkColours()); build(); }, { "aria-label": "Mode" });
  const mkRegion = () => select([["any", "Any region"], ...Object.entries(REGIONS[m]?.list || {}).map(([k, v]) => [k, v.label])], reg, (v) => { reg = v; build(); }, { "aria-label": "Region" });
  let regionSel = mkRegion();
  const mkColours = () => SCHEME_MODES.includes(m)
    ? select(Object.entries(COLOUR_SCHEMES).map(([k, v]) => [k, v.label]), schemes[m], (v) => { schemes[m] = v; build(); }, { "aria-label": "Colours" })
    : el("span", { hidden: true });
  let coloursSel = mkColours();
  const countSel = select([[12, "12 designs"], [24, "24 designs"], [48, "48 designs"]], count, (v) => { count = +v; build(); }, { "aria-label": "How many" });
  const tools = [modeSel, regionSel, coloursSel, countSel, el("button", { class: "btn", onclick: () => { seed = (seed + 104729) % 1e9; build(); } }, "↻ Regenerate")];
  const dlg = dialog({
    title: "Flag sheet",
    body: { node: el("div", {}, el("p", { class: "hint", text: "Click a design to open it in the editor." }), el("div", { style: { height: "8px" } }), grid), tools },
    footer: (close) => [
      el("button", { class: "btn", onclick: close }, "Close"),
      el("button", { class: "btn primary", onclick: async (e) => {
        e.target.disabled = true; e.target.textContent = "Building ZIP…";
        const zip = new JSZip();
        const credits = new Set();
        for (let i = 0; i < docs.length; i++) {
          zip.file(`${String(i + 1).padStart(2, "0")}-${slug(docs[i])}.png`, await pngBlob(docs[i], 512));
          const c = creditText(docs[i]);
          if (c) credits.add(c);
        }
        zip.file("blazons.txt", docs.map((d, i) => `${i + 1}. ${blazon(d)}`).join("\n") + (credits.size ? "\n\n" + [...credits].join("\n") : ""));
        download(await zip.generateAsync({ type: "blob" }), `flag-sheet-${m}.zip`);
        e.target.disabled = false; e.target.textContent = "Download ZIP";
        toast("ZIP downloaded");
      } }, "Download ZIP"),
    ],
  });
  build();
}
