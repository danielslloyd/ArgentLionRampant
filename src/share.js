// Share links: a whole design packed into the URL hash as #d=<code>.
// Code = "1" (format version) + base64url(deflate-raw(JSON)), or "0" + base64url(JSON) where
// CompressionStream is missing. Layer ids are shortened, since they only need to be unique.
import { normalizeDoc } from "./model.js";

const HAS_ZIP = typeof CompressionStream === "function" && typeof DecompressionStream === "function";

function toB64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

// Drop what the link doesn't need and give layers ids a, b, c… (fixing "on:<id>" placements to match).
export function compactDoc(doc) {
  const ids = new Map(doc.layers.map((l, i) => [l.id, i.toString(36)]));
  const { format, version, ...rest } = doc;
  void format; void version;
  return {
    ...rest,
    layers: doc.layers.map((l) => {
      const out = { ...l, id: ids.get(l.id) };
      if (typeof l.placement === "string" && l.placement.startsWith("on:")) out.placement = "on:" + (ids.get(l.placement.slice(3)) ?? l.placement.slice(3));
      return out;
    }),
  };
}

export async function encodeDoc(doc) {
  const bytes = new TextEncoder().encode(JSON.stringify(compactDoc(doc)));
  if (!HAS_ZIP) return "0" + toB64url(bytes);
  return "1" + toB64url(await pipe(bytes, new CompressionStream("deflate-raw")));
}

export async function decodeDoc(code) {
  const v = code[0], body = code.slice(1);
  let bytes = fromB64url(body);
  if (v === "1") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  else if (v !== "0") throw new Error("Unknown share-link version");
  return normalizeDoc(JSON.parse(new TextDecoder().decode(bytes)));
}

// The design code in a URL hash, or null.
export function codeFromHash(hash) {
  const m = /^#?(?:.*&)?d=([A-Za-z0-9_-]+)/.exec(hash || "");
  return m ? m[1] : null;
}

export async function shareUrl(doc, base = location.href) {
  const u = new URL(base);
  u.hash = "d=" + (await encodeDoc(doc));
  return u.toString();
}
