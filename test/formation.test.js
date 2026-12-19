import { describe, it, expect } from "vitest";
import { createDoc, chargeLayer } from "../src/model.js";
import { layout, renderDoc } from "../src/render/svg.js";
import { encodeParams, decodeParams } from "../src/share.js";

const slotsOf = (extra) => {
  const d = createDoc("strict");
  const l = chargeLayer("mullet", "or", { count: 2, arrangement: "in-annulo", ...extra });
  d.layers.push(l);
  return { d, l, slots: layout(d).charges[l.id] };
};

describe("charge formations", () => {
  it("spacing scales distances from the centre and turning keeps them", () => {
    const base = slotsOf({}).slots;
    const wide = slotsOf({ spread: 1.25 }).slots;
    const turned = slotsOf({ turn: 90 }).slots;
    const gap = (s) => Math.hypot(s[0].x - s[1].x, s[0].y - s[1].y);
    expect(gap(wide)).toBeCloseTo(gap(base) * 1.25, 3);
    expect(gap(turned)).toBeCloseTo(gap(base), 3);
    // a pair top and bottom, turned a quarter, sits side by side
    expect(Math.abs(base[0].y - base[1].y)).toBeGreaterThan(1);
    expect(turned[0].y).toBeCloseTo(turned[1].y, 3);
  });

  it("spreading a set past the edge draws it back inside", () => {
    const base = slotsOf({}).slots;
    const wide = slotsOf({ spread: 3 }).slots;
    const gap = (s) => Math.hypot(s[0].x - s[1].x, s[0].y - s[1].y);
    expect(gap(wide)).toBeGreaterThan(gap(base));
    expect(gap(wide)).toBeLessThan(gap(base) * 3);
  });

  it("pairs face each other or turn their backs", () => {
    const { slots } = slotsOf({ arrangement: "in-fess", pairing: "respectant" });
    const [left, right] = [...slots].sort((a, b) => a.x - b.x);
    expect(left.f).toBe(true);
    expect(right.f).toBe(false);
    const add = slotsOf({ arrangement: "in-fess", pairing: "addorsed" }).slots.sort((a, b) => a.x - b.x);
    expect(add[0].f).toBe(false);
    expect(add[1].f).toBe(true);
  });

  it("leaves designs without formation settings as they were", () => {
    const { d } = slotsOf({ arrangement: "rows", count: 3 });
    expect(renderDoc(d)).toBe(renderDoc(d));
    const svg = renderDoc(d);
    expect(svg).not.toContain("scale(-1 1)");
  });

  it("survives a share link", () => {
    const { d } = slotsOf({ spread: 1.4, turn: -45, pairing: "respectant", facing: "in" });
    const back = decodeParams(encodeParams(d)).doc.layers[0];
    expect(back).toMatchObject({ spread: 1.4, turn: -45, pairing: "respectant", facing: "in" });
    const f = createDoc("strict");
    f.layers.push(chargeLayer("mullet", "or", { count: 2, arrangement: "free", positions: [{ x: 0.3, y: 0.4, s: 1, r: 0, f: true }, { x: 0.7, y: 0.4, s: 1, r: 0 }] }));
    const pos = decodeParams(encodeParams(f)).doc.layers[0].positions;
    expect(pos[0].f).toBe(true);
    expect(pos[1].f).toBeUndefined();
  });
});
