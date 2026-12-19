import { el, dialog } from "./dom.js";
import { allCharges, PENDING_COMMONS } from "../charges/index.js";
import { creditsFor } from "./exporting.js";

export function openCredits(doc) {
  const used = creditsFor(doc);
  const commons = allCharges().filter((c) => c.source?.kind === "commons");
  const art = allCharges().filter((c) => c.source?.kind === "art");
  const hd = allCharges().filter((c) => c.source?.kind === "heraldicon");
  const li = (c) => el("li", {}, el("b", { text: c.name }), " — ", el("a", { href: c.source?.descUrl || c.descUrl, target: "_blank", rel: "noopener" }, c.source?.file || c.file), ` by ${c.source?.author || c.author}, ${c.source?.license || c.license}`);
  const body = el("div", { style: { display: "grid", gap: "12px" } },
    el("p", { class: "hint", text: "Geometry, tinctures, furs, lines of partition and every charge marked “Original” were drawn for this project and are MIT licensed. Charges marked Art are other artwork made for this project. Charges marked WC come from Wikimedia Commons and charges marked HD from Heraldicon (heraldicon.org), each under the licence shown; CC BY-SA charges keep that licence when you share a design that uses them." }),
    el("h4", { text: "In this design" }),
    used.length ? el("ul", { class: "credits-list" }, used.map((c) => c.kind === "art" ? el("li", {}, el("b", { text: c.name }), ` — ${c.author}`) : el("li", {}, el("b", { text: c.name }), " — ", el("a", { href: c.descUrl, target: "_blank", rel: "noopener" }, c.file), ` by ${c.author}, ${c.license}`))) : el("p", { class: "hint", text: "No third-party artwork. The design uses only original drawings." }),
    el("h4", { text: `All Wikimedia Commons charges (${commons.length})` }),
    commons.length ? el("ul", { class: "credits-list" }, commons.map(li)) : el("p", { class: "notice", html: `None downloaded in this build. ${PENDING_COMMONS.length} are curated in <code>tools/commons-sources.json</code>; run <code>npm run assets:commons</code> to fetch them.` }),
    ...(hd.length ? [el("h4", { text: `All Heraldicon charges (${hd.length})` }), el("ul", { class: "credits-list" }, hd.map(li))] : []),
    ...(art.length ? [el("h4", { text: `Other charge artwork (${art.length})` }), el("ul", { class: "credits-list" }, art.map((c) => el("li", {}, el("b", { text: c.name }), ` — ${c.source.author}`)))] : []),
    el("p", { class: "hint", html: 'Interface inspired by <a href="https://ironkings.co/flags/" target="_blank" rel="noopener">Iron Kings Flags</a>; no code or artwork is shared with it.' }));
  dialog({ title: "Credits & licences", body });
}
