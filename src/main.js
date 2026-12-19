import "./styles.css";
import { el, select, toast, dialog } from "./ui/dom.js";
import { state, subscribe, change, replaceDoc, undo, redo, selectLayer, setView } from "./ui/store.js";
import { tincturePicker } from "./ui/tincture.js";
import { openChargePicker } from "./ui/picker.js";
import { openSheet } from "./ui/sheet.js";
import { openCredits } from "./ui/credits.js";
import { exportSvg, exportPng, exportJson, exportColoringSheet } from "./ui/exporting.js";
import { encodeParams, decodeParams, decodeDoc, codeFromHash, shareUrl } from "./share.js";
import { renderDoc, layout, chargePreview, ordinaryPreview, swatchSvg } from "./render/svg.js";
import { ClothView, CLOTH_RENDERERS, hangFor } from "./render/cloth.js";
import { blazon, blazonSegments } from "./blazon.js";
import { setTinctureRef } from "./colours.js";
import { checkTinctures } from "./rules.js";
import { randomDoc } from "./random.js";
import { COLOUR_SCHEMES, SCHEME_MODES, DEFAULT_SCHEME } from "./palettes.js";
import { createDoc, ordinaryLayer, chargeLayer, normalizeDoc, geometryContext } from "./model.js";
import { MODES, MODE_ORDER } from "./modes.js";
import { REGIONS } from "./regions.js";
import { SHAPES, RATIOS, isShield } from "./geometry/shapes.js";
import { DIVISIONS, divisionSlots } from "./geometry/divisions.js";
import { ORDINARIES } from "./geometry/ordinaries.js";
import { LINES } from "./geometry/lines.js";
import { ARRANGEMENTS, PAIRINGS, facingRotation, formationApplies } from "./geometry/arrange.js";

// Charges set round a ring or along the edge, which can be turned to face in or out.
function ringed(d, l) {
  if (l.placement?.startsWith("on:")) return ["bordure", "orle"].includes(d.layers.find((o) => o.id === l.placement.slice(3))?.type);
  return ["in-orle", "in-annulo"].includes(l.arrangement);
}
// Arrangements whose pattern the Reverse checkbox turns over (rings are handled by ringed()).
const REVERSIBLE = new Set(["auto", "rows", "grid", "in-chevron"]);
import { getCharge, ensureLoaded, chargesFor, isTemplated } from "./charges/index.js";
import { isHex, tinctureName } from "./tinctures.js";

const app = document.getElementById("app");
const doc = () => state.doc;
const modeDef = () => MODES[doc().mode] || MODES.strict;
let keepShape = false;
// colour scheme for generated designs, per open mode (see palettes.js)
const colourScheme = { ...DEFAULT_SCHEME };
try { Object.assign(colourScheme, JSON.parse(localStorage.getItem("alr:colours") || "{}")); } catch { /* ignore */ }
function setColourScheme(mode, v) {
  colourScheme[mode] = v;
  try { localStorage.setItem("alr:colours", JSON.stringify(colourScheme)); } catch { /* ignore */ }
}

// ---------------- skeleton ----------------
const top = el("header", { class: "topbar" });
const left = el("aside", { class: "panel left", "aria-label": "Shape and field" });
const stage = el("main", { class: "stage" });
const right = el("aside", { class: "panel right", "aria-label": "Layers" });
const canvasWrap = el("div", { class: "canvas-wrap" });
const clothHost = el("div", { class: "cloth-host", hidden: true });
const svgHost = el("div", { class: "svg-host", style: { display: "contents" } });
canvasWrap.append(svgHost, clothHost);
const cloth = new ClothView(clothHost);
if (import.meta.env?.DEV) window.__cloth = cloth;
const stageTools = el("div", { class: "stage-tools" });
const blazonStrip = el("section", { class: "blazon-strip" });
const colourRow = el("div", { class: "colour-row", role: "group", "aria-label": "Colours in this design" });
const blazonBody = el("div", { class: "blazon-body", "aria-live": "polite" });
blazonStrip.append(colourRow, blazonBody);
stage.append(stageTools, canvasWrap, blazonStrip);
const layersBox = el("div");
const inspectorBox = el("div");
right.append(layersBox, inspectorBox);
app.append(top, el("div", { class: "work" }, left, stage, right));

// ---------------- top bar ----------------
function menu(label, items) {
  const list = el("div", { class: "menu-list", role: "menu", hidden: true });
  const btn = el("button", { class: "btn", "aria-haspopup": "menu", "aria-expanded": "false", onclick: (e) => { e.stopPropagation(); const open = list.hidden; closeMenus(); list.hidden = !open; btn.setAttribute("aria-expanded", String(open)); } }, label, " ▾");
  for (const it of items) list.append(it === "-" ? el("hr") : el("button", { role: "menuitem", onclick: () => { list.hidden = true; it[1](); } }, it[0]));
  return el("div", { class: "menu" }, btn, list);
}
function closeMenus() { document.querySelectorAll(".menu-list").forEach((m) => (m.hidden = true)); }
document.addEventListener("click", closeMenus);

