import { describe, it, expect } from "vitest";
import { randomDoc } from "../src/random.js";
import { renderDoc } from "../src/render/svg.js";
import { encodeDoc, decodeDoc, codeFromHash, compactDoc } from "../src/share.js";
import { normalizeDoc } from "../src/model.js";

describe("share links", () => {
  for (const mode of ["strict", "fantasy", "whimsy", "modern"]) {
    it(`round-trips ${mode} designs`, async () => {
      for (let i = 1; i <= 12; i++) {
        const doc = randomDoc(mode, "any", i * 104729);
        const code = await encodeDoc(doc);
        expect(code).toMatch(/^[01][A-Za-z0-9_-]+$/);
        const back = await decodeDoc(code);
        expect(back).toEqual(normalizeDoc(compactDoc(doc)));
        expect(renderDoc(back, { idPrefix: "a" })).toBe(renderDoc(normalizeDoc(compactDoc(doc)), { idPrefix: "a" }));
      }
    });
  }
  it("keeps charges on their ordinary after ids are shortened", async () => {
    const doc = normalizeDoc({ layers: [{ id: "oLongId123", kind: "ordinary", type: "fess", tincture: "argent" }, { id: "cX", kind: "charge", charge: "roundel", tincture: "gules", placement: "on:oLongId123" }] });
    const back = await decodeDoc(await encodeDoc(doc));
    expect(back.layers[1].placement).toBe("on:" + back.layers[0].id);
  });
  it("finds the code in a hash", () => {
    expect(codeFromHash("#d=1abc_-")).toBe("1abc_-");
    expect(codeFromHash("#x=1&d=1abc")).toBe("1abc");
    expect(codeFromHash("")).toBe(null);
  });
  it("rejects junk", async () => {
    await expect(decodeDoc("9zzz")).rejects.toThrow();
  });
});
