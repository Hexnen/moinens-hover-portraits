// Screen geometry for the overlay: the viewport, the boxes it should not cover (core UI and the family's HUDs, proposal
// G7) and a token's box on screen. DOM / canvas reads only.

/** Core UI and the family's HUDs the "auto" position avoids. Missing ones (module not active) are skipped. The VISIBLE
 *  parts, not their layout containers: #scene-navigation, #scene-controls and TH's #mth-stage are tall / full-screen
 *  boxes that would make every corner look covered (seen live 2026-12-02). */
export const OBSTACLES = Object.freeze([
  "#sidebar", "#hotbar", "#players", "#scene-navigation li", "#scene-controls-layers", "#scene-controls-tools",
  "#invincible-party li", "#invincible-combat-bar", "#invincible-challenges", "#mth-stage .mth-head", "#ui-top #notifications li"
]);

const rectOf = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

export function viewport() {
  return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
}

/** Visible boxes of the obstacles (zero-size and display:none ones are skipped). */
export function obstacles() {
  const out = [];
  for (const sel of OBSTACLES) {
    for (const el of document.querySelectorAll(sel)) {
      if (!el.isConnected) continue;
      const r = rectOf(el);
      if (r.w > 1 && r.h > 1) out.push(r);
    }
  }
  return out;
}

/** The token's box in viewport px (the canvas may not start at 0,0). null without a canvas. */
export function tokenBox(token) {
  const view = canvas?.app?.view;
  const st = canvas?.stage;
  if (!token || !view || !st) return null;
  // the stage is the root: its world transform is its local one, which is current right after a pan (the world transform
  // is only refreshed by the next render, so a canvasPan handler would read the old view)
  st.transform?.updateLocalTransform?.();
  const t = st.localTransform ?? st.worldTransform;
  const b = token.bounds ?? { x: token.x, y: token.y, width: token.w, height: token.h };
  const c = view.getBoundingClientRect();
  const sx = c.width / (view.width / (canvas.app.renderer?.resolution ?? 1) || c.width);
  const x0 = (t.a * b.x + t.c * b.y + t.tx) * sx + c.left, y0 = (t.b * b.x + t.d * b.y + t.ty) * sx + c.top;
  return { x: x0, y: y0, w: b.width * t.a * sx, h: b.height * t.d * sx };
}