function renderTop() {
  const d = doc();
  const modes = el("div", { class: "modes", role: "group", "aria-label": "Mode" }, MODE_ORDER.map((k) => el("button", { "aria-pressed": String(d.mode === k), title: MODES[k].blurb, onclick: () => switchMode(k) }, MODES[k].label)));
  const regs = REGIONS[d.mode]?.list || {};
  const regionSel = select([["any", `Any ${REGIONS[d.mode]?.label.toLowerCase() || "region"}`], ...Object.entries(regs).map(([k, v]) => [k, v.label])], d.region || "any", (v) => change((x) => { x.region = v; }), { "aria-label": REGIONS[d.mode]?.label || "Region" });
  const gen = el("button", { class: "btn primary", title: "Generate a design (G)", onclick: generate }, "⟳ Generate");
  const coloursSel = SCHEME_MODES.includes(d.mode)
    ? select(Object.entries(COLOUR_SCHEMES).map(([k, v]) => [k, v.label]), colourScheme[d.mode], (v) => { setColourScheme(doc().mode, v); generate(); }, { "aria-label": "Colours for generated designs", title: Object.values(COLOUR_SCHEMES).map((v) => `${v.label}: ${v.blurb}`).join("\n") })
    : null;
  const keep = el("label", { class: "hint", style: { display: "inline-flex", gap: "4px", alignItems: "center" } }, el("input", { type: "checkbox", checked: keepShape, onchange: (e) => { keepShape = e.target.checked; } }), "Keep shape");
  const file = menu("File", [
    ["New design", () => { replaceDoc(createDoc(d.mode)); selectLayer(null); }],
    ["Open…", openFile],
    ["Save project (.json)", () => exportJson(doc())],
    ["Copy share link", copyShareLink],
    "-",
    ["Flag sheet…", () => openSheet({ mode: doc().mode, region: doc().region, colours: colourScheme, onOpen: (nd) => { replaceDoc(nd); } })],
  ]);
  const exp = menu("Export", [
    ["SVG (vector)", () => exportSvg(doc())],
    ["PNG 1024 px", () => exportPng(doc(), 1024)],
    ["PNG 2048 px", () => exportPng(doc(), 2048)],
    ["PNG 4096 px", () => exportPng(doc(), 4096)],
    // shields are rigid, so they have no cloth view
    ...(isShield(d.shape) ? [] : [["PNG 1024 px, as cloth", () => exportPng(doc(), 1024, { cloth: true })]]),
    ["JPEG 2048 px", () => exportPng(doc(), 2048, { type: "image/jpeg" })],
    ["Coloring sheet (PDF)", () => exportColoringSheet(doc())],
    "-",
    ["Copy blazon", copyBlazon],
  ]);
  const theme = el("button", { class: "btn ghost", title: "Switch light / dark", "aria-label": "Switch light or dark theme", onclick: toggleTheme, html: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor"/></svg>' });
  top.replaceChildren(
    el("div", { class: "brand", html: `<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M0 0H60V32C60 52 46 63 30 70C14 63 0 52 0 32Z" fill="#c8102e"/><path d="M30 12L36 30H54L39 40L45 58L30 47L15 58L21 40L6 30H24Z" fill="#f6f5f0"/></svg><span>Argent Lion Rampant</span>` }),
    modes, regionSel, ...(coloursSel ? [coloursSel] : []), gen, keep, el("span", { class: "spacer" }), file, exp,
    el("button", { class: "btn", onclick: () => openCredits(doc()) }, "Credits"), theme,
  );
}

function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("alr:theme", root.dataset.theme); } catch { /* ignore */ }
}
try { const t = localStorage.getItem("alr:theme"); if (t) document.documentElement.dataset.theme = t; } catch { /* ignore */ }

function switchMode(mode) {
  if (mode === doc().mode) return;
  change((d) => {
    d.mode = mode;
    d.region = "any";
    if (!MODES[mode].shapes.includes(d.shape)) d.shape = MODES[mode].defaultShape;
    if (mode === "modern") { d.finish = "flat"; }
  });
}

function generate() {
  const d = doc();
  const nd = randomDoc(d.mode, d.region, Math.floor(Math.random() * 1e9), { shape: keepShape ? d.shape : null, colours: colourScheme[d.mode] });
  nd.region = d.region;
  if (keepShape) nd.ratio = d.ratio;
  replaceDoc(nd);
  state.selected = null;
}

function openFile() {
  const input = el("input", { type: "file", accept: ".json,application/json", onchange: async () => {
    const f = input.files[0];
    if (!f) return;
    try { replaceDoc(normalizeDoc(JSON.parse(await f.text()))); toast("Opened " + f.name); } catch { toast("That file isn't a design saved by this app."); }
  } });
  input.click();
}

async function copyShareLink() {
  const url = shareUrl(doc(), state.view);
  try { await navigator.clipboard.writeText(url); toast("Link copied — it opens this exact design"); } catch { prompt("Copy this link:", url); }
}

// Keep the address bar's ?… in step with the design and view, so the URL itself can be bookmarked or shared.
let urlTimer = 0;
function syncUrl() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const qs = encodeParams(doc(), state.view);
    const next = location.pathname + (qs ? "?" + qs : "");
    if (next !== location.pathname + location.search || location.hash) history.replaceState(null, "", next);
  }, 300);
}
function openFromUrl() {
  const got = decodeParams(location.search);
  if (got?.doc) { replaceDoc(got.doc); selectLayer(null); }
  if (got?.view) setView(got.view);
}
// Links made before parameters: #d=<deflated JSON>
async function openFromHash() {
  const code = codeFromHash(location.hash);
  if (!code) return;
  try { replaceDoc(await decodeDoc(code)); selectLayer(null); } catch { toast("That link doesn't hold a design this app can read."); }
}
window.addEventListener("hashchange", openFromHash);

async function copyBlazon() {
  const text = blazon(doc());
  try { await navigator.clipboard.writeText(text); toast("Blazon copied"); } catch { toast("Copy failed — select the blazon text instead."); }
}

