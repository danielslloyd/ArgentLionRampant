import { it, expect } from "vitest";
import { createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";
import { renderDoc } from "../src/render/svg.js";
import { allCharges, isTemplated } from "../src/charges/index.js";

// colours outside masks (which are black-and-white by design)
const coloursIn = (svg) => new Set((svg.replace(/<mask[\s\S]*?<\/mask>/g, "").match(/#[0-9a-f]{6}\b/gi) || []).map((h) => h.toLowerCase()));

it("a colouring sheet has only black lines on white", () => {
  const d = createDoc("fantasy");
  d.field = { type: "quarterly", tinctures: ["gules", "or"], line: "straight" };
  d.outline = false;
  const f = ordinaryLayer("fess", "vair", { fimbriation: { tincture: "argent" } });
  d.layers.push(f, chargeLayer("mullet", "counterchanged", { count: 3 }), ordinaryLayer("bordure", "ermine"));
  for (const c of allCharges().filter((c) => !isTemplated(c))) d.layers.push(chargeLayer(c.id, "azure", { second: "vert" }));
  const svg = renderDoc(d, { lineArt: true });
  expect([...coloursIn(svg)].sort()).toEqual(["#000000", "#ffffff"]);
  expect(svg).toContain('stroke="#000000"');
});
