// Background pictures for the slides. A picture can be assigned to one source (prefs.bg.map[sourceId]) or to all sources (prefs.bg.all).
// The image sits in #bgImage above the theme's own art and below the content, with a dark/light scrim (#bgScrim) so text stays readable.
// Pictures are stored in IndexedDB (bgstore.js); only pictures that are assigned somewhere are kept, everything else is deleted (gc()).
import { byId, deck } from "./dom.js";
import { prefs, savePrefs } from "./prefs.js";
import { bgGet, bgAll, bgDelete } from "./bgstore.js";
import { T } from "./i18n.js";

export const DIM_LEVELS = [{label: T("None"), value: 0}, {label: T("Light"), value: 0.25}, {label: T("Medium"), value: 0.45}, {label: T("Strong"), value: 0.65}];
const DEFAULT_DIM = 2;   // Medium

export function bgPrefs() {
  if (!prefs.bg) prefs.bg = {map: {}, all: null, dim: DEFAULT_DIM, dimMap: {}, scope: "source", dv: 2};
  if (!prefs.bg.dimMap) prefs.bg.dimMap = {};   // dimming per slide; b.dim is the level of every slide that has no own one
  if (prefs.bg.dv !== 2) { prefs.bg.dim = Math.min((prefs.bg.dim || 0) + 1, DIM_LEVELS.length - 1); prefs.bg.dv = 2; }   // "None" was added in front
  return prefs.bg;
}

/** The dimming level (index in DIM_LEVELS) of a slide: its own, else the default level. */
export const dimOf = card => { const b = bgPrefs(); return (card && b.dimMap[card.id]) ?? b.dim; };

/** The picture key in effect for a source: its own, else the "all sources" one, else none. */
export const keyFor = card => { const b = prefs.bg; return b ? (card && b.map[card.id]) || b.all || null : null; };

const urls = new Map();            // key -> {url, credit, creditUrl}: object URLs of the pictures in use
let shown, token = 0;           // shown: key on screen (null = none); undefined = unknown, redraw

async function load(key) {
  if (urls.has(key)) return urls.get(key);
  const record = await bgGet(key);
  if (!record) return null;
  const info = {url: URL.createObjectURL(record.blob), credit: record.credit || "", creditUrl: record.creditUrl || ""};
  urls.set(key, info);
  return info;
}

const warm = new Map();   // key -> Image: pictures already decoded, so showing one does not decode a 1920x1080 JPEG on the main thread during the slide switch (kept to the slides around the one on screen)
async function decoded(key) {
  const info = await load(key);
  if (!info) return null;
  let img = warm.get(key);
  if (!img) {
    img = new Image();
    img.src = info.url;
    warm.set(key, img);
    try { await img.decode(); } catch (error) {}   // a failed decode just means it is decoded when drawn
  }
  return info;
}

let prefetchTimer = 0;
/** After a switch settles, decode the pictures of the slides next to the one on screen (and free the ones further away). */
export function prefetchBackgrounds(cards, index) {
  if (!cards.length) return;
  clearTimeout(prefetchTimer);
  prefetchTimer = setTimeout(async () => {
    const wanted = [0, 1, -1].map(d => keyFor(cards[(index + d + cards.length) % cards.length])).filter(Boolean);
    for (const key of [...warm.keys()]) if (!wanted.includes(key)) warm.delete(key);
    for (const key of new Set(wanted)) await decoded(key);
  }, 350);
}

/** Called by render(): show the picture that belongs to the selected source (cheap when nothing changes). */
export async function applyBackground(card) {
  const dim = DIM_LEVELS[prefs.bg ? dimOf(card) : DEFAULT_DIM]?.value ?? 0.45;
  if (deck.style.getPropertyValue("--bg-dim") !== String(dim)) deck.style.setProperty("--bg-dim", String(dim));
  const key = keyFor(card);
  if (key === shown) return;
  shown = key;
  const mine = ++token;
  const image = byId("bgImage"), credit = byId("bgCredit");
  if (!key) { image.hidden = true; image.style.backgroundImage = ""; credit.hidden = true; return; }
  const info = await decoded(key);
  if (mine !== token) return;
  if (!info) { image.hidden = true; credit.hidden = true; return; }   // the file is gone (storage cleared)
  image.style.backgroundImage = 'url("' + info.url + '")';
  image.hidden = false;
  credit.textContent = info.credit;
  credit.hidden = !info.credit;
}

/** Forget what is shown so the next applyBackground() redraws (after assignments change). */
export function resetBackground() { shown = undefined; }

export function assignBackground(scope, cardId, key) {
  const b = bgPrefs();
  if (scope === "all") { b.all = key; b.map = {}; } else b.map[cardId] = key;   // "all sources" replaces the per-source pictures
  savePrefs();
  resetBackground();
  return gc();
}

export function removeBackground(scope, cardId) {
  const b = bgPrefs();
  if (scope === "all") { b.all = null; b.map = {}; b.dimMap = {}; } else { delete b.map[cardId]; delete b.dimMap[cardId]; }
  savePrefs();
  resetBackground();
  return gc();
}

/** Delete every stored picture that no source uses any more (starred ones are kept). */
export async function gc() {
  const b = bgPrefs();
  const used = new Set([b.all, ...Object.values(b.map)].filter(Boolean));
  try {
    for (const record of await bgAll()) {
      if (used.has(record.key) || record.starred) continue;   // starred pictures stay even when no source uses them
      await bgDelete(record.key);
      const info = urls.get(record.key);
      if (info) { URL.revokeObjectURL(info.url); urls.delete(record.key); }
    }
  } catch (error) {}
}

export const currentKey = card => keyFor(card);