// ---------------- left panel: shape & field ----------------
function renderLeft() {
  const d = doc(), m = modeDef();
  const shapes = m.shapes.filter((s) => SHAPES[s]);
  const shapeChips = el("div", { class: "chips" }, shapes.map((s) => el("button", { class: "chip", "aria-pressed": String(d.shape === s), onclick: () => change((x) => { x.shape = s; }) }, SHAPES[s].label)));
  const shapeSec = el("section", { class: "section" }, el("h2", {}, "Shape"), el("p", { class: "hint", text: m.blurb }), shapeChips);
  if (!isShield(d.shape) && ["rect", "swallowtail", "burgee"].includes(d.shape)) {
    shapeSec.append(el("div", { class: "row" }, el("label", { for: "ratio" }, "Proportions"),
      select(RATIOS.map(([w, h]) => [`${w}:${h}`, `${h}:${w} (${(w / h).toFixed(2)})`]), d.ratio.join(":"), (v) => change((x) => { x.ratio = v.split(":").map(Number); }), { id: "ratio" })));
  }

  if (d.shape === "gonfalon") {
    shapeSec.append(el("div", { class: "row" }, el("label", { for: "gpoints" }, "Points"),
      el("input", { id: "gpoints", type: "number", min: 1, max: 12, value: d.points || 3, onchange: (e) => change((x) => { x.points = Math.max(1, Math.min(12, Math.round(+e.target.value) || 3)); }) })));
  }

  const f = d.field;
  const divs = m.divisions.filter((k) => DIVISIONS[k]);
  const fieldSec = el("section", { class: "section" }, el("h2", {}, "Field"));
  fieldSec.append(el("div", { class: "row" }, el("label", { for: "division" }, "Division"), select(divs.map((k) => [k, DIVISIONS[k].label]), f.type, (v) => change((x) => {
    x.field.type = v;
    if ((v === "bands-h" || v === "bands-v") && !x.field.weights) x.field.weights = [1, 1, 1];
    const need = divisionSlots(x.field);
    while (x.field.tinctures.length < need) x.field.tinctures.push(defaultSecondTincture(x.field.tinctures));
  }), { id: "division" })));
  const def = DIVISIONS[f.type] || {};
  if (def.count) {
    fieldSec.append(el("div", { class: "row" }, el("label", { for: "count" }, "Pieces"), el("input", { id: "count", type: "number", min: 2, max: 20, step: f.type === "gyronny" ? 2 : 1, value: f.count || def.count, onchange: (e) => change((x) => { x.field.count = Math.max(2, Math.min(20, +e.target.value || def.count)); }) })));
  }
  if (f.type === "bands-h" || f.type === "bands-v") {
    fieldSec.append(el("div", { class: "row" }, el("label", { for: "weights" }, "Band ratio"), el("input", { id: "weights", class: "sel", value: (f.weights || [1, 1, 1]).join(":"), title: "e.g. 1:2:1 or 2:1:1", onchange: (e) => change((x) => {
      const w = e.target.value.split(/[:,\s]+/).map(Number).filter((n) => n > 0).slice(0, 15);
      if (w.length >= 2) {
        x.field.weights = w;
        x.field.bandSlots = w.map((_, i) => i);
        while (x.field.tinctures.length < w.length) x.field.tinctures.push(defaultSecondTincture(x.field.tinctures));
      }
    }) })));
  }
  if (def.lines) {
    fieldSec.append(el("div", { class: "row" }, el("label", { for: "line" }, "Line"), select(m.lines.map((k) => [k, LINES[k].label]), f.line || "straight", (v) => change((x) => { x.field.line = v; }), { id: "line" })));
  }
  const n = divisionSlots(f);
  for (let i = 0; i < n; i++) {
    fieldSec.append(el("div", { class: "row", style: { alignItems: "start" } }, el("span", { class: "lbl" }, n === 1 ? "Tincture" : `Tincture ${i + 1}`),
      tincturePicker({ value: f.tinctures[i], mode: d.mode, rendition: d.rendition, compact: n > 2, onPick: (v, cont) => change((x) => { x.field.tinctures[i] = v; }, { kind: cont === "live" ? "canvas" : "all", mergeKey: cont ? "field-t" + i : null }) })));
  }

  const finishSec = el("section", { class: "section" }, el("h2", {}, "Finish"),
    el("div", { class: "row" }, el("label", { for: "rend" }, "Colours"), select([["vivid", "Vivid (modern)"], ["medieval", "Medieval pigments"]], d.rendition, (v) => change((x) => { x.rendition = v; }), { id: "rend" })),
    el("label", { class: "hint", style: { display: "flex", gap: "6px", alignItems: "center" } }, el("input", { type: "checkbox", checked: !!d.outline, onchange: (e) => change((x) => { x.outline = e.target.checked; }) }), "Black outlines on charges and ordinaries"),
    d.outline ? el("div", { class: "row" }, el("label", { for: "oweight" }, "Outline weight"), el("input", { id: "oweight", type: "range", min: 0.25, max: 4, step: 0.05, value: d.outlineWeight ?? 1, title: "Weight of every outline; a layer can set its own in the inspector", oninput: (e) => change((x) => { x.outlineWeight = +e.target.value; }, { kind: "canvas", mergeKey: "oweight" }), onchange: () => renderPanels() })) : null,
    el("label", { class: "hint", style: { display: "flex", gap: "6px", alignItems: "center" } }, el("input", { type: "checkbox", checked: d.finish === "gloss", onchange: (e) => change((x) => { x.finish = e.target.checked ? "gloss" : "flat"; }) }), "Shield shading"),
    el("div", { class: "row" }, el("label", { for: "dname" }, "Name"), el("input", { id: "dname", class: "sel", placeholder: "e.g. House Varn", value: d.name || "", onchange: (e) => change((x) => { x.name = e.target.value; }) })));
  left.replaceChildren(shapeSec, fieldSec, finishSec);
}

// A layer's own outline weight: follows the design's until moved, "Reset" goes back to following it.
function outlineRow(l, d, set, row, prefix) {
  const own = l.outlineWeight !== undefined && l.outlineWeight !== null;
  const id = prefix + "-oweight";
  return row("Outline", el("span", { style: { display: "flex", gap: "6px", alignItems: "center" } },
    el("input", { id, type: "range", min: 0, max: 4, step: 0.05, value: own ? l.outlineWeight : d.outlineWeight ?? 1, title: own ? "This layer's own outline weight" : "Following the design's outline weight", oninput: (e) => set((t) => { t.outlineWeight = +e.target.value; }, { kind: "canvas", mergeKey: "lw" + l.id }), onchange: () => renderPanels() }),
    own ? el("button", { class: "btn small", title: "Follow the design's outline weight again", onclick: () => set((t) => { delete t.outlineWeight; }) }, "Reset") : null), id);
}

function defaultSecondTincture(existing) {
  const pal = modeDef().tinctures.length ? modeDef().tinctures : (modeDef().pigments || []).map(([, h]) => h);
  return pal.find((t) => !existing.includes(t)) || "argent";
}

// ---------------- stage ----------------
// Shields are rigid: they always show flat, whatever view is chosen for flags.
const viewFor = (d) => (isShield(d.shape) ? "flat" : state.view);

