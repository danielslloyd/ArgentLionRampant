import { describe, it, expect } from "vitest";
import { styleEdge } from "../src/geometry/lines.js";
import { arrangeGroup, rowPattern } from "../src/geometry/arrange.js";
import { createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";
import { layout } from "../src/render/svg.js";
import { widthAt } from "../src/geometry/shapes.js";

describe("geometry", () => {
  it("lines of partition keep their endpoints", () => {
    for (const st of ["wavy", "indented", "embattled", "engrailed", "nebuly", "dovetailed"]) {
      const out = styleEdge([[0, 0], [600, 0]], st, 600);
      expect(out[0]).toEqual([0, 0]);
      expect(out[out.length - 1]).toEqual([600, 0]);
    }
  });
  it("heraldic row patterns", () => {
    expect(rowPattern(3)).toEqual([2, 1]);
    expect(rowPattern(6)).toEqual([3, 2, 1]);
    expect(rowPattern(10)).toEqual([4, 3, 2, 1]);
  });
  it("charges stay inside a heater shield", () => {
    const d = createDoc("strict");
    d.layers.push(chargeLayer("mullet", "or", { count: 6 }));
    const L = layout(d);
    for (const p of L.charges[d.layers[0].id]) {
      const [a, b] = widthAt("heater", L.ctx.W, L.ctx.H, p.y + p.s / 2);
      expect(p.x - p.s / 2).toBeGreaterThanOrEqual(a - 1);
      expect(p.x + p.s / 2).toBeLessThanOrEqual(b + 1);
    }
  });
  it("charges on a bordure stay inside every shield, even at full size", () => {
    for (const shape of ["heater", "french", "iberian", "kite", "lozenge", "oval"]) {
      for (const count of [5, 8, 12]) {
        const d = createDoc("strict");
        d.shape = shape;
        const b = ordinaryLayer("bordure", "or");
        d.layers.push(b, chargeLayer("quatrefoil", "vert", { count, size: 2, placement: "on:" + b.id }));
        const L = layout(d);
        const { W, H } = L.ctx;
        for (const p of L.charges[d.layers[1].id]) {
          // the disc the charge fits in must sit inside the outline
          const r = p.s / 2 * 0.95;
          for (let k = -6; k <= 6; k++) {
            const dy = (r * k) / 6, dx = Math.sqrt(r * r - dy * dy);
            const [a, bb] = widthAt(shape, W, H, Math.min(H - 0.01, Math.max(0.01, p.y + dy)));
            expect(p.x - dx, `${shape} x${count}`).toBeGreaterThanOrEqual(a - 1);
            expect(p.x + dx, `${shape} x${count}`).toBeLessThanOrEqual(bb + 1);
          }
        }
      }
    }
  });
  it("the French shield narrows to its point", () => {
    expect(widthAt("french", 600, 700, 700 * 0.5)).toEqual([0, 600]);
    const [a, b] = widthAt("french", 600, 700, 700 * 0.96);
    expect(b - a).toBeLessThan(600 * 0.1);
    expect((a + b) / 2).toBeCloseTo(300);
  });
  it("charges between a fess go two above and one below", () => {
    const d = createDoc("strict");
    const f = ordinaryLayer("fess", "or");
    d.layers.push(f, chargeLayer("mullet", "argent", { count: 3 }));
    const L = layout(d);
    const slots = L.charges[d.layers[1].id];
    const fy = L.ctx.fy;
    expect(slots.filter((p) => p.y < fy).length).toBe(2);
    expect(slots.filter((p) => p.y > fy).length).toBe(1);
  });
  it("a chief shrinks the field", () => {
    const d = createDoc("strict");
    d.layers.push(ordinaryLayer("chief", "or"));
    expect(layout(d).ctx.field.y).toBeGreaterThan(100);
  });
  void arrangeGroup;
});
