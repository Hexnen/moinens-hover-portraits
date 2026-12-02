// The ONE hover element (proposal §3.5: a single persistent DOM node, never an ApplicationV2 rendered per hover). It
// places a box (core/placement.mjs on the measured screen), swaps in an already-decoded media element, writes the name
// plate and badges, and fades in / out with CSS. The tilt (CSS) and the depth canvas are set by the caller.
//
//   <div id="mhp-hover" class="mhp-hover" data-frame="family|simple|none">
//     <div class="mhp-card"> <div class="mhp-media">[img|video][canvas.mhp-depth]</div>
//       <div class="mhp-plate"><span class="mhp-name"></span></div> <div class="mhp-badges"></div> </div>
//   </div>
import { EXIT_MS } from "./constants.mjs";
import { place, sizeFor } from "./core/placement.mjs";
import { viewport, obstacles } from "./screen.mjs";

let root = null, card = null, media = null, plate = null, nameEl = null, badgesEl = null, exitT = 0;
let rect = null;
const onClickFns = new Set();

function build() {
  if (root?.isConnected) return root;
  root = document.createElement("div");
  root.id = "mhp-hover";
  root.className = "mhp-hover";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `<div class="mhp-card"><div class="mhp-media"></div><div class="mhp-plate"><span class="mhp-name"></span></div><div class="mhp-badges"></div></div>`;
  card = root.querySelector(".mhp-card");
  media = root.querySelector(".mhp-media");
  plate = root.querySelector(".mhp-plate");
  nameEl = root.querySelector(".mhp-name");
  badgesEl = root.querySelector(".mhp-badges");
  root.addEventListener("click", (ev) => { for (const fn of onClickFns) fn(ev); });
  document.body.append(root);
  return root;
}

/** fn(event) on a click on the portrait (only reachable while pinned: pointer-events are off otherwise). */
export function onClick(fn) { onClickFns.add(fn); return () => onClickFns.delete(fn); }

/**
 * Show a picture. `m` = {el, w, h, video}; `token` = the token's screen box (avoided by "auto"); `size` = cfg().size;
 * `badges` = keys of MHP.Badge.*. Returns the placed box.
 */
export function present({ m, name = "", badges = [], frame = "family", position = "auto", size, token = null }) {
  build();
  clearTimeout(exitT); exitT = 0;
  const vp = viewport();
  const box = sizeFor({ vw: vp.w, vh: vp.h, pct: size.pct, maxPx: size.maxPx, aspect: m.w / Math.max(1, m.h) });
  rect = place({ position, size: box, viewport: vp, obstacles: obstacles(), token });
  const s = root.style;
  s.left = `${rect.x}px`; s.top = `${rect.y}px`; s.width = `${rect.w}px`; s.height = `${rect.h}px`;
  root.dataset.frame = frame;
  root.dataset.pos = rect.pos;
  if (media.firstElementChild !== m.el) {
    for (const old of [...media.children]) if (!old.classList.contains("mhp-depth")) { if (old.tagName === "VIDEO") old.pause(); old.remove(); }
    media.prepend(m.el);
  }
  if (m.video) m.el.play?.().catch(() => {});
  nameEl.textContent = name;
  plate.hidden = !name;
  badgesEl.replaceChildren(...badges.map((b) => {
    const i = document.createElement("span");
    i.className = `mhp-badge mhp-badge-${b}`;
    i.textContent = game.i18n.localize(`MHP.Badge.${b}`);
    return i;
  }));
  card.style.transform = "none";
  root.classList.add("mhp-on");
  return rect;
}

/** Fade out; the media leaves the DOM after the fade (a video is paused). */
export function dismiss() {
  if (!root) return;
  root.classList.remove("mhp-on", "mhp-pinned");
  clearTimeout(exitT);
  exitT = setTimeout(() => {
    exitT = 0;
    if (root.classList.contains("mhp-on")) return;
    for (const el of [...media.children]) { if (el.tagName === "VIDEO") el.pause(); if (!el.classList.contains("mhp-depth")) el.remove(); }
  }, EXIT_MS + 20);
}

export const showing = () => !!root?.classList.contains("mhp-on");
export const box = () => rect;
/** The element the depth canvas goes into (over the picture). */
export const mediaHost = () => (build(), media);
/** CSS transform of the card ("none" = flat). */
export function tilt(css) { if (card && card.style.transform !== css) card.style.transform = css; }
export function setPinned(on) { root?.classList.toggle("mhp-pinned", !!on); }
