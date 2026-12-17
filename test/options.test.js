import { describe, it, expect } from "vitest";
import { createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";
import { layout, renderDoc } from "../src/render/svg.js";
import { outlinePath } from "../src/geometry/shapes.js";

describe("gonfalon points", () => {
  it("draws three points by default and any number from 1 to 12", () => {
    const tips = (opt) => (outlinePath("gonfalon", 480, 720, opt).match(/ 720(?=L)/g) || []).length;
    expect(tips({})).toBe(3);
    for (const n of [1, 2, 5, 12]) expect(tips({ points: n })).toBe(n);
    expect(tips({ points: 40 })).toBe(12);
  });
  it("a bordure follows the extra points", () => {
    const d = createDoc("strict");
    d.shape = "gonfalon";
    d.points = 5;
    d.layers.push(ordinaryLayer("bordure", "or"));
    expect(renderDoc(d)).toContain("<svg");
  });
});

describe("axis flags", () => {
  for (const shape of ["pennant", "swallowtail", "burgee"]) {
    it(`${shape}: charges round the bordure start on the axis and are symmetric about it`, () => {
      for (const count of [5, 6]) {
        const d = createDoc("strict");
        d.shape = shape;
        const b = ordinaryLayer("bordure", "argent");
        const c = chargeLayer("roundel", "gules", { count, placement: "on:" + b.id });
        d.layers.push(b, c);
        const L = layout(d);
        const slots = L.charges[c.id];
        const H = L.ctx.H;
        expect(Math.abs(slots[0].y - H / 2)).toBeLessThan(1);
        expect(slots[0].x).toBeGreaterThan(L.ctx.W / 2);
        // every charge has a mirror image across the axis
        for (const p of slots) expect(slots.some((q) => Math.abs(q.x - p.x) < 2 && Math.abs(q.y - (H - p.y)) < 2), `${shape} x${count}`).toBe(true);
      }
    });
  }
});

describe("reverse", () => {
  it("odd rings flip to start at 6 o'clock, even rings move into the gaps", () => {
    const ring = (count, reverse) => {
      const d = createDoc("strict");
      const c = chargeLayer("mullet", "or", { count, arrangement: "in-annulo", reverse });
      d.layers.push(c);
      return { slots: layout(d).charges[c.id], ctx: layout(d).ctx };
    };
    const odd = ring(3, true);
    expect(odd.slots.some((p) => Math.abs(p.x - odd.ctx.fx) < 1 && p.y > odd.ctx.fy)).toBe(true);
    const even = ring(4, true);
    expect(even.slots.map((p) => (Math.round(p.a) + 360) % 360)).toEqual([45, 135, 225, 315]);
  });
  it("reversed charges on a bordure fall between the unreversed ones", () => {
    const pos = (reverse) => {
      const d = createDoc("strict");
      const b = ordinaryLayer("bordure", "argent");
      const c = chargeLayer("roundel", "gules", { count: 8, placement: "on:" + b.id, reverse });
      d.layers.push(b, c);
      return layout(d).charges[c.id];
    };
    const a = pos(false), r = pos(true);
    for (const p of r) expect(Math.min(...a.map((q) => Math.hypot(q.x - p.x, q.y - p.y)))).toBeGreaterThan(20);
  });
});

describe("outline weight", () => {
  it("draws ordinaries and charges of any size with one weight, which a layer can override", () => {
    const d = createDoc("strict");
    const f = ordinaryLayer("fess", "or");
    const big = chargeLayer("mullet", "gules", { size: 1.5 });
    const small = chargeLayer("mullet", "azure", { count: 6, size: 0.5 });
    d.layers.push(f, big, small);
    const L = layout(d);
    const ref = L.ctx.ref;
    const svg = renderDoc(d);
    expect(svg).toContain(`stroke-width="${Math.round(ref * 0.005 * 100) / 100}"`);
    // the charges' symbols carry strokes in their own units that come out at the same weight
    const s1 = L.charges[big.id][0].s, s2 = L.charges[small.id][0].s;
    const want = (s) => Math.round(((ref * 0.005 * 100) / s) * 100) / 100;
    expect(svg).toContain(`stroke-width="${want(s1)}"`);
    expect(svg).toContain(`stroke-width="${want(s2)}"`);
    d.outlineWeight = 2;
    small.outlineWeight = 0;
    const svg2 = renderDoc(d);
    expect(svg2).toContain(`stroke-width="${Math.round(ref * 0.01 * 100) / 100}"`);
    expect(svg2).not.toContain(`stroke-width="${want(s2)}"`);
  });
});

describe("reverse on other arrangements", () => {
  const slotsOf = (fn) => { const d = createDoc("strict"); fn(d); const L = layout(d); return { s: L.charges[d.layers.at(-1).id], ctx: L.ctx }; };
  it("rows of 2 and 1 become 1 and 2", () => {
    const { s } = slotsOf((d) => d.layers.push(chargeLayer("mullet", "or", { count: 3, reverse: true })));
    const top = Math.min(...s.map((p) => p.y));
    expect(s.filter((p) => Math.abs(p.y - top) < 1).length).toBe(1);
  });
  it("charges about a fess go one above and two below", () => {
    const { s, ctx } = slotsOf((d) => d.layers.push(ordinaryLayer("fess", "or"), chargeLayer("mullet", "argent", { count: 3, reverse: true })));
    expect(s.filter((p) => p.y < ctx.fy).length).toBe(1);
    expect(s.filter((p) => p.y > ctx.fy).length).toBe(2);
  });
  it("in chevron is inverted", () => {
    const { s } = slotsOf((d) => d.layers.push(chargeLayer("mullet", "or", { count: 5, arrangement: "in-chevron", reverse: true })));
    expect(s[0].y).toBeGreaterThan(Math.max(...s.slice(1).map((p) => p.y)));
  });
});
