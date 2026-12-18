import { describe, it, expect } from "vitest";
import zlib from "node:zlib";
import { randomDoc } from "../src/random.js";
import { renderDoc } from "../src/render/svg.js";
import { blazon } from "../src/blazon.js";
import { encodeParams, decodeParams, decodeDoc, codeFromHash } from "../src/share.js";
import { normalizeDoc, createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";

const strip = (svg) => svg.replace(/(id|href|url\(#|clip-path|mask|fill)="?#?[a-z]*\d[\w-]*/g, "");
const sameDesign = (a, b) => {
  expect(blazon(b)).toBe(blazon(a));
  expect(strip(renderDoc(b, { idPrefix: "a" }))).toBe(strip(renderDoc(a, { idPrefix: "a" })));
};

describe("share links", () => {
  const lengths = [];
  for (const mode of ["strict", "fantasy", "whimsy", "modern"]) {
    it(`round-trips ${mode} designs`, () => {
      for (let i = 1; i <= 25; i++) {
        const doc = randomDoc(mode, "any", i * 104729);
        const qs = encodeParams(doc);
        lengths.push(qs.length);
        expect(qs).not.toMatch(/[\s"#<>]/);
        const back = decodeParams(qs).doc;
        sameDesign(doc, back);
      }
    });
  }
  it("is short", () => {
    const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    console.log(`average query length ${Math.round(avg)}, max ${Math.max(...lengths)}`);
    expect(avg).toBeLessThan(120);
  });
  it("writes a readable example", () => {
    const d = createDoc("strict");
    d.field = { ...d.field, type: "per-pale", tinctures: ["argent", "gules", "azure"] };
    const fess = ordinaryLayer("fess", "or", { line: "wavy" });
    d.layers.push(fess, chargeLayer("mullet", "sable", { count: 3, placement: "on:" + fess.id }));
    expect(encodeParams(d, "cloth:three")).toBe("f=per-pale_ar_gu&l=fess_or_l:wavy,mullet_sa_n:3_on:0&v=3d");
    const back = decodeParams("?f=per-pale_ar_gu&l=fess_or_l:wavy,mullet_sa_n:3_on:0&v=3d");
    expect(back.view).toBe("cloth:three");
    expect(back.doc.layers[1].placement).toBe("on:" + back.doc.layers[0].id);
    sameDesign(d, back.doc);
  });
  it("carries free positions, hex colours, names and unknown fields", () => {
    const d = createDoc("modern");
    d.name = "House_of ~Varn, & co!";
    d.field.tinctures = ["#123abc", "#ffffff", "azure"];
    d.mystery = { a: [1, 2] };
    d.layers.push(chargeLayer("mullet", "#ff0000", { arrangement: "free", positions: [{ x: 0.25, y: 0.5, s: 0.3, r: 15 }, { x: 0.75, y: 0.5, s: 1, r: 0 }], flip: true, hidden: true, oddity: "x_y" }));
    const back = decodeParams(encodeParams(d)).doc;
    expect(back.name).toBe(d.name);
    expect(back.mystery).toEqual(d.mystery);
    expect(back.field.tinctures[0]).toBe("#123abc");
    const { id: _a, ...l0 } = d.layers[0], { id: _b, ...l1 } = back.layers[0];
    expect(l1).toEqual(l0);
  });
  it("reads only a view, or nothing", () => {
    expect(decodeParams("?v=webgl")).toEqual({ doc: null, view: "cloth:webgl" });
    expect(decodeParams("")).toBe(null);
  });
  it("still opens old #d= links", async () => {
    const doc = randomDoc("strict", "any", 42);
    const code = "1" + zlib.deflateRawSync(JSON.stringify(doc)).toString("base64url");
    expect(codeFromHash("#d=" + code)).toBe(code);
    sameDesign(doc, await decodeDoc(code));
  });
});
