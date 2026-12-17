import { describe, it, expect } from "vitest";
import { ClothSim } from "../src/render/cloth/sim.js";

describe("cloth simulation", () => {
  for (const hang of ["pole", "bar"]) {
    it(`${hang}: settles deterministically, stays finite and keeps its pinned edge`, () => {
      const a = new ClothSim(1.5, hang), b = new ClothSim(1.5, hang);
      a.settle(3); b.settle(3);
      expect(Array.from(a.pos)).toEqual(Array.from(b.pos));
      expect(a.pos.every(Number.isFinite)).toBe(true);
      const k = hang === "pole" ? a.nx * (a.ny - 1) : a.nx - 1; // bottom of hoist / right of top edge
      expect(a.pinned[k]).toBe(1);
      expect(a.pos[k * 3]).toBeCloseTo(hang === "pole" ? 0 : a.cw, 5);
      // no particle wanders far from the cloth's size
      for (let i = 0; i < a.pos.length; i++) expect(Math.abs(a.pos[i])).toBeLessThan(2);
    });
  }
});
