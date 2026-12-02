// Ids shared by the glue files.
export const MODULE_ID = "moinens-hover-portraits";
export const AIGEN_ID = "moinens-ai-gen";
/** Flags (GM): on the token, hide the portrait / hide it from the actor's owner too; on the base actor, the crop preset. */
export const FLAGS = Object.freeze({ hide: "hide", hideOwner: "hideOwner", crop: "crop" });
/** The bus message of "Show to all". */
export const BUS_SHOW = "show";
/** The fade out (CSS) and the time the machine stays in "leaving". */
export const EXIT_MS = 180;
export const log = (...a) => console.log(`${MODULE_ID} |`, ...a);
export const warn = (...a) => console.warn(`${MODULE_ID} |`, ...a);

/** The viewer asked for less motion (OS setting): no tilt, no depth portrait. */
export const reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