function renderStageTools() {
  const shield = isShield(doc().shape);
  const v = viewFor(doc());
  stageTools.replaceChildren(...[
    el("div", { class: "seg", role: "group", "aria-label": "View" },
      el("button", { "aria-pressed": String(v === "flat"), onclick: () => setView("flat") }, "Flat"),
      ...(shield ? [] : CLOTH_RENDERERS).map(([k, label]) => el("button", { "aria-pressed": String(v === "cloth:" + k), onclick: () => setView("cloth:" + k) }, label))),
    v.startsWith("cloth:") ? el("button", { class: "btn small", onclick: (e) => { e.target.textContent = cloth.toggle() ? "Pause wind" : "Resume wind"; } }, cloth.playing ? "Pause wind" : "Resume wind") : null,
    el("span", { class: "spacer" }),
    el("button", { class: "btn small", title: "Undo (Ctrl+Z)", disabled: !state.history.length, onclick: undo }, "↶ Undo"),
    el("button", { class: "btn small", title: "Redo (Ctrl+Shift+Z)", disabled: !state.future.length, onclick: redo }, "↷ Redo"),
  ].filter(Boolean));
}

let drag = null; // the charge being dragged on the canvas, if any
let renderToken = 0;
const warnedFallback = new Set();
function renderCanvas() {
  const d = doc();
  const svg = renderDoc(d, { interactive: true, selected: state.selected, idPrefix: "ed" });
  svgHost.innerHTML = svg;
  const token = ++renderToken;
  const ids = d.layers.map((l) => l.charge).filter(Boolean);
  ensureLoaded(ids).then(() => { if (token === renderToken && ids.some((id) => isTemplated(getCharge(id)))) { svgHost.innerHTML = renderDoc(doc(), { interactive: true, selected: state.selected, idPrefix: "ed" }); if (drag) drawGuides(); } });
  const view = viewFor(d);
  const isCloth = view.startsWith("cloth:");
  svgHost.style.display = isCloth ? "none" : "contents";
  clothHost.hidden = !isCloth;
  if (isCloth) {
    const ctx = geometryContext(d);
    const h = Math.round(1400 * ((ctx.H + ctx.ref * 0.04) / (ctx.W + ctx.ref * 0.04)));
    cloth.show(view.slice(6), renderDoc(d, { idPrefix: "cl", width: 1400 }), 1400, h, hangFor(d))
      .then(() => { if (cloth.fallback && !warnedFallback.has(state.view)) warnedFallback.add(state.view), toast(`This browser can't draw that view, so it is shown with ${cloth.fallback === "2d" ? "the 2D renderer" : "WebGL"}.`); });
  } else cloth.hide();
  if (drag) drawGuides();
  renderBlazon();
}

function renderBlazon() {
  const d = doc();
  const issues = checkTinctures(d);
  const mode = modeDef();
  const label = { violation: "Rule of tincture", advice: mode.rule ? "Advice" : "Contrast" };
  const words = blazonSegments(d).map((seg) => (seg.t ? el("span", { class: "bz-t", "data-ref": seg.ref, text: seg.text }) : seg.text));
  blazonBody.replaceChildren(...[
    el("div", { class: "blazon-row" }, el("p", { class: "blazon" }, el("span", { class: "blazon-label", text: "Blazon: " }), ...words), el("button", { class: "btn small", onclick: copyBlazon }, "Copy")),
    issues.length ? el("div", { class: "issues" }, issues.map((i) => el("div", { class: "issue " + i.level }, el("b", { text: label[i.level] }), el("span", { text: i.message })))) : mode.rule ? el("span", { class: "ok-badge", text: "✓ Follows the rule of tincture" }) : null,
  ].filter(Boolean));
  if (hoveredRef) highlightRef(hoveredRef);
}

// One picker per colour word in the blazon (so a tincture used twice gets two); picking changes
// only the part of the design that word describes. Hovering a picker bolds its word.
let hoveredRef = null;
function highlightRef(ref) {
  hoveredRef = ref;
  for (const w of blazonBody.querySelectorAll(".bz-t")) w.classList.toggle("hl", !!ref && w.dataset.ref === ref);
}

function renderColours() {
  const d = doc();
  hoveredRef = null;
  const seen = new Set();
  const items = [];
  for (const { ref, t } of blazonSegments(d)) {
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    const name = tinctureName(t, { hexLabel: true });
    const pop = el("div", { class: "colour-pop", hidden: true, onclick: (e) => e.stopPropagation() });
    const btn = el("button", {
      class: "sw", type: "button", "aria-haspopup": "dialog", "aria-expanded": "false",
      title: name, "aria-label": "Change " + name, html: swatchSvg(t, d.rendition),
      onclick: (e) => {
        e.stopPropagation();
        const open = pop.hidden;
        closeColourPops();
        pop.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
      },
      onmouseenter: () => highlightRef(ref), onmouseleave: () => highlightRef(null),
      onfocus: () => highlightRef(ref), onblur: () => highlightRef(null),
    });
    pop.append(tincturePicker({
      value: t, mode: d.mode, rendition: d.rendition,
      onPick: (v, cont) => {
        if (cont === "live") btn.innerHTML = swatchSvg(v, d.rendition);
        change((x) => setTinctureRef(x, ref, v), { kind: cont === "live" ? "canvas" : "all", mergeKey: cont ? "colour-" + ref : null });
      },
    }));
    items.push(el("div", { class: "colour-item" }, btn, pop));
  }
  colourRow.replaceChildren(...(items.length ? [el("span", { class: "lbl", text: "Colours" }), ...items] : []));
}
function closeColourPops() {
  colourRow.querySelectorAll(".colour-pop").forEach((p) => (p.hidden = true));
  colourRow.querySelectorAll("[aria-expanded]").forEach((b) => b.setAttribute("aria-expanded", "false"));
}
document.addEventListener("click", closeColourPops);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeColourPops(); });

// selection and dragging on the canvas, PowerPoint style: plain drag moves one charge and snaps
// it to the centre lines, the fess point and the other charges; Shift keeps it on a horizontal or
// vertical line; Ctrl (Cmd on a Mac) drags off a copy; Alt moves it without snapping.
const SNAP_PX = 7;
canvasWrap.addEventListener("pointerdown", (e) => {
  const g = e.target.closest("[data-layer]");
  if (!g) { if (e.target === canvasWrap || e.target.closest("svg")) selectLayer(null); return; }
  const id = g.getAttribute("data-layer");
  const idxEl = e.target.closest("[data-index]");
  if (state.selected !== id) selectLayer(id);
  const layer = doc().layers.find((l) => l.id === id);
  if (!layer || layer.kind !== "charge" || !idxEl) return;
  if (e.altKey) e.preventDefault(); // keep Alt from opening the browser's menu bar
  const svg = svgHost.querySelector("svg");
  const index = +idxEl.getAttribute("data-index");
  const slot = (layout(doc()).charges[id] || [])[index];
  if (!slot) return;
  drag = { id, index, start: toSvg(svg, e), origin: { x: slot.x, y: slot.y }, moved: false, copied: false, last: e, guides: [] };
  canvasWrap.setPointerCapture(e.pointerId);
});

