// The ONE hover element (proposal §3.5: a single persistent DOM node, never an ApplicationV2 rendered per hover). It
// places a card (card.mjs; core/placement.mjs on the measured screen, pinned cards count as obstacles), swaps in an
// already-decoded media element, and fades in / out with CSS. The tilt (CSS) and the depth canvas are set by the caller.
// "At the token": follow() moves the box with the token on a canvas pan / zoom.
import { EXIT_MS } from "./constants.mjs";
import { place, sizeFor } from "./core/placement.mjs";
import { viewport, obstacles } from "./screen.mjs";
import { createCard, fillCard, placeCard, emptyCard, cardAspect } from "./card.mjs";
import { rects as pinnedRects } from "./pins.mjs";

let c = null, exitT = 0;
let rect = null, last = null;   // last: {position, size} of the shown box (follow() re-places it)

function build() {
  if (c?.root.isConnected) return c;
  c = createCard();
  c.root.id = "mhp-hover";
  document.body.append(c.root);
  return c;
}

const placeFor = (position, size, token) => place({ position, size, viewport: viewport(), obstacles: [...obstacles(), ...pinnedRects()], token });

/**
 * Show a picture. `m` = {el, w, h, video}; `token` = the token's screen box (avoided by "auto", followed by "token");
 * `size` = cfg().size; `badges` = keys of MHP.Badge.*; `crop` = a core/crop.mjs preset; `accent` = "#rrggbb" or "".
 * Returns the placed box plus the whole picture's size inside it ({x, y, w, h, pos, layerW, layerH}).
 */
export function present({ m, name = "", badges = [], frame = "family", position = "auto", size, token = null, crop = "full", accent = "" }) {
  build();
  clearTimeout(exitT); exitT = 0;
  const vp = viewport();
  const box = sizeFor({ vw: vp.w, vh: vp.h, pct: size.pct, maxPx: size.maxPx, aspect: cardAspect(m.w, m.h, crop) });
  rect = placeFor(position, box, token);
  last = { position, size: box };
  placeCard(c, rect);
  c.root.dataset.pos = rect.pos;
  const v = fillCard(c, { el: m.el, w: m.w, h: m.h, name, badges, frame, accent, crop });
  if (m.video) m.el.play?.().catch(() => {});
  c.card.style.transform = "none";
  c.root.classList.add("mhp-on");
  return { ...rect, layerW: rect.w * v.scale.x, layerH: rect.h * v.scale.y };
}

/** "At the token": the token moved on screen (pan / zoom): move the box with it. Other positions stay. */
export function follow(token) {
  if (!showing() || last?.position !== "token" || !token) return;
  rect = placeFor("token", last.size, token);
  placeCard(c, rect);
}

/** Fade out; the media leaves the DOM after the fade (a video is paused). */
export function dismiss() {
  if (!c) return;
  c.root.classList.remove("mhp-on");
  clearTimeout(exitT);
  exitT = setTimeout(() => {
    exitT = 0;
    if (!c.root.classList.contains("mhp-on")) emptyCard(c);
  }, EXIT_MS + 20);
}

/** Hide at once, no fade (a pinned copy took its place). */
export function cut() {
  if (!c) return;
  c.root.classList.add("mhp-cut");
  dismiss();
  requestAnimationFrame(() => requestAnimationFrame(() => c?.root.classList.remove("mhp-cut")));
}

export const showing = () => !!c?.root.classList.contains("mhp-on");
export const box = () => rect;
/** The element the depth canvas goes into (the whole picture's layer, under the crop). */
export const mediaHost = () => (build(), c.layer);
/** CSS transform of the card ("none" = flat). */
export function tilt(css) { if (c && c.card.style.transform !== css) c.card.style.transform = css; }
