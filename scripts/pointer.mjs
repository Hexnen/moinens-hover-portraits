// The last pointer position (viewport px), from one passive listener. Listeners run on every move (keep them O(1)).
export const pointer = { x: NaN, y: NaN, t: 0 };
const fns = new Set();
let installed = false;

export function onPointer(fn) {
  if (!installed) {
    installed = true;
    window.addEventListener("pointermove", (ev) => {
      pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.t = ev.timeStamp;
      for (const f of fns) f(ev);
    }, { passive: true, capture: true });
  }
  fns.add(fn);
  return () => fns.delete(fn);
}
