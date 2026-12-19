// Charge picker: search, category and region filters, previews and credits.
import { el, dialog } from "./dom.js";
import { chargesFor, CATEGORIES, ensureLoaded, PENDING_COMMONS, getCharge } from "../charges/index.js";
import { chargePreview } from "../render/svg.js";
import { REGIONS, regionWeight } from "../regions.js";
import { MODES } from "../modes.js";

export function openChargePicker({ mode, region, tincture = "argent", rendition, onPick }) {
  let q = "", cat = "all", reg = region && region !== "any" ? region : "any";
  const all = chargesFor(mode);
  const grid = el("div", { class: "charge-grid" });
  const search = el("input", { type: "search", placeholder: "Search charges (lion, star, rocket…)", "aria-label": "Search charges", oninput: (e) => { q = e.target.value.toLowerCase(); draw(); } });
  const cats = ["all", ...Object.keys(CATEGORIES).filter((k) => all.some((c) => c.cat === k))];
  const catSel = el("select", { class: "sel", "aria-label": "Category", onchange: (e) => { cat = e.target.value; draw(); } }, cats.map((k) => el("option", { value: k }, k === "all" ? "All categories" : CATEGORIES[k])));
  const regs = REGIONS[mode]?.list || {};
  const regSel = el("select", { class: "sel", "aria-label": REGIONS[mode]?.label || "Region", onchange: (e) => { reg = e.target.value; draw(); } },
    el("option", { value: "any" }, `Any ${REGIONS[mode]?.label.toLowerCase() || "region"}`),
    Object.entries(regs).map(([k, v]) => el("option", { value: k, selected: k === reg }, v.label)));

  const pendingCount = PENDING_COMMONS.filter((c) => c.modes.includes(mode)).length;
  const notice = pendingCount ? el("p", { class: "notice", html: `${pendingCount} Wikimedia Commons charges for ${MODES[mode].label} (lions, eagles, griffins…) aren't downloaded in this build yet. Run <code>npm run assets:commons</code>, then reload.` }) : null;

  function draw() {
    let list = all.filter((c) => (cat === "all" || c.cat === cat) && (!q || `${c.name} ${c.blazon} ${c.cat} ${(c.regions || []).join(" ")}`.toLowerCase().includes(q)));
    if (reg !== "any") list = list.map((c) => [c, regionWeight(c, reg)]).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).map(([c]) => c);
    else list.sort((a, b) => (a.cat || "").localeCompare(b.cat || "") || a.name.localeCompare(b.name));
    grid.replaceChildren();
    let lastCat = null;
    for (const c of list) {
      if (reg === "any" && c.cat !== lastCat) { grid.append(el("h4", { class: "charge-group-h", text: CATEGORIES[c.cat] || c.cat })); lastCat = c.cat; }
      const tagged = reg !== "any" && (c.regions || []).includes(reg);
      const k = c.source?.kind;
      const credit = k === "commons" ? `${c.source.author || "Wikimedia Commons"} · ${c.source.license}` : k === "heraldicon" ? `${c.source.author} · ${c.source.license}` : k === "art" ? `Artwork ${c.source.author}` : "Original drawing (MIT)";
      grid.append(el("button", {
        class: "charge-card", type: "button", title: `${c.name}\n${credit}`,
        onclick: () => { onPick(c.id); d.close(); },
      }, el("span", { class: "src", text: k === "commons" ? "WC" : k === "heraldicon" ? "HD" : k === "art" ? "Art" : "" }), el("span", { html: chargePreview(c.id, tincture, null, rendition) }), el("span", { text: c.name + (tagged ? " ●" : "") })));
    }
    if (!list.length) grid.append(el("p", { class: "empty", text: "No charges match. Try another word or category." }));
  }
  const tools = el("div", { class: "picker-tools" }, search, catSel, regSel);
  const body = el("div", { style: { display: "grid", gap: "10px" } }, tools, notice, grid);
  const d = dialog({ title: `Choose a charge · ${MODES[mode].label}`, body });
  draw();
  ensureLoaded(all.map((c) => c.id)).then(draw);
  setTimeout(() => search.focus(), 30);
  return d;
}

export { getCharge };
