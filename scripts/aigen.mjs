// Moinen's AI Gen, reached only through its public API (owner 2026-12-02): api.depthMaps (the shared image -> depth map
// index) and api.parallaxLib (renderer, loaders, motion, the shared breathing / light / dust settings; core/gate.mjs says
// which versions we use). Optional: with no ai-gen (or an unknown version) every call answers null and the portrait stays
// flat with a CSS tilt; libInfo().reason says why (presenter.mjs shows it to the GM through flat-reason.mjs).
import { AIGEN_ID, warn } from "./constants.mjs";
import { libVerdict, missingNames } from "./core/gate.mjs";

const mod = () => game.modules.get(AIGEN_ID);
export const api = () => (mod()?.active ? mod().api ?? null : null);

/** ai-gen's depth index (api.depthMaps), or null. */
export const depthMaps = () => api()?.depthMaps ?? null;

/** Cached depth answer, no I/O: info | null (none) | undefined (not looked up yet / no ai-gen). */
export const peekDepth = (src) => { try { return depthMaps()?.peek(src); } catch { return undefined; } };
/** Depth info or null. */
export async function lookupDepth(src) {
  try { return (await depthMaps()?.lookup(src)) ?? null; } catch { return null; }
}

let libPromise = null;
let route = null;
let reason = "";      // why there is no library ("" = loaded / not asked yet); see core/gate.mjs libVerdict

/** The parallax library (frozen object) or null. Loaded once; a failure is one console warning + libInfo().reason. */
export function parallaxLib() {
  if (!libPromise && mod()?.active && !mod().api) { reason = "aigen-not-ready"; return Promise.resolve(null); }   // ask again later
  libPromise ??= (async () => {
    const m = mod();
    const v = libVerdict({ active: !!m?.active, ready: !!m?.api, lib: m?.api?.parallaxLib ?? null });
    route = v.route; reason = v.reason;
    if (!route) { if (m?.active) warn(`ai-gen ${m.version} (parallaxLib ${m.api?.parallaxLib?.version ?? "none"}): ${reason}, not a library version we know; portraits stay flat`); return null; }
    const lib = await m.api.parallaxLib.load();
    const missing = missingNames(lib);
    if (missing.length) { reason = `missing:${missing.join(",")}`; warn(`ai-gen parallax library (${route}) lacks ${missing.join(", ")}; portraits stay flat`); return null; }
    reason = "";
    return lib;
  })().catch((e) => { reason = "load-failed"; warn("ai-gen parallax library failed to load; portraits stay flat", e); return null; });
  return libPromise;
}

export const libInfo = () => ({ route, reason, version: mod()?.api?.parallaxLib?.version ?? null, aigen: mod()?.active ? mod().version : null });
