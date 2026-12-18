import { describe, it, expect } from "vitest";
import { randomDoc } from "../src/random.js";
import { schemePalette, COLOUR_SCHEMES, FLAG_COMBOS } from "../src/palettes.js";
import { rng } from "../src/random.js";
import { FLAG_COLOURS } from "../src/tinctures.js";

const hex = /^#[0-9a-f]{6}$/i;

describe("colour schemes", () => {
  it("every flag combo names real flag colours", () => {
    const names = new Set(FLAG_COLOURS.map(([n]) => n));
    for (const [combo] of FLAG_COMBOS) for (const n of combo) expect(names.has(n), n).toBe(true);
  });
  for (const scheme of Object.keys(COLOUR_SCHEMES)) for (const mode of ["whimsy", "modern"]) {
    it(`${scheme} palettes in ${mode} are valid hex, two or more colours`, () => {
      for (let i = 1; i < 200; i++) {
        const pal = schemePalette(rng(i), scheme, mode);
        expect(pal.length).toBeGreaterThanOrEqual(2);
        for (const c of pal) expect(c).toMatch(hex);
      }
    });
    it(`${scheme} generates ${mode} designs with defined colours`, () => {
      for (let i = 1; i < 150; i++) {
        const d = randomDoc(mode, "any", i * 7919, { colours: scheme });
        for (const t of d.field.tinctures) expect(t).toBeTruthy();
        for (const l of d.layers) expect(l.tincture).toBeTruthy();
      }
    });
  }
});
