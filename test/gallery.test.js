// Writes visual galleries when GALLERY_OUT is set; always checks that everything renders.
import { it, expect } from "vitest";
import fs from "node:fs";
import { createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";
import { renderDoc, chargePreview } from "../src/render/svg.js";
import { blazon } from "../src/blazon.js";
import { SHAPES } from "../src/geometry/shapes.js";
import { LINES } from "../src/geometry/lines.js";
import { ORDINARIES } from "../src/geometry/ordinaries.js";
import { DIVISIONS } from "../src/geometry/divisions.js";
import { allCharges } from "../src/charges/index.js";

const OUT = process.env.GALLERY_OUT;
const page = (cells, cols = 6) => `<!doctype html><meta charset=utf-8><style>body{font:11px sans-serif;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;margin:6px;background:#ccd}figure{margin:0;background:#fff;padding:4px}.f svg{width:100%;height:130px}</style>${cells.join("")}`;
const cell = (svg, cap) => `<figure><div class="f">${svg}</div><figcaption>${cap}</figcaption></figure>`;

it("every shape, ordinary, division and line renders", () => {
  const cells = [];
  let i = 0;
  for (const shape of Object.keys(SHAPES)) {
    for (const [type, line] of [["bordure", "engrailed"], ["orle", "straight"], ["chief", "embattled"]]) {
      const d = createDoc("strict"); d.shape = shape; d.field.tinctures = ["azure"];
      d.layers.push(ordinaryLayer(type, "or", { line }));
      d.layers.push(chargeLayer("mullet", "argent", { count: 3 }));
      const svg = renderDoc(d, { idPrefix: "g" + i++ });
      expect(svg).not.toMatch(/NaN/);
      cells.push(cell(svg, `${shape}: ${blazon(d)}`));
    }
  }
  for (const type of Object.keys(ORDINARIES)) {
    for (const line of ["straight", "indented"]) {
      const d = createDoc("strict"); d.field.tinctures = ["gules"];
      if (ORDINARIES[type].flag) { d.shape = "rect"; }
      d.layers.push(ordinaryLayer(type, "argent", { line, count: ORDINARIES[type].count }));
      const svg = renderDoc(d, { idPrefix: "g" + i++ });
      expect(svg).not.toMatch(/NaN/);
      cells.push(cell(svg, `${type} ${line}: ${blazon(d)}`));
    }
  }
  for (const type of Object.keys(DIVISIONS)) {
    for (const line of ["straight", "wavy", "nebuly"]) {
      if (line !== "straight" && !DIVISIONS[type].lines) continue;
      const d = createDoc("strict"); d.field = { type, tinctures: ["or", "vert", "gules", "azure", "sable"], line, count: DIVISIONS[type].count, weights: [1, 2, 1] };
      const svg = renderDoc(d, { idPrefix: "g" + i++ });
      expect(svg).not.toMatch(/NaN/);
      cells.push(cell(svg, `${type} ${line}: ${blazon(d)}`));
    }
  }
  for (const line of Object.keys(LINES)) {
    const d = createDoc("strict"); d.field.tinctures = ["argent"];
    d.layers.push(ordinaryLayer("saltire", "sable", { line }));
    cells.push(cell(renderDoc(d, { idPrefix: "g" + i++ }), blazon(d)));
  }
  if (OUT) fs.writeFileSync(`${OUT}/gallery-geometry.html`, page(cells, 8));
});

it("every original charge renders", () => {
  const cells = allCharges().map((c, i) => {
    const svg = chargePreview(c.id, c.modes.includes("modern") && !c.modes.includes("strict") ? "#ce1126" : "gules", null, "vivid");
    expect(svg).not.toMatch(/NaN|undefined/);
    return `<figure><div class="f" style="height:70px">${svg.replace("<svg ", '<svg style="height:70px;width:100%" ')}</div><figcaption>${c.name}<br><i>${c.modes.join(", ")}</i></figcaption></figure>`;
  });
  if (OUT) fs.writeFileSync(`${OUT}/gallery-charges.html`, page(cells, 10));
});
