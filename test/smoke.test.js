import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { randomDoc } from "../src/random.js";
import { renderDoc } from "../src/render/svg.js";
import { blazon } from "../src/blazon.js";
import { checkTinctures } from "../src/rules.js";

const OUT = process.env.SMOKE_OUT;

describe("smoke: random designs render in every mode", () => {
  for (const mode of ["strict", "fantasy", "whimsy", "modern"]) {
    it(mode, () => {
      const cells = [];
      for (let i = 1; i <= 24; i++) {
        const doc = randomDoc(mode, "any", i * 7919);
        const svg = renderDoc(doc, { idPrefix: `s${i}` });
        expect(svg).toMatch(/^<svg/);
        expect(svg).not.toMatch(/NaN|undefined/);
        const b = blazon(doc);
        expect(b.length).toBeGreaterThan(3);
        const issues = checkTinctures(doc);
        if (mode === "strict") expect(issues.filter((x) => x.level === "violation")).toEqual([]);
        cells.push(`<figure><div class="f">${svg}</div><figcaption>${b.replace(/</g, "&lt;")}${issues.length ? "<br><b>" + issues.map((x) => x.message).join(" ") + "</b>" : ""}</figcaption></figure>`);
      }
      if (OUT) fs.writeFileSync(`${OUT}/smoke-${mode}.html`, `<!doctype html><meta charset=utf-8><style>body{font:11px sans-serif;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:8px;background:#ddd}figure{margin:0;background:#fff;padding:6px}.f svg{width:100%;height:150px}</style>${cells.join("")}`);
    });
  }
});
