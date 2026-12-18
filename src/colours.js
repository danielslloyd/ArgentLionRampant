// Set the tincture behind one colour word of the blazon. A ref is "field:<slot>" or
// "<layer id>:tincture|second|fim", as blazonSegments() reports it.
export function setTinctureRef(doc, ref, value) {
  const i = ref.lastIndexOf(":");
  const owner = ref.slice(0, i), slot = ref.slice(i + 1);
  if (owner === "field") {
    doc.field.tinctures[Number(slot)] = value;
    return;
  }
  const l = doc.layers.find((x) => x.id === owner);
  if (!l) return;
  if (slot === "tincture") l.tincture = value;
  else if (slot === "second") l.second = value;
  else if (slot === "fim" && l.fimbriation) l.fimbriation.tincture = value;
}