// the lines a dragged charge snaps to: x and y values in the design's coordinates
function snapTargets(d, skipId, skipIndex) {
  const L = layout(d), { W, H, fx } = geometryContext(d);
  const xs = [{ v: W / 2 }], ys = [{ v: L.ctx?.fy ?? H / 2 }, { v: H / 2 }];
  if (fx != null && Math.abs(fx - W / 2) > 0.5) xs.push({ v: fx });
  for (const [cid, slots] of Object.entries(L.charges || {})) {
    slots.forEach((p, i) => {
      if (cid === skipId && i === skipIndex) return;
      xs.push({ v: p.x }, { v: W - p.x }); // in line with it, or its mirror across the pale line
      ys.push({ v: p.y });
    });
  }
  return { xs, ys, W, H };
}

function nearest(v, list, tol) {
  let best = null;
  for (const t of list) { const dd = Math.abs(t.v - v); if (dd <= tol && (!best || dd < best.d)) best = { v: t.v, d: dd }; }
  return best;
}

function dragTo(e) {
  const svg = svgHost.querySelector("svg");
  if (!svg) return;
  const pt = toSvg(svg, e);
  let dx = pt.x - drag.start.x, dy = pt.y - drag.start.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  if (e.shiftKey) { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; }
  let x = drag.origin.x + dx, y = drag.origin.y + dy;
  const guides = [];
  if (!e.altKey) {
    const tol = SNAP_PX / (svg.getScreenCTM()?.a || 1);
    const t = snapTargets(doc(), drag.id, drag.index);
    // with Shift held only the free axis snaps, so the charge stays on its line
    const sx = e.shiftKey && dx === 0 ? null : nearest(x, t.xs, tol);
    const sy = e.shiftKey && dy === 0 ? null : nearest(y, t.ys, tol);
    if (sx) { x = sx.v; guides.push({ x1: x, y1: 0, x2: x, y2: t.H }); }
    if (sy) { y = sy.v; guides.push({ x1: 0, y1: y, x2: t.W, y2: y }); }
  }
  canvasWrap.classList.add("dragging");
  canvasWrap.classList.toggle("copying", drag.copied || ((e.ctrlKey || e.metaKey) && !drag.moved));
  const ctx = geometryContext(doc());
  change((d) => {
    const l = d.layers.find((o) => o.id === drag.id);
    if (!l) return;
    if (l.arrangement !== "free") {
      const slots = layout(d).charges[l.id] || [];
      l.positions = slots.map((p) => ({ x: p.x / ctx.W, y: p.y / ctx.H, s: p.s / ctx.ref / (l.size || 1), r: facingRotation(l.facing, p), ...(p.f ? { f: true } : {}) }));
      l.arrangement = "free";
    }
    // Ctrl on the first move: leave this charge where it was and drag a copy of it
    if (!drag.moved && (e.ctrlKey || e.metaKey) && (l.count || 1) < 24) {
      l.positions = l.positions.slice(0, l.count || 1);
      const src = l.positions[drag.index];
      if (src) { l.positions.push({ ...src }); l.count = l.positions.length; drag.index = l.positions.length - 1; drag.copied = true; }
    }
    const p = l.positions[drag.index];
    if (p) { p.x = x / ctx.W; p.y = y / ctx.H; }
  }, { kind: "canvas", mergeKey: "drag" + drag.id });
  drag.moved = true;
  drag.guides = guides;
  drawGuides();
}

function drawGuides() {
  const svg = svgHost.querySelector("svg");
  svg?.querySelector(".snap-guides")?.remove();
  if (!svg || !drag?.guides?.length) return;
  const NS = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(NS, "g");
  g.setAttribute("class", "snap-guides");
  g.setAttribute("pointer-events", "none");
  for (const s of drag.guides) {
    const line = document.createElementNS(NS, "line");
    for (const k of ["x1", "y1", "x2", "y2"]) line.setAttribute(k, s[k]);
    line.setAttribute("vector-effect", "non-scaling-stroke");
    g.append(line);
  }
  svg.append(g);
}

canvasWrap.addEventListener("pointermove", (e) => { if (drag) { drag.last = e; dragTo(e); } });
// pressing or letting go of Shift or Alt mid-drag takes effect without moving the mouse
const modKey = (e) => {
  if (!drag?.moved || !["Shift", "Alt"].includes(e.key)) return;
  e.preventDefault();
  const l = drag.last;
  dragTo({ clientX: l.clientX, clientY: l.clientY, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: false, metaKey: false });
};
document.addEventListener("keydown", modKey);
document.addEventListener("keyup", modKey);
const endDrag = () => {
  const moved = drag?.moved;
  drag = null;
  canvasWrap.classList.remove("dragging", "copying");
  svgHost.querySelector(".snap-guides")?.remove();
  if (moved) renderPanels();
};
canvasWrap.addEventListener("pointerup", endDrag);
canvasWrap.addEventListener("pointercancel", endDrag);
function toSvg(svg, e) {
  const p = svg.createSVGPoint();
  p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}

// ---------------- right panel: layers ----------------
function layerTitle(l) {
  if (l.kind === "ordinary") return ORDINARIES[l.type]?.label || l.type;
  const c = getCharge(l.charge);
  return (l.count > 1 ? `${l.count} × ` : "") + (c?.name || l.charge);
}
function layerSub(l, d) {
  const t = tinctureName(l.tincture, { hexLabel: true });
  if (l.kind === "charge" && l.placement?.startsWith("on:")) {
    const o = d.layers.find((x) => x.id === l.placement.slice(3));
    return `${t} · on ${o ? (ORDINARIES[o.type]?.label || o.type).toLowerCase() : "?"}`;
  }
  if (l.kind === "charge") return `${t} · ${ARRANGEMENTS[l.arrangement || "auto"]?.label.split(" (")[0].toLowerCase()}`;
  return `${t}${l.line && l.line !== "straight" ? " · " + LINES[l.line].label.toLowerCase() : ""}`;
}

