// One portrait card in the DOM: the hover's single element (overlay.mjs) and every pinned card (pins.mjs) are built and
// filled here, so both look the same (styles/module.css, class .mhp-hover).
//
//   <div class="mhp-hover" data-frame="family|simple|none" style="--mhp-accent">
//     <div class="mhp-card"> <div class="mhp-media"> <div class="mhp-layer">[img|video][canvas.mhp-depth]</div> </div>
//       <div class="mhp-plate"><span class="mhp-name"></span></div> <div class="mhp-badges"></div> </div>
//   </div>
// .mhp-media is the visible box (the crop's shape) and clips; .mhp-layer is the whole picture inside it (core/crop.mjs),
// so the flat picture and the depth canvas are cropped alike.
import { cropView } from "./core/crop.mjs";

/** A new card element (not in the document yet). */
export function createCard(className = "") {
  const root = document.createElement("div");
  root.className = `mhp-hover ${className}`.trim();
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `<div class="mhp-card"><div class="mhp-media"><div class="mhp-layer"></div></div><div class="mhp-plate"><span class="mhp-name"></span></div><div class="mhp-badges"></div></div>`;
  const q = (s) => root.querySelector(s);
  return { root, card: q(".mhp-card"), media: q(".mhp-media"), layer: q(".mhp-layer"), plate: q(".mhp-plate"), nameEl: q(".mhp-name"), badgesEl: q(".mhp-badges") };
}

/** The box's aspect (w / h) for a picture of `w` x `h` under a crop preset. */
export const cardAspect = (w, h, crop = "full") => cropView(crop, w / Math.max(1, h)).aspect;

/** Put the media element in (removing any other picture; the depth canvas stays) and set name, badges, frame, accent, crop. */
export function fillCard(c, { el, w, h, name = "", badges = [], frame = "family", accent = "", crop = "full" }) {
  const v = cropView(crop, w / Math.max(1, h));
  const ls = c.layer.style;
  ls.left = `${v.layer.left}%`; ls.top = `${v.layer.top}%`; ls.width = `${v.layer.width}%`; ls.height = `${v.layer.height}%`;
  c.root.dataset.crop = crop;
  if (c.layer.firstElementChild !== el) {
    for (const old of [...c.layer.children]) if (!old.classList.contains("mhp-depth")) { if (old.tagName === "VIDEO") old.pause(); old.remove(); }
    c.layer.prepend(el);
  }
  c.nameEl.textContent = name;
  c.plate.hidden = !name;
  c.badgesEl.replaceChildren(...badges.map((b) => {
    const i = document.createElement("span");
    i.className = `mhp-badge mhp-badge-${b}`;
    i.textContent = game.i18n.localize(`MHP.Badge.${b}`);
    return i;
  }));
  c.root.dataset.frame = frame;
  if (accent) c.root.style.setProperty("--mhp-accent", accent); else c.root.style.removeProperty("--mhp-accent");
  return v;
}

/** Place the card at a viewport rect {x, y, w, h}. */
export function placeCard(c, r) {
  const s = c.root.style;
  s.left = `${r.x}px`; s.top = `${r.y}px`; s.width = `${r.w}px`; s.height = `${r.h}px`;
}

/** Take the pictures out of a card (videos paused); the depth canvas stays. */
export function emptyCard(c) {
  for (const el of [...c.layer.children]) { if (el.tagName === "VIDEO") el.pause(); if (!el.classList.contains("mhp-depth")) el.remove(); }
}
