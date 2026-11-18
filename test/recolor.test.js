import { describe, it, expect } from "vitest";
import { processSvg } from "../tools/svg-recolor.mjs";

// Fixtures shaped like the two main Commons styles: grey-template line art and coloured arms.
const GREY = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="500" height="600" viewBox="0 0 500 600"><metadata>x</metadata><g inkscape:label="Layer 1"><path id="body" style="fill:#e6e6e6;stroke:#000000;stroke-width:3" d="M10 10L490 10L490 590L10 590Z M50 50 L100 100 L60 120Z"/><path style="fill:#b3b3b3" d="M20 20L60 20L60 60Z"/><path fill="#000" d="M30 30h10v10h-10z"/><script>alert(1)</script></g></svg>`;
const COLOURED = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#e20909" stroke="#000" d="M10 10C30 0 70 0 90 10L90 90C70 100 30 100 10 90Z M20 20L80 20L80 80L20 80Z M30 30L70 30L70 70Z"/><path fill="#2b5df2" d="M40 40L45 45L40 50Z"/><image href="http://example.com/x.png"/></svg>`;

describe("svg recolour pipeline", () => {
  it("maps a grey template to main, shade and ink", () => {
    const r = processSvg(GREY, { second: true });
    expect(r.svg).toContain("__MAIN__");
    expect(r.svg).toContain("__SHADE__");
    expect(r.svg).toContain("__INK__");
    expect(r.svg).not.toMatch(/script|metadata|inkscape/i);
    expect(r.svg).toContain('id="__P__');
    expect(r.vb).toEqual([500, 600]);
  });
  it("maps coloured arms to main and second, strips external images", () => {
    const r = processSvg(COLOURED, { second: true });
    expect(r.svg).toContain("__MAIN__");
    expect(r.svg).toContain("__SECOND__");
    expect(r.hasSecond).toBe(true);
    expect(r.svg).not.toContain("example.com");
  });
  it("folds detail colours into main when the charge has no second slot", () => {
    const r = processSvg(COLOURED, { second: false });
    expect(r.svg).not.toContain("__SECOND__");
  });
});
