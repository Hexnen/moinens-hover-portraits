// Settings (proposal §3.1). Client switches stay in core's Configure Settings; the world rules live in one window
// (settings-app.mjs, registerMenu) and are config:false. Registered in init. `cfg()` is the one read path: a cached snapshot,
// dropped on every change, so the hover handler reads plain fields (O(1)).
import { MODULE_ID } from "./constants.mjs";
import { POSITIONS, SIZE, SIZE_DEFAULTS, cleanSize } from "./core/placement.mjs";
import { PERM, IN_COMBAT, DISPOSITION_KEYS, cleanSettings } from "./core/visibility.mjs";
import { SHOW_MS } from "./core/packet.mjs";
import { FRAME_KEYS } from "./core/world-form.mjs";

export const FRAMES = FRAME_KEYS;
const F = () => foundry.data.fields;
const L = (k) => `MHP.Settings.${k}`;
let cache = null;
const listeners = new Set();
const changed = () => { cache = null; for (const fn of listeners) { try { fn(); } catch (e) { console.warn(`${MODULE_ID} | settings listener`, e); } } };

/**
 * Client settings live in localStorage and their onChange runs only in the tab that wrote them (client-settings.mjs:327 [K]):
 * a second tab kept its cached cfg() (e.g. "enabled" switched off there stayed on here). The browser's "storage" event fires
 * in every OTHER tab of the origin when a key changes: drop the cache on ours (bughunt6 HP-3). Installed in registerSettings.
 */
export function watchOtherTabs(win = globalThis.window) {
  const fn = (ev) => { if (ev?.key == null || String(ev.key).startsWith(`${MODULE_ID}.`)) changed(); };
  win?.addEventListener?.("storage", fn);
  return () => win?.removeEventListener?.("storage", fn);
}

/** fn() after any of our settings changed; returns off(). */
export function onSettings(fn) { listeners.add(fn); return () => listeners.delete(fn); }

const choices = (keys, prefix) => Object.fromEntries(keys.map((k) => [k, `${prefix}.${k}`]));

export function registerSettings(menuClass) {
  const reg = (key, o) => game.settings.register(MODULE_ID, key, { name: `${L(key)}.Name`, hint: `${L(key)}.Hint`, onChange: changed, ...o });
  watchOtherTabs();
  // client (core window)
  reg("enabled", { scope: "client", config: true, type: new (F().BooleanField)({ initial: true }) });
  reg("position", { scope: "client", config: true, type: new (F().StringField)({ initial: "auto", choices: choices(POSITIONS, "MHP.Position") }) });
  reg("size", { scope: "client", config: true, type: new (F().NumberField)({ initial: SIZE_DEFAULTS.pct, min: SIZE.pct[0], max: SIZE.pct[1], step: SIZE.pct[2], nullable: false }) });
  reg("maxPx", { scope: "client", config: true, type: new (F().NumberField)({ initial: SIZE_DEFAULTS.maxPx, min: SIZE.maxPx[0], max: SIZE.maxPx[1], step: SIZE.maxPx[2], nullable: false }) });
  reg("delay", { scope: "client", config: true, type: new (F().NumberField)({ initial: 80, min: 0, max: 2000, step: 10, nullable: false }) });
  reg("motion", { scope: "client", config: true, type: new (F().NumberField)({ initial: 1, min: 0, max: 2, step: 0.1, nullable: false }) });
  reg("depth", { scope: "client", config: true, type: new (F().BooleanField)({ initial: true }) });
  // world (the window)
  game.settings.registerMenu(MODULE_ID, "menu", {
    name: L("Menu.Name"), label: L("Menu.Label"), hint: L("Menu.Hint"), icon: "fa-solid fa-id-badge", type: menuClass, restricted: true
  });
  const world = { scope: "world", config: false, restricted: true };
  reg("minPermission", { ...world, type: new (F().NumberField)({ initial: PERM.LIMITED, choices: { [PERM.LIMITED]: "MHP.Perm.LIMITED", [PERM.OBSERVER]: "MHP.Perm.OBSERVER", [PERM.OWNER]: "MHP.Perm.OWNER" }, nullable: false }) });
  reg("hideDispositions", { ...world, type: new (F().ArrayField)(new (F().StringField)({ choices: choices(Object.keys(DISPOSITION_KEYS), "MHP.Disposition") })) });
  reg("inCombat", { ...world, type: new (F().StringField)({ initial: "show", choices: choices(IN_COMBAT, "MHP.InCombat") }) });
  reg("showAllMs", { ...world, type: new (F().NumberField)({ initial: SHOW_MS.initial, min: SHOW_MS.min, max: SHOW_MS.max, step: SHOW_MS.step, nullable: false }) });
  reg("frame", { ...world, type: new (F().StringField)({ initial: "family", choices: choices(FRAMES, "MHP.Frame") }) });
  reg("nameplate", { ...world, type: new (F().BooleanField)({ initial: true }) });
}

const get = (k) => { try { return game.settings.get(MODULE_ID, k); } catch { return undefined; } };

/** The current settings (cached). */
export function cfg() {
  if (cache) return cache;
  const size = cleanSize(get("size"), get("maxPx"));
  cache = Object.freeze({
    enabled: get("enabled") !== false,
    position: POSITIONS.includes(get("position")) ? get("position") : "auto",
    size,
    delay: Math.max(0, Number(get("delay")) || 0),
    motion: Math.min(2, Math.max(0, Number(get("motion") ?? 1))),
    depth: get("depth") !== false,
    rules: cleanSettings({ minPermission: get("minPermission"), hideDispositions: get("hideDispositions"), inCombat: get("inCombat") }),
    showAllMs: Number(get("showAllMs")) || SHOW_MS.initial,
    frame: FRAMES.includes(get("frame")) ? get("frame") : "family",
    nameplate: get("nameplate") !== false
  });
  return cache;
}

/** The world rules the window edits (current stored values). */
export const WORLD_KEYS = Object.freeze(["minPermission", "hideDispositions", "inCombat", "showAllMs", "frame", "nameplate"]);
export const readWorld = () => Object.fromEntries(WORLD_KEYS.map((k) => [k, get(k)]));
export const setSetting = (k, v) => game.settings.set(MODULE_ID, k, v);
