// Who sees which picture (proposal §5 with the owner's decisions of 2026-12-02). Pure, no Foundry: scripts/record.mjs turns
// the hovered token into a flat record for THIS viewer, this file decides.
//
// Owner's rules:
//  - the picture is always the actor's portrait (no manual choice, no per-token picture);
//  - a viewer sees it when Foundry would show them that actor's picture (permission >= minPermission, LIMITED by default),
//    plus the hidden / secret / imprecise / hide-flag / disposition rules below;
//  - a masked character (disguise, renamed token or combatant) never shows the base actor's portrait or name to players:
//    only the token's own texture; this holds for "Show to all" too, also when the GM sends it.
// Order for a player: hidden -> not visible -> secret -> imprecise detection -> permission -> hide flag -> disposition.
// The owner of the actor skips the hide flag (unless "also for the owner") and the disposition list.
// The GM sees everything; hidden tokens and disguises get a badge.
// Honesty (§5 point 7): this is hiding in the UI, not security: a player with the console can read any actor.img they hold.
import { masked, nameOf } from "../vendor/identity-pure.mjs";
import { cleanPath } from "../vendor/text-pure.mjs";
import { cleanCrop } from "./crop.mjs";

export const PERM = Object.freeze({ NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 });
export const DISP = Object.freeze({ SECRET: -2, HOSTILE: -1, NEUTRAL: 0, FRIENDLY: 1 });
export const DISPLAY = Object.freeze({ NONE: 0, CONTROL: 10, OWNER_HOVER: 20, HOVER: 30, OWNER: 40, ALWAYS: 50 });
export const IN_COMBAT = Object.freeze(["show", "hide", "turn"]);
export const DISPOSITION_KEYS = Object.freeze({ hostile: DISP.HOSTILE, neutral: DISP.NEUTRAL, friendly: DISP.FRIENDLY });
export const DEFAULTS = Object.freeze({ minPermission: PERM.LIMITED, hideDispositions: Object.freeze([]), inCombat: "show" });

/** A picture path we may put in an <img>/<video>: Talking Heads' cleanPath (Data-relative or http(s); no data:/blob:/
 *  javascript:) and no wildcard (a prototype texture like "tokens/thug-*.webp" is not one file). */
export function usablePath(src) {
  const s = cleanPath(src, 1024);
  return s && !s.includes("*") ? s : "";
}

/** The name a viewer may read: Talking Heads' nameOf without its art display name (that is phase 3): a masked character
 *  only its combatant / token name, else the token's. "" when there is none. */
export function publicNameOf(r) {
  const n = nameOf({ ...r, displayName: "" });
  return n === "?" ? "" : n;
}