function renderLayers() {
  const d = doc(), m = modeDef();
  const list = el("div", { class: "layers", role: "listbox", "aria-label": "Layers, front to back" });
  const rows = [...d.layers].reverse();
  for (const l of rows) {
    const idx = d.layers.indexOf(l);
    const thumb = l.kind === "charge" ? chargePreview(l.charge, l.tincture === "counterchanged" ? "argent" : l.tincture, l.second, d.rendition) : ordinaryPreview(l, d);
    const notAllowed = l.kind === "charge" ? !(getCharge(l.charge)?.modes || []).includes(d.mode) : !m.ordinaries.includes(l.type);
    list.append(el("div", { class: "layer-row", role: "option", "aria-selected": String(state.selected === l.id), onclick: () => selectLayer(l.id) },
      el("button", { class: "icon-btn", title: l.hidden ? "Show" : "Hide", "aria-label": l.hidden ? "Show layer" : "Hide layer", onclick: (e) => { e.stopPropagation(); change((x) => { const t = x.layers.find((y) => y.id === l.id); t.hidden = !t.hidden; }); } }, l.hidden ? "◌" : "●"),
      el("span", { class: "thumb", html: thumb }),
      el("span", { class: "name" }, layerTitle(l), notAllowed ? el("span", { class: "sub", style: { color: "var(--advice)" }, text: `outside ${m.label} mode` }) : el("span", { class: "sub", text: layerSub(l, d) })),
      el("span", {},
        el("button", { class: "icon-btn", title: "Bring forward", "aria-label": "Bring forward", disabled: idx === d.layers.length - 1, onclick: (e) => { e.stopPropagation(); move(l.id, 1); } }, "▲"),
        el("button", { class: "icon-btn", title: "Send backward", "aria-label": "Send backward", disabled: idx === 0, onclick: (e) => { e.stopPropagation(); move(l.id, -1); } }, "▼")),
    ));
  }
  if (!rows.length) list.append(el("p", { class: "empty", text: "Plain field. Add an ordinary or a charge, or press Generate." }));
  const ordSel = select([["", "+ Ordinary…"], ...m.ordinaries.filter((k) => ORDINARIES[k]).map((k) => [k, ORDINARIES[k].label])], "", (v) => { if (v) addOrdinary(v); }, { "aria-label": "Add an ordinary" });
  const addCharge = el("button", { class: "btn", onclick: () => openChargePicker({ mode: d.mode, region: d.region, tincture: contrasting(), rendition: d.rendition, onPick: (id) => addChargeLayer(id) }) }, "+ Charge…");
  layersBox.replaceChildren(el("section", { class: "section" }, el("h2", {}, "Layers", el("span", { class: "hint", text: "front ↑" })), list, el("div", { class: "add-row" }, ordSel, addCharge)));
}

function move(id, dir) {
  change((d) => {
    const i = d.layers.findIndex((l) => l.id === id), j = i + dir;
    if (j < 0 || j >= d.layers.length) return;
    [d.layers[i], d.layers[j]] = [d.layers[j], d.layers[i]];
  });
}

function contrasting() {
  const d = doc();
  const f = d.field.tinctures[0];
  const metal = ["or", "argent"].includes(f) || (isHex(f) && parseInt(f.slice(1), 16) > 0xaaaaaa);
  if (d.mode === "modern" || d.mode === "whimsy") return metal ? "#012169" : "#ffffff";
  return metal ? "gules" : "or";
}

function addOrdinary(type) {
  const l = ordinaryLayer(type, contrasting());
  if (ORDINARIES[type]?.count) l.count = ORDINARIES[type].count;
  change((d) => {
    // frame ordinaries sit above the principal ordinary; others go below charges
    const firstCharge = d.layers.findIndex((x) => x.kind === "charge");
    if (["chief", "bordure", "canton", "label", "quarter", "gyron"].includes(type) || firstCharge < 0) d.layers.push(l);
    else d.layers.splice(firstCharge, 0, l);
  });
  selectLayer(l.id);
}

function addChargeLayer(id) {
  const c = getCharge(id);
  const sel = doc().layers.find((l) => l.id === state.selected);
  const placement = sel?.kind === "ordinary" && ["chief", "fess", "pale", "bend", "chevron", "cross", "saltire", "canton", "bordure", "hoist-triangle", "pile", "base", "quarter", "gyron"].includes(sel.type) ? "on:" + sel.id : "field";
  let t = contrasting();
  if (placement !== "field") t = ["or", "argent"].includes(sel.tincture) ? "gules" : sel.tincture?.startsWith?.("#") ? "#ffffff" : "argent";
  const l = chargeLayer(id, t, { placement, count: placement !== "field" && ["chief", "fess", "bend", "chevron"].includes(sel?.type) ? 3 : 1 });
  if (c?.slots?.includes("second") && ["beast", "monster", "bird"].includes(c.cat) && (doc().mode === "strict" || doc().mode === "fantasy")) l.second = t === "azure" ? "gules" : "azure";
  change((d) => d.layers.push(l));
  selectLayer(l.id);
}

