// Tiny DOM helpers.
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return n;
}

export function select(options, value, onChange, attrs = {}) {
  const s = el("select", { class: "sel", ...attrs, onchange: (e) => onChange(e.target.value) });
  for (const o of options) {
    const [v, label, disabled] = Array.isArray(o) ? o : [o, o];
    s.append(el("option", { value: v, selected: String(v) === String(value), disabled }, label));
  }
  return s;
}

export function toast(msg) {
  const t = el("div", { class: "toast", role: "status", text: msg });
  document.body.append(t);
  setTimeout(() => t.remove(), 1800);
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
}

export function dialog({ title, body, footer, wide = true, onClose }) {
  const close = () => { ov.remove(); document.removeEventListener("keydown", esc); onClose?.(); };
  const esc = (e) => { if (e.key === "Escape") close(); };
  const header = el("header", {}, el("h3", { text: title }));
  if (Array.isArray(body?.tools)) header.append(...body.tools);
  header.append(el("button", { class: "btn ghost", "aria-label": "Close", onclick: close }, "✕"));
  const box = el("div", { class: "dialog" + (wide ? "" : " narrow"), role: "dialog", "aria-modal": "true", "aria-label": title }, header, el("div", { class: "body" }, body?.node || body), footer ? el("footer", {}, ...footer(close)) : null);
  const ov = el("div", { class: "overlay", onclick: (e) => { if (e.target === ov) close(); } }, box);
  document.body.append(ov);
  document.addEventListener("keydown", esc);
  return { close, box };
}
