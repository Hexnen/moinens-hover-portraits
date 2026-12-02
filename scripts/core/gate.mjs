// May we use ai-gen's parallax library? Pure. Owner 2026-12-02: api.parallaxLib first, a by-path import only until it
// exists. It exists now (ai-gen apiVersion 4, added with this module), so there is no by-path route: a by-path copy of
// its export list would be a second version of parallax-lib.mjs. An ai-gen without it (or with a parallaxLib version we
// do not know) = flat portrait + CSS tilt, with a REASON (libVerdict): a console warning for everyone and a one-time
// hint for the GM (aigen.mjs / presenter.mjs). Never silent: 2026-12-02 ai-gen bumped the library to v2 while this gate
// knew only v1, and every hover card went flat with nothing on screen (fix-depth, dev/test-aigen-contract.mjs).
// v2 (ai-gen 0.1.12, 2026-12-02) only ADDS names (the shared ray search and program link for Map Parallax): every v1 name we use
// is unchanged, so v2 is known too. A library that states `compat` (the oldest version whose callers still work) is
// accepted whenever compat <= LIB_VERSION <= version, so a later additive version needs no change here.
export const LIB_VERSION = 1;
export const LIB_VERSION_MAX = 2;

/** What depth.mjs calls; a lib without one of these is not used. */
export const NEEDED = Object.freeze([
  "ParallaxRenderer", "loadPortraitAsset", "portraitCondition", "portraitView", "createMotion", "stepMotion",
  "pointerTarget", "portraitMotionInput", "portraitDrawOptions", "createCostGuard", "backingSize", "fx", "gpuHeld"
]);

/**
 * The verdict on ai-gen's api.parallaxLib, with the reason when it is not used.
 * @param {{active:boolean, ready?:boolean, lib:{version:number, compat?:number, load:Function}|null|undefined}} o
 *   `ready` = ai-gen's api object exists (false while ai-gen's ready hook has not run yet)
 * @returns {{route:"api"|"", reason:string}} reason: "" | "no-aigen" | "aigen-not-ready" | "no-parallax-lib" | "version:<v>"
 */
export function libVerdict({ active = false, ready = true, lib = null } = {}) {
  if (!active) return { route: "", reason: "no-aigen" };
  if (!ready) return { route: "", reason: "aigen-not-ready" };
  if (!lib || typeof lib.load !== "function") return { route: "", reason: "no-parallax-lib" };
  const v = Number(lib.version), c = Number(lib.compat);
  const ok = Number.isFinite(c) && c >= 1 ? c <= LIB_VERSION && LIB_VERSION <= v : v >= LIB_VERSION && v <= LIB_VERSION_MAX;
  return ok ? { route: "api", reason: "" } : { route: "", reason: `version:${lib.version}` };
}

/** @param {{active:boolean, lib:{version:number, load:Function}|null|undefined}} o  @returns {"api"|""} */
export const libRoute = (o) => libVerdict(o).route;

/** The names of NEEDED a loaded library lacks ([] = complete). */
export const missingNames = (lib) => NEEDED.filter((k) => lib?.[k] === undefined);
