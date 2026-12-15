// The world rules window's values (settings-app.mjs), pure. formOf(stored) = the stored world settings in the exact shape
// the form submits (settings-app #values), so the window's baseline (moinen-sync formBaseline, S8) compares like with like:
// a Save writes only the fields this GM changed since the window opened, onto the CURRENT world (bughunt6 HP-1: it wrote
// every field that differed from the world NOW, so another GM's change made meanwhile was reverted by an untouched field).
import { cleanSettings, DISPOSITION_KEYS } from "./visibility.mjs";
import { SHOW_MS } from "./packet.mjs";

export const FRAME_KEYS = Object.freeze(["family", "simple", "none"]);

export function formOf(w = {}) {
  const rules = cleanSettings(w);
  return {
    minPermission: rules.minPermission,
    hideDispositions: Object.keys(DISPOSITION_KEYS).filter((k) => rules.hideDispositions.includes(k)),
    inCombat: rules.inCombat,
    showAllMs: Math.round(Number(w.showAllMs) || SHOW_MS.initial),
    frame: FRAME_KEYS.includes(w.frame) ? w.frame : "family",
    nameplate: w.nameplate !== false
  };
}
