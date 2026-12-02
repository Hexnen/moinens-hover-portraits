// Pinned portraits (phase 4): the "pin" key (or api.pin) leaves the shown portrait on screen as its own card where it
// stood, and the hover goes on with other tokens; several may stand at once (PIN_MAX, the oldest goes first). A pinned card
// is flat (the module keeps ONE WebGL context, for the live hover) and static; a click on it, or the pin key on its token
// again, takes it down. Local only. The live hover avoids pinned cards (overlay.mjs passes rects() as obstacles).
import { createCard, fillCard, placeCard } from "./card.mjs";

export const PIN_MAX = 6;
const pins = new Map();   // key (token id) -> {c, key, src, rect}

/** A copy of a shown media element for a card of its own (a decoded <img> comes from the memory cache at once). */
function copyOf(m) {
  if (!m.video) { const el = m.el.cloneNode(false); el.style.cssText = ""; return el; }
  const v = document.createElement("video");
  Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true, src: m.el.currentSrc || m.el.src });
  v.setAttribute("muted", "");
  v.play?.().catch(() => {});
  return v;
}

/**
 * Pin a shown portrait. `shot` = presenter.snapshot() ({key, src, m, name, badges, frame, accent, crop}); `rect` = where
 * it stands (overlay.box()). @returns {boolean}
 */
export function pin(shot, rect) {
  if (!shot?.m || !rect) return false;
  unpin(shot.key);
  while (pins.size >= PIN_MAX) unpin(pins.keys().next().value);
  const c = createCard("mhp-pin");
  fillCard(c, { el: copyOf(shot.m), w: shot.m.w, h: shot.m.h, name: shot.name, badges: shot.badges, frame: shot.frame, accent: shot.accent, crop: shot.crop });
  placeCard(c, rect);
  c.root.dataset.key = shot.key;
  c.root.setAttribute("aria-hidden", "false");
  c.root.title = game.i18n.localize("MHP.Pin.Close");
  const mark = document.createElement("i");
  mark.className = "fa-solid fa-thumbtack mhp-pin-mark";
  c.card.append(mark);
  c.root.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); unpin(shot.key); });
  c.root.classList.add("mhp-on");
  document.body.append(c.root);
  pins.set(shot.key, { c, key: shot.key, src: shot.src, rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h } });
  return true;
}

/** Take one pin down (fades out). @returns {boolean} there was one */
export function unpin(key) {
  const p = pins.get(key);
  if (!p) return false;
  pins.delete(key);
  const el = p.c.root;
  el.classList.remove("mhp-on");
  setTimeout(() => { for (const v of el.querySelectorAll("video")) v.pause(); el.remove(); }, 260);
  return true;
}

export function clear() { for (const k of [...pins.keys()]) unpin(k); }
export const has = (key) => pins.has(key);
export const keys = () => [...pins.keys()];
/** Boxes of the pinned cards (obstacles for the live hover). */
export const rects = () => [...pins.values()].map((p) => p.rect);
export const list = () => [...pins.values()].map((p) => ({ key: p.key, src: p.src, rect: { ...p.rect } }));
