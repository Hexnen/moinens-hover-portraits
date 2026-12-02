// The hover state machine (proposal §3.5: no "stuck" picture). Pure: timers and effects are injected.
//
//   idle --hoverIn--> armed --(delay)--> shown --hoverOut--> leaving --(exit time)--> idle
//   armed: hoverIn of another token re-arms for it; hoverOut of it = idle (nothing shown)
//   shown: hoverIn of another token switches at once (no second delay); hoverOut of a token that is not shown is ignored
//   leaving: hoverIn brings it back at once
//   pinning (phase 4) is not a state here: pins.mjs takes the shown card over and the hover closes (close("pin"))
//   close(reason): from any state straight out (canvas teardown, scene change, drag, blur, layer change, deleted token)
//   hold mode: hoverIn only remembers the token; holdDown() shows it at once, holdUp() hides it
// Effects: show(id, how) with how = "delay" | "switch" | "return" | "hold" | "now"; hide(id, reason). `exitMs` = how long
// "leaving" lasts (the CSS fade out); show during it reuses the element.
export const STATES = Object.freeze(["idle", "armed", "shown", "leaving"]);

export function createMachine({ setTimer, clearTimer, show, hide, exitMs = 180 }) {
  let state = "idle", current = null, hovered = null, timer = null, holdMode = false, held = false;
  const stop = () => { if (timer !== null) { clearTimer(timer); timer = null; } };
  const doShow = (id, how) => { stop(); state = "shown"; current = id; show(id, how); };
  const doHide = (reason) => {
    stop();
    const id = current;
    if (state === "shown") {
      state = "leaving";
      hide(id, reason);
      timer = setTimer(() => { timer = null; if (state === "leaving") { state = "idle"; current = null; } }, exitMs);
    } else { state = "idle"; current = null; }
  };

  const m = {
    get state() { return state; },
    get current() { return current; },
    get hovered() { return hovered; },
    get holdMode() { return holdMode; },
    /** Hold mode on (a "hold" key is bound): hovering alone shows nothing. */
    setHoldMode(on) { holdMode = !!on; if (holdMode && !held && state === "armed") { stop(); state = "idle"; current = null; } },
    hoverIn(id, delayMs = 0) {
      if (id === null || id === undefined) return;
      hovered = id;
      if (holdMode && !held) return;
      if (state === "shown") { if (current !== id) doShow(id, "switch"); return; }
      if (state === "leaving") { doShow(id, "return"); return; }
      const d = Math.max(0, Number(delayMs) || 0);
      if (holdMode || d === 0) { doShow(id, holdMode ? "hold" : "now"); return; }
      stop();
      state = "armed"; current = id;
      timer = setTimer(() => { timer = null; if (state === "armed" && current === id) doShow(id, "delay"); }, d);
    },
    hoverOut(id) {
      if (hovered === id) hovered = null;
      if (id !== current) return;
      if (state === "armed") { stop(); state = "idle"; current = null; return; }
      if (state === "shown") doHide("out");
    },
    holdDown() {
      held = true;
      if (hovered !== null && state !== "shown") doShow(hovered, "hold");
      return hovered !== null;
    },
    holdUp() {
      held = false;
      if (holdMode && state === "shown") doHide("hold");
    },
    close(reason = "close") {
      if (state === "idle") return;
      if (state === "armed") { stop(); state = "idle"; current = null; return; }
      if (state === "leaving") return;
      doHide(reason);
    },
    /** The shown token went away (deleted, hidden for this viewer): close. */
    drop(id, reason = "gone") {
      if (hovered === id) hovered = null;
      if (current === id) m.close(reason);
    }
  };
  return m;
}
