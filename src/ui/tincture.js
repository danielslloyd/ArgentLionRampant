// Tincture picker: swatches for the mode's palette, plus counterchanged and a custom colour where allowed.
import { el } from "./dom.js";
import { paletteFor, MODES } from "../modes.js";
import { tinctureName, isHex, TINCTURES } from "../tinctures.js";
import { swatchSvg } from "../render/svg.js";

// onPick(value, cont): cont is "live" while the custom colour is being dragged (the caller should
// redraw only the canvas, so the native picker isn't destroyed and closed), "done" when it closes.
export function tincturePicker({ value, mode, rendition, onPick, allowCounter = false, allowNone = false, compact = false }) {
  const pal = paletteFor(mode);
  const groups = new Map();
  for (const p of pal) {
    if (!groups.has(p.group)) groups.set(p.group, []);
    groups.get(p.group).push(p);
  }
  const wrap = el("div", { class: "tinc-group" });
  const name = el("span", { class: "tinc-name", text: value ? label(value) : "—" });
  const mkSw = (v, title) => el("button", {
    class: "sw", type: "button", title, "aria-label": title, "aria-pressed": String(v === value),
    html: swatchSvg(v, rendition), onclick: () => onPick(v),
  });
  for (const [g, items] of groups) {
    if (!compact && groups.size > 1) wrap.append(el("span", { class: "lbl", text: g }));
    wrap.append(el("div", { class: "swatches" }, items.map((p) => mkSw(p.value, p.name || label(p.value)))));
  }
  const extra = el("div", { class: "swatches" });
  if (allowCounter) extra.append(el("button", { class: "sw cc", type: "button", title: "Counterchanged", "aria-label": "Counterchanged", "aria-pressed": String(value === "counterchanged"), onclick: () => onPick("counterchanged") }));
  if (allowNone) extra.append(el("button", { class: "chip", type: "button", "aria-pressed": String(!value), onclick: () => onPick(null) }, "None"));
  if (MODES[mode]?.customColours) {
    const input = el("input", { type: "color", value: isHex(value) ? value : "#3366cc", "aria-label": "Custom colour", oninput: (e) => onPick(e.target.value, "live"), onchange: (e) => onPick(e.target.value, "done") });
    extra.append(el("label", { class: "sw custom", title: "Custom colour" }, input));
  }
  if (extra.childNodes.length) wrap.append(extra);
  wrap.append(name);
  return wrap;
}

function label(v) {
  if (v === "counterchanged") return "Counterchanged";
  if (TINCTURES[v]) return TINCTURES[v].name + (TINCTURES[v].plain ? ` (${TINCTURES[v].plain})` : "");
  return tinctureName(v, { hexLabel: true }) + (isHex(v) ? ` ${v}` : "");
}
