// Moinen's AI Gen, reached only through its public API (owner 2026-12-02): api.depthMaps (the shared image -> depth map
// index) and api.parallaxLib (renderer, loaders, motion, the shared breathing / light / dust settings; core/gate.mjs says
// which versions we use). Optional: with no ai-gen (or an unknown version) every call answers null and the portrait stays
// flat with a CSS tilt.
import { AIGEN_ID, warn } from "./constants.mjs";
import { libRoute } from "./core/gate.mjs";

/** What depth.mjs calls; a lib without one of these is not used. */
export const NEEDED = Object.freeze([
  "ParallaxRenderer", "loadPortraitAsset", "portraitCondition", "portraitView", "createMotion", "stepMotion",
  "pointerTarget", "portraitMotionInput", "portraitDrawOptions", "createCostGuard", "backingSize", "fx", "gpuHeld"
]);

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

/** The parallax library (frozen object) or null. Loaded once; a failure is one console warning. */
export function parallaxLib() {
  if (!libPromise && mod()?.active && !mod().api) return Promise.resolve(null);   // ai-gen not ready yet: ask again later
  libPromise ??= (async () => {
    const m = mod();
    route = libRoute({ active: !!m?.active, lib: m?.api?.parallaxLib ?? null });
    if (!route) { if (m?.active) warn(`ai-gen ${m.version}: no known parallax library; portraits stay flat`); return null; }
    const lib = await m.api.parallaxLib.load();
    const missing = NEEDED.filter((k) => lib?.[k] === undefined);
    if (missing.length) { warn(`ai-gen parallax library (${route}) lacks ${missing.join(", ")}; portraits stay flat`); return null; }
    return lib;
  })().catch((e) => { warn("ai-gen parallax library failed to load; portraits stay flat", e); return null; });
  return libPromise;
}

export const libInfo = () => ({ route });