// ---------------- inspector ----------------
function renderInspector() {
  const d = doc();
  const l = d.layers.find((x) => x.id === state.selected);
  if (!l) { inspectorBox.replaceChildren(el("section", { class: "section" }, el("h2", {}, "Inspector"), el("p", { class: "hint", text: "Select a layer here or on the design to edit it. Drag a charge on the design to place it freely: it snaps to the centre lines and the other charges. Shift keeps it level or upright, Ctrl drags off a copy, Alt turns snapping off." }))); return; }
  const m = modeDef();
  const set = (fn, opts) => change((x) => { const t = x.layers.find((y) => y.id === l.id); if (t) fn(t, x); }, opts);
  const sec = el("section", { class: "section" }, el("h2", {}, layerTitle(l), el("button", { class: "btn small danger", onclick: () => { change((x) => { x.layers = x.layers.filter((y) => y.id !== l.id && y.placement !== "on:" + l.id); }); selectLayer(null); } }, "Delete")));
  const party = (d.field.type || "plain") !== "plain";
  const row = (label, node, id) => el("div", { class: "row", style: { alignItems: "start" } }, el("label", { for: id }, label), node);
  if (l.kind === "ordinary") {
    sec.append(row("Type", select(m.ordinaries.filter((k) => ORDINARIES[k]).map((k) => [k, ORDINARIES[k].label]), l.type, (v) => set((t) => { t.type = v; if (ORDINARIES[v]?.count && !t.count) t.count = ORDINARIES[v].count; }), { id: "o-type" }), "o-type"));
    sec.append(row("Tincture", tincturePicker({ value: l.tincture, mode: d.mode, rendition: d.rendition, allowCounter: party, onPick: (v, cont) => set((t) => { t.tincture = v; }, { kind: cont === "live" ? "canvas" : "all", mergeKey: cont ? "ot" : null }) })));
    if (!["canton", "quarter", "label", "flaunches", "hoist-triangle", "y-pall", "orle"].includes(l.type)) sec.append(row("Line", select(m.lines.map((k) => [k, LINES[k].label]), l.line || "straight", (v) => set((t) => { t.line = v; }), { id: "o-line" }), "o-line"));
    sec.append(row("Size", el("input", { id: "o-size", type: "range", min: 0.4, max: 2, step: 0.05, value: l.size ?? 1, oninput: (e) => set((t) => { t.size = +e.target.value; }, { kind: "canvas", mergeKey: "osize" + l.id }) }), "o-size"));
    if (d.outline) sec.append(outlineRow(l, d, set, row, "o"));
    if (ORDINARIES[l.type]?.count) sec.append(row(l.type === "label" ? "Points" : "Number", el("input", { id: "o-count", type: "number", min: 1, max: 7, value: l.count || ORDINARIES[l.type].count, onchange: (e) => set((t) => { t.count = Math.max(1, Math.min(7, +e.target.value)); }) }), "o-count"));
    if (l.type === "nordic-cross" || (l.type === "cross" && !geometryContext(d).shield)) sec.append(row("Crossing", el("input", { id: "o-off", type: "range", min: 0.2, max: 0.6, step: 0.005, value: l.offsetX ?? (l.type === "nordic-cross" ? 0.375 : 0.5), oninput: (e) => set((t) => { t.offsetX = +e.target.value; }, { kind: "canvas", mergeKey: "ooff" + l.id }) }), "o-off"));
    if (["canton", "quarter", "gyron", "stripe"].includes(l.type)) sec.append(el("label", { class: "hint", style: { display: "flex", gap: "6px" } }, el("input", { type: "checkbox", checked: !!l.sinister, onchange: (e) => set((t) => { t.sinister = e.target.checked; }) }), l.type === "stripe" ? "Run the other way (sinister)" : "Sinister side (fly)"));
    const fim = !!l.fimbriation?.tincture;
    sec.append(el("label", { class: "hint", style: { display: "flex", gap: "6px" } }, el("input", { type: "checkbox", checked: fim, onchange: (e) => set((t) => { t.fimbriation = e.target.checked ? { tincture: d.mode === "modern" || d.mode === "whimsy" ? "#ffffff" : "argent", width: 0.035 } : null; }) }), "Fimbriated (narrow edging)"));
    if (fim) sec.append(row("Edging", tincturePicker({ value: l.fimbriation.tincture, mode: d.mode, rendition: d.rendition, compact: true, onPick: (v, cont) => set((t) => { t.fimbriation.tincture = v; }, { kind: cont === "live" ? "canvas" : "all", mergeKey: cont ? "ft" + l.id : null }) })));
    sec.append(el("button", { class: "btn", onclick: () => openChargePicker({ mode: d.mode, region: d.region, tincture: contrasting(), rendition: d.rendition, onPick: (id) => { selectLayer(l.id); addChargeLayer(id); } }) }, "+ Charge on this " + (ORDINARIES[l.type]?.label || "ordinary").toLowerCase()));
  } else {
    const c = getCharge(l.charge);
    sec.append(row("Charge", el("button", { class: "btn", style: { justifyContent: "flex-start" }, onclick: () => openChargePicker({ mode: d.mode, region: d.region, tincture: l.tincture === "counterchanged" ? "argent" : l.tincture, rendition: d.rendition, onPick: (id) => set((t) => { t.charge = id; }) }) }, el("span", { style: { width: "26px", height: "26px", display: "inline-block" }, html: chargePreview(l.charge, l.tincture === "counterchanged" ? "argent" : l.tincture, l.second, d.rendition) }), c?.name || l.charge)));
    sec.append(row("Tincture", tincturePicker({ value: l.tincture, mode: d.mode, rendition: d.rendition, allowCounter: party, onPick: (v, cont) => set((t) => { t.tincture = v; t.tinctureSet = true; }, { kind: cont === "live" ? "canvas" : "all", mergeKey: cont ? "ct" : null }) })));
    if (c?.slots?.includes("second")) {
      const lab = c.cat === "beast" || c.cat === "monster" ? "Armed & langued" : c.cat === "bird" ? "Beaked & membered" : c.second?.label || "Detail";
      sec.append(row(lab, tincturePicker({ value: l.second, mode: d.mode, rendition: d.rendition, compact: true, allowNone: true, onPick: (v, cont) => set((t) => { t.second = v; }, { kind: cont === "live" ? "canvas" : "all", mergeKey: cont ? "cs" : null }) })));
    }
    sec.append(row("Number", el("input", { id: "c-count", type: "number", min: 1, max: 24, value: l.count || 1, onchange: (e) => set((t) => { t.count = Math.max(1, Math.min(24, +e.target.value || 1)); if (t.arrangement === "free") t.arrangement = "auto"; }) }), "c-count"));
    const onOpts = [["field", "The field"], ...d.layers.filter((o) => o.kind === "ordinary").map((o) => ["on:" + o.id, "On the " + (ORDINARIES[o.type]?.label || o.type).toLowerCase()])];
    sec.append(row("Placed", select(onOpts, l.placement || "field", (v) => set((t) => { t.placement = v; if (t.arrangement === "free") t.arrangement = "auto"; }), { id: "c-place" }), "c-place"));
    sec.append(row("Arrangement", select(Object.entries(ARRANGEMENTS).map(([k, v]) => [k, v.label]), l.arrangement || "auto", (v) => set((t) => { t.arrangement = v; }), { id: "c-arr" }), "c-arr"));
    sec.append(row("Size", el("input", { id: "c-size", type: "range", min: 0.3, max: 2, step: 0.05, value: l.size ?? 1, oninput: (e) => set((t) => { t.size = +e.target.value; }, { kind: "canvas", mergeKey: "csize" + l.id }) }), "c-size"));
    if (d.outline) sec.append(outlineRow(l, d, set, row, "c"));
    sec.append(row("Rotation", select([[0, "Upright"], [45, "Bendwise (45°)"], [90, "Fesswise (90°)"], [180, "Inverted (180°)"], [270, "270°"], [315, "Bendwise sinister"]], l.rotation || 0, (v) => set((t) => { t.rotation = +v; }), { id: "c-rot" }), "c-rot"));
    const form = formationApplies(l) && (l.count || 1) > 1;
    if (form) {
      sec.append(row("Spacing", el("input", { id: "c-spread", type: "range", min: 0.2, max: 2.5, step: 0.05, value: l.spread ?? 1, title: "Draw the charges together or spread them apart", oninput: (e) => set((t) => { t.spread = +e.target.value; }, { kind: "canvas", mergeKey: "cspread" + l.id }) }), "c-spread"));
      sec.append(row("Turn set", el("input", { id: "c-turn", type: "range", min: -180, max: 180, step: 5, value: l.turn || 0, title: "Turn the whole formation about its centre (double-click to reset)", oninput: (e) => set((t) => { t.turn = +e.target.value; }, { kind: "canvas", mergeKey: "cturn" + l.id }), ondblclick: () => set((t) => { t.turn = 0; }) }), "c-turn"));
      sec.append(row("Pairs", select(Object.entries(PAIRINGS), l.pairing || "", (v) => set((t) => { t.pairing = v || undefined; }), { id: "c-pair" }), "c-pair"));
    }
    if (ringed(d, l) || form) sec.append(row("Facing", select([["upright", "Upright"], ["out", "Outward (tops away from the centre)"], ["in", "Inward (tops to the centre)"]], l.facing || "upright", (v) => set((t) => { t.facing = v; }), { id: "c-face" }), "c-face"));
    const ring = ringed(d, l), flips = !l.placement?.startsWith("on:") && REVERSIBLE.has(l.arrangement || "auto");
    if (ring || flips) sec.append(el("label", { class: "hint", style: { display: "flex", gap: "6px" }, title: ring ? "Turn the ring half a step: an odd number starts at the bottom instead of the top, an even number moves into the gaps. Two layers, one reversed, alternate." : "Turn the pattern over: rows of 2 and 1 become 1 and 2, charges about an ordinary swap sides, a chevron is inverted." }, el("input", { type: "checkbox", checked: !!l.reverse, onchange: (e) => set((t) => { t.reverse = e.target.checked; }) }), ring ? "Reverse (into the gaps)" : "Reverse (turn the pattern over)"));
    sec.append(el("label", { class: "hint", style: { display: "flex", gap: "6px" } }, el("input", { type: "checkbox", checked: !!l.flip, onchange: (e) => set((t) => { t.flip = e.target.checked; }) }), "Face sinister (contourné)"));
    if (c?.source?.kind === "art") sec.append(el("p", { class: "hint", text: `Artwork: ${c.source.file}, ${c.source.author}.` }));
    else if (c?.source?.kind === "heraldicon") sec.append(el("p", { class: "hint" }, "Artwork: ", el("a", { href: c.source.descUrl, target: "_blank", rel: "noopener" }, c.source.file), ` by ${c.source.author}, ${c.source.license}.`));
    else if (c?.source?.kind === "commons") sec.append(el("p", { class: "hint", html: `Artwork: <a href="${c.source.descUrl}" target="_blank" rel="noopener">${c.source.file}</a> by ${c.source.author}, ${c.source.license}` }));
    else sec.append(el("p", { class: "hint", text: "Original drawing for this project (MIT)." }));
  }
  inspectorBox.replaceChildren(sec);
}