/** Foundry's placeholder icons (icons/svg/...svg, e.g. CONST.DEFAULT_TOKEN mystery-man): not a portrait. */
export const isDefaultIcon = (src) => !src || /(^|\/)icons\/svg\/[^/]+\.svg(\?|#|$)/i.test(String(src));

/** Settings from storage (any shape) -> the clean form used here. */
export function cleanSettings(raw = {}) {
  const r = raw && typeof raw === "object" ? raw : {};
  const mp = Number(r.minPermission);
  const hd = Array.isArray(r.hideDispositions) ? r.hideDispositions.filter((k) => Object.hasOwn(DISPOSITION_KEYS, k)) : [];
  return {
    minPermission: [PERM.LIMITED, PERM.OBSERVER, PERM.OWNER].includes(mp) ? mp : DEFAULTS.minPermission,
    hideDispositions: [...new Set(hd)],
    inCombat: IN_COMBAT.includes(r.inCombat) ? r.inCombat : DEFAULTS.inCombat
  };
}

/**
 * The picture of a record when nothing hides it: masked -> the token's texture only; else the actor's portrait, or the
 * token's texture when the portrait is Foundry's placeholder icon (automatic, not a choice). "" = nothing to show.
 */
export function pictureOf(r, { forPlayers = true } = {}) {
  if (!r) return "";
  if (forPlayers && masked(r)) return isDefaultIcon(r.tokenSrc) ? "" : usablePath(r.tokenSrc);
  const actor = usablePath(r.actorImg);
  if (actor && !isDefaultIcon(actor)) return actor;
  const tok = usablePath(r.tokenSrc);
  return tok && !isDefaultIcon(tok) ? tok : "";
}

/** Owner 2026-12-02: a portrait that does not load (404) falls back to the token's art, like a placeholder portrait. The
 *  fallback of a shown picture: the token's texture when it is a usable file and not the picture itself ("" = none; a
 *  masked character already shows its texture, so it has none). */
export function fallbackOf(r, img) {
  const tok = usablePath(r?.tokenSrc);
  return tok && !isDefaultIcon(tok) && tok !== img ? tok : "";
}

/** The crop preset of a shown picture (core/crop.mjs): the actor's own preset only on the actor's portrait. */
export function cropFor(r, img, { forPlayers = true } = {}) {
  if (!img || (forPlayers && masked(r)) || img !== usablePath(r?.actorImg)) return "full";
  return cleanCrop(r?.cropActor) || "full";
}

/** The picture fields of a decision / packet: img, fallback, crop. */
const pictureFields = (r, img, o) => ({ img, fallback: fallbackOf(r, img), crop: cropFor(r, img, o) });

/** May this viewer read the token's name on the canvas while hovering it (TOKEN_DISPLAY_MODES)? */
export function nameVisible(r) {
  if (!r) return false;
  if (r.isGM) return true;
  const m = Number(r.displayName);
  if (m === DISPLAY.HOVER || m === DISPLAY.ALWAYS) return true;
  return !!r.isOwner && (m === DISPLAY.CONTROL || m === DISPLAY.OWNER_HOVER || m === DISPLAY.OWNER);
}

/** May EVERY viewer read the name (for "Show to all")? */
export const namePublic = (r) => [DISPLAY.HOVER, DISPLAY.ALWAYS].includes(Number(r?.displayName));

const no = (why) => ({ show: false, why, img: "", fallback: "", crop: "full", name: "", badges: [], masked: false });

/** The combat rule (all viewers, the GM too): "show" | "hide" in a started combat | "turn" = only the current combatant. */
function combatBlocks(r, s) {
  if (!r.inCombat || s.inCombat === "show") return "";
  if (s.inCombat === "hide") return "combat";
  return r.isTurn ? "" : "not-turn";
}

/**
 * Decide the hover for one viewer.
 * @param {object} r  record (scripts/record.mjs): isGM, isOwner, permission, hidden, visible, disposition, detectionFiltered,
 *   flagHide, flagHideOwner, displayName, inCombat, isTurn, hasActor, actorImg, tokenSrc, protoSrc, tokenName, protoName,
 *   combatantName, owned, cropActor
 * @param {object} settings  cleanSettings form
 * @returns {{show:boolean, why:string, img:string, fallback:string, crop:string, name:string, badges:string[], masked:boolean}}  (video or image: the
 *   glue asks core's VideoHelper)
 */
export function decide(r, settings = DEFAULTS) {
  if (!r) return no("none");
  const s = cleanSettings(settings);
  if (!r.hasActor) return no("no-actor");
  const cb = combatBlocks(r, s);
  if (cb) return no(cb);
  const isMasked = masked(r);
  if (r.isGM) {
    const img = pictureOf(r, { forPlayers: false });
    if (!img) return no("no-picture");
    const badges = [];
    if (r.hidden) badges.push("hidden");
    if (isMasked) badges.push("disguised");
    return { show: true, why: "gm", ...pictureFields(r, img, { forPlayers: false }), name: publicNameOf(r), badges, masked: isMasked };
  }
  if (r.hidden) return no("hidden");
  if (r.visible === false) return no("not-visible");
  if (Number(r.disposition) === DISP.SECRET && Number(r.permission) < PERM.OBSERVER) return no("secret");
  if (r.detectionFiltered) return no("imprecise");
  const perm = Number(r.permission) || 0;
  if (perm < s.minPermission) return no("permission");
  const owner = !!r.isOwner || perm >= PERM.OWNER;
  if (r.flagHide && (!owner || r.flagHideOwner)) return no("flag");
  if (!owner) {
    const hidden = s.hideDispositions.map((k) => DISPOSITION_KEYS[k]);
    if (hidden.includes(Number(r.disposition))) return no("disposition");
  }
  const img = pictureOf(r, { forPlayers: true });
  if (!img) return no("no-picture");
  return { show: true, why: "player", ...pictureFields(r, img, { forPlayers: true }), name: nameVisible(r) ? publicNameOf(r) : "", badges: [], masked: isMasked };
}

/**
 * What "Show to all" sends (the GM decides everything; receivers add nothing): it skips the player rules on purpose
 * (§5 point 6) but NEVER the disguise: a masked character sends only its token texture and its public name.
 * @returns {{img:string, fallback:string, crop:string, name:string}|null}
 */
export function showAllPicture(r) {
  if (!r?.hasActor) return null;
  const img = pictureOf(r, { forPlayers: true });
  if (!img) return null;
  return { ...pictureFields(r, img, { forPlayers: true }), name: namePublic(r) ? publicNameOf(r) : "" };
}

/**
 * "Compute depth for scene" (GM, phase 4): every picture some viewer of these records may get as a hover: the actor's
 * portrait (the GM's view) and what players see (a disguise's token texture), each once, in token order.
 */
export function scenePictures(records) {
  const out = [];
  for (const r of records ?? []) {
    if (!r?.hasActor) continue;
    for (const img of [pictureOf(r, { forPlayers: false }), pictureOf(r, { forPlayers: true })]) if (img && !out.includes(img)) out.push(img);
  }
  return out;
}
