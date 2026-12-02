// The hover itself: Foundry's hoverToken (canvas and combat tracker rows) drives the state machine (core/machine.mjs);
// every place that must close it is wired here (proposal §3.5). The handler is O(1): one record, one decision, a timer.
import { MODULE_ID, EXIT_MS } from "./constants.mjs";
import { cfg, onSettings } from "./settings.mjs";
import { createMachine } from "./core/machine.mjs";
import { decisionFor } from "./decision.mjs";
import * as presenter from "./presenter.mjs";
import * as overlay from "./overlay.mjs";
import { warmScene, warmTokens, nearPointer } from "./preload.mjs";

const tokenById = (id) => canvas?.tokens?.get(id) ?? null;

const machine = createMachine({
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (t) => clearTimeout(t),
  exitMs: EXIT_MS,
  show: (id, how) => {
    const t0 = performance.now();
    const token = tokenById(id);
    const d = token ? decisionFor(token) : null;
    if (!d) { machine.drop(id, "denied"); return; }
    presenter.show({ key: id, kind: "hover", src: d.img, name: d.name, badges: d.badges, token, how, t0 });
  },
  hide: (id) => { presenter.hide(id); }
});

export const state = () => ({ state: machine.state, current: machine.current, hovered: machine.hovered, pinned: machine.pinned, holdMode: machine.holdMode });
export const hoveredToken = () => tokenById(machine.hovered);
export const shownToken = () => tokenById(machine.current);

/** Is a "hold" key bound (then hovering alone shows nothing)? */
const holdBound = () => { try { return (game.keybindings.get(MODULE_ID, "hold") ?? []).length > 0; } catch { return false; } };

function onHover(token, hovered) {
  if (!hovered) { machine.hoverOut(token.id); return; }
  const c = cfg();
  if (!c.enabled) return;
  const d = decisionFor(token);
  if (!d) return;
  machine.setHoldMode(holdBound());
  presenter.prefetchDepth(d.img);
  machine.hoverIn(token.id, c.delay);
}

/** Keybinding handlers (keys.mjs). Each returns whether it consumed the key. */
export const keys = {
  holdDown: () => machine.holdDown(),
  holdUp: () => { machine.holdUp(); return false; },
  pin: () => {
    const ok = machine.togglePin();
    overlay.setPinned(machine.pinned);
    return ok;
  }
};

/** Close the hover (any reason); a pinned one only when `force`. */
export function close(reason, { force = false } = {}) {
  if (machine.pinned && !force) return;
  machine.close(reason);
  overlay.setPinned(false);
}

/** The shown token changed: decide again (it may be hidden from this viewer now). */
function recheck(doc) {
  if (machine.current !== doc.id) return;
  const token = tokenById(doc.id);
  if (!token || !decisionFor(token)) { machine.drop(doc.id, "changed"); overlay.setPinned(false); }
}

export function installHover() {
  Hooks.on("hoverToken", onHover);
  Hooks.on("canvasTearDown", () => close("teardown", { force: true }));
  Hooks.on("canvasReady", () => { close("scene", { force: true }); warmScene(); });
  Hooks.on("canvasPan", () => presenter.refresh());
  Hooks.on("deleteToken", (doc) => { machine.drop(doc.id, "deleted"); overlay.setPinned(false); });
  // a token dropped on the drawn scene / a new picture: ready before the first hover (the placeable exists after this tick)
  Hooks.on("createToken", (doc) => setTimeout(() => warmTokens([doc.object]), 0));
  Hooks.on("updateActor", (actor, change) => { if ("img" in change) warmTokens(actor.getActiveTokens?.() ?? []); });
  Hooks.on("updateToken", (doc) => recheck(doc));
  Hooks.on("updateActor", () => { const t = shownToken(); if (t) recheck(t.document); });
  Hooks.on("updateCombat", () => { const t = shownToken(); if (t) recheck(t.document); });
  Hooks.on("deleteCombat", () => { const t = shownToken(); if (t) recheck(t.document); });
  Hooks.on("activateCanvasLayer", (layer) => { if (layer?.constructor?.name !== "TokenLayer" && layer !== canvas?.tokens) close("layer"); });
  window.addEventListener("blur", () => close("blur"));
  // a drag on the board starts with a pressed button: the picture would sit over what is dragged
  document.addEventListener("pointerdown", (ev) => { if (ev.target === canvas?.app?.view) close("drag"); }, { capture: true, passive: true });
  overlay.onClick(() => close("click", { force: true }));
  onSettings(() => {
    if (!cfg().enabled) close("disabled", { force: true });
    else { const t = shownToken(); if (t) recheck(t.document); }
  });
  nearPointer((token) => { const d = decisionFor(token); if (d) presenter.prefetchDepth(d.img); });
}