// ---------------- render orchestration ----------------
function renderPanels() {
  renderTop();
  renderLeft();
  renderStageTools();
  renderLayers();
  renderInspector();
  renderColours();
}
subscribe((kind) => {
  syncUrl();
  if (kind === "canvas") { renderCanvas(); return; }
  if (kind === "view") { renderStageTools(); renderCanvas(); return; }
  renderPanels();
  renderCanvas();
});

// keyboard shortcuts
document.addEventListener("keydown", (e) => {
  const typing = /input|select|textarea/i.test(e.target.tagName) || e.target.isContentEditable;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); exportJson(doc()); return; }
  if (mod && e.key.toLowerCase() === "o") { e.preventDefault(); openFile(); return; }
  if (typing || document.querySelector(".overlay")) return;
  if ((e.key === "Delete" || e.key === "Backspace") && state.selected) { change((x) => { x.layers = x.layers.filter((y) => y.id !== state.selected && y.placement !== "on:" + state.selected); }); selectLayer(null); }
  else if (e.key === "g") generate();
  else if (e.key === "Escape") selectLayer(null);
});

// first run: a sample design rather than an empty field
const seen = (() => { try { return localStorage.getItem("alr:seen"); } catch { return "1"; } })();
const linked = codeFromHash(location.hash) || decodeParams(location.search)?.doc;
if (!doc().layers.length && doc().field.type === "plain" && !seen && !linked) {
  try { localStorage.setItem("alr:seen", "1"); } catch { /* ignore */ }
  const d = createDoc("strict");
  d.field.tinctures = ["azure", "or", "gules"];
  const fess = ordinaryLayer("fess", "argent", { line: "wavy" });
  d.layers.push(fess, chargeLayer("mullet", "or", { count: 3 }), chargeLayer("roundel", "gules", { count: 3, placement: "on:" + fess.id }));
  d.name = "Sample: Azure, a fess wavy";
  state.doc = d;
}
renderPanels();
renderCanvas();
openFromUrl();
openFromHash();
syncUrl();

// expose for debugging and tests
window.ALR = { state, change, replaceDoc, randomDoc, blazon, chargesFor };
void dialog;
