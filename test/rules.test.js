import { describe, it, expect } from "vitest";
import { createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";
import { checkTinctures } from "../src/rules.js";

describe("rule of tincture", () => {
  it("flags colour on colour and metal on metal", () => {
    const x = createDoc("strict"); x.field.tinctures = ["gules"];
    x.layers.push(ordinaryLayer("bend", "azure"));
    expect(checkTinctures(x)[0]).toMatchObject({ level: "violation", rule: "colour on colour" });
    x.layers[0].tincture = "or"; x.field.tinctures = ["argent"];
    expect(checkTinctures(x)[0].rule).toBe("metal on metal");
  });
  it("passes metal on colour, furs and proper", () => {
    const x = createDoc("strict"); x.field.tinctures = ["ermine"];
    x.layers.push(ordinaryLayer("chevron", "gules"), chargeLayer("mullet", "or", { count: 3 }));
    expect(checkTinctures(x)).toEqual([]);
  });
  it("checks charges against the ordinary they lie on", () => {
    const x = createDoc("strict"); x.field.tinctures = ["azure"];
    const f = ordinaryLayer("fess", "or");
    x.layers.push(f, chargeLayer("roundel", "argent", { count: 3, placement: "on:" + f.id }));
    expect(checkTinctures(x)[0].rule).toBe("metal on metal");
  });
  it("exempts a charge lying across a party field", () => {
    const x = createDoc("strict"); x.field = { type: "per-pale", tinctures: ["or", "azure"] };
    x.layers.push(chargeLayer("mullet", "gules"));
    expect(checkTinctures(x)).toEqual([]);
  });
  it("notes a chief cousu", () => {
    const x = createDoc("strict"); x.field.tinctures = ["gules"];
    x.layers.push(ordinaryLayer("chief", "azure"));
    expect(checkTinctures(x)[0].message).toMatch(/cousu/);
  });
  it("whimsy mode only warns about low contrast", () => {
    const x = createDoc("whimsy"); x.field.tinctures = ["#ffde00"];
    x.layers.push(chargeLayer("rocket", "#fff4dc"));
    expect(checkTinctures(x)[0]).toMatchObject({ level: "advice", rule: "low contrast" });
  });
});
