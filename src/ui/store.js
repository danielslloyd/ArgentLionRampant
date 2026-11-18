// App state with undo/redo and autosave.
import { createDoc, normalizeDoc, clone } from "../model.js";

const KEY = "alr:doc:v1";
const listeners = new Set();

export const state = {
  doc: load() || createDoc("strict"),
  selected: null,
  view: "flat",
  history: [],
  future: [],
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? normalizeDoc(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state.doc)); } catch { /* storage unavailable */ }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(kind) {
  for (const fn of listeners) fn(kind);
}

let lastMergeKey = null, lastMergeAt = 0;

/**
 * Change the document. kind: "all" re-renders panels, "canvas" only the stage (for sliders/drags).
 * mergeKey: consecutive edits with the same key within 800ms share one undo step.
 */
export function change(mutator, { kind = "all", mergeKey = null } = {}) {
  const now = Date.now();
  const merge = mergeKey && mergeKey === lastMergeKey && now - lastMergeAt < 800;
  if (!merge) {
    state.history.push(clone(state.doc));
    if (state.history.length > 200) state.history.shift();
    state.future = [];
  }
  lastMergeKey = mergeKey;
  lastMergeAt = now;
  mutator(state.doc);
  save();
  emit(kind);
}

export function replaceDoc(doc) {
  state.history.push(clone(state.doc));
  state.future = [];
  state.doc = normalizeDoc(doc);
  if (state.selected && !state.doc.layers.some((l) => l.id === state.selected)) state.selected = null;
  save();
  emit("all");
}

export function undo() {
  if (!state.history.length) return;
  state.future.push(clone(state.doc));
  state.doc = state.history.pop();
  lastMergeKey = null;
  save();
  emit("all");
}

export function redo() {
  if (!state.future.length) return;
  state.history.push(clone(state.doc));
  state.doc = state.future.pop();
  lastMergeKey = null;
  save();
  emit("all");
}

export function selectLayer(id) {
  state.selected = id;
  emit("all");
}

export function setView(v) {
  state.view = v;
  emit("view");
}
