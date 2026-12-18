import { describe, it, expect } from "vitest";
import { createDoc, ordinaryLayer, chargeLayer } from "../src/model.js";
import { blazon, blazonSegments } from "../src/blazon.js";
import { setTinctureRef } from "../src/colours.js";

const d = (mode = "strict") => createDoc(mode);

describe("blazon", () => {
  it("plain field with a single charge", () => {
    const x = d(); x.field.tinctures = ["gules"];
    x.layers.push(chargeLayer("mullet", "or"));
    expect(blazon(x)).toBe("Gules, a mullet Or.");
  });
  it("names roundels by tincture and drops the tincture word", () => {
    const x = d(); x.field.tinctures = ["azure"];
    x.layers.push(chargeLayer("roundel", "or", { count: 3 }));
    expect(blazon(x)).toBe("Azure, three bezants.");
    x.layers[0].tincture = "gules";
    expect(blazon(x)).toBe("Azure, three torteaux.");
  });
  it("ordinary between charges, with 'as many' on the ordinary", () => {
    const x = d(); x.field.tinctures = ["azure"];
    const f = ordinaryLayer("fess", "argent", { line: "wavy" });
    x.layers.push(f, chargeLayer("mullet", "or", { count: 3 }), chargeLayer("roundel", "gules", { count: 3, placement: "on:" + f.id }));
    expect(blazon(x)).toBe("Azure, on a fess wavy Argent between three mullets Or as many torteaux.");
  });
  it("party field, counterchanged charge, chief last", () => {
    const x = d(); x.field = { type: "per-pale", tinctures: ["or", "azure"], line: "straight" };
    x.layers.push(chargeLayer("cross-pattee", "counterchanged"), ordinaryLayer("chief", "gules"));
    expect(blazon(x)).toBe("Per pale Or and Azure, a cross pattée counterchanged, a chief Gules.");
  });
  it("patterned fields count their pieces and lines", () => {
    const x = d(); x.field = { type: "barry", tinctures: ["argent", "azure"], count: 10, line: "wavy" };
    expect(blazon(x)).toBe("Barry of ten wavy Argent and Azure.");
  });
  it("semé uses the special terms", () => {
    const x = d(); x.field.tinctures = ["azure"];
    x.layers.push(chargeLayer("fleur-de-lis-o", "or", { arrangement: "semy" }));
    expect(blazon(x)).toBe("Azure semé-de-lis Or.");
    x.layers[0] = chargeLayer("goutte", "or", { arrangement: "semy" });
    expect(blazon(x)).toBe("Argent goutty d'or.".replace("Argent", "Azure"));
  });
  it("diminutives, labels and fimbriation", () => {
    const x = d(); x.field.tinctures = ["argent"];
    x.layers.push(ordinaryLayer("bars", "azure", { count: 2 }), ordinaryLayer("label", "gules", { count: 3 }));
    expect(blazon(x)).toBe("Argent, two bars Azure, a label of three points Gules.");
    const y = d("strict"); y.field.tinctures = ["gules"];
    y.layers.push(ordinaryLayer("cross", "azure", { fimbriation: { tincture: "argent", width: 0.04 } }));
    expect(blazon(y)).toBe("Gules, a cross Azure fimbriated Argent.");
  });
  it("arrangement words and attitude", () => {
    const x = d(); x.field.tinctures = ["or"];
    x.layers.push(chargeLayer("sword-o", "azure", { count: 3, arrangement: "in-fess", rotation: 180 }));
    expect(blazon(x)).toBe("Or, three swords inverted in fess Azure.");
  });
  it("modern mode describes a flag", () => {
    const x = d("modern"); x.field = { type: "tierced-pale", tinctures: ["#0038a8", "#ffffff", "#ce1126"] };
    expect(blazon(x)).toBe("A vertical tricolour of royal blue, white and red.");
  });
});

describe("blazon colour words", () => {
  it("gives each colour word its own slot, even for a repeated tincture", () => {
    const d = createDoc("strict");
    d.field = { type: "plain", tinctures: ["azure", "or"] };
    d.layers = [ordinaryLayer("fess", "argent"), chargeLayer("mullet", "argent", { count: 3 })];
    const segs = blazonSegments(d);
    expect(segs.map((s) => s.text).join("")).toBe(blazon(d));
    const words = segs.filter((s) => s.ref);
    expect(words.map((s) => s.t)).toEqual(["azure", "argent", "argent"]);
    expect(new Set(words.map((s) => s.ref)).size).toBe(3);
    setTinctureRef(d, words[2].ref, "or");
    expect(d.layers[0].tincture).toBe("argent");
    expect(d.layers[1].tincture).toBe("or");
    expect(blazon(d)[0]).toBe("A");
  });
});
