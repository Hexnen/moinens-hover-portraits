// Keybindings (proposal §3.4). All UNBOUND by default (editable: []): no clash with core or the owner's other modules
// is possible until the user binds one; the settings window lists clashes of what they bind. NORMAL precedence; a key
// that finds nothing to act on returns false so it goes on to whoever else listens.
import { MODULE_ID } from "./constants.mjs";
import { keys as hoverKeys, hoveredToken, shownToken } from "./hover.mjs";
import { showAll } from "./show-all.mjs";

export const ACTIONS = Object.freeze(["showAll", "hold", "pin", "toggleLocal"]);

/** In init. */
export function registerKeys() {
  const P = CONST.KEYBINDING_PRECEDENCE.NORMAL;
  const reg = (key, o) => game.keybindings.register(MODULE_ID, key, { name: `MHP.Keys.${key}.Name`, hint: `MHP.Keys.${key}.Hint`, editable: [], precedence: P, ...o });
  reg("showAll", { restricted: true, onDown: () => showAll(hoveredToken() ?? shownToken()) });
  reg("hold", { onDown: () => hoverKeys.holdDown(), onUp: () => hoverKeys.holdUp() });
  reg("pin", { onDown: () => hoverKeys.pin() });
  reg("toggleLocal", {
    onDown: () => {
      const on = !game.settings.get(MODULE_ID, "enabled");
      game.settings.set(MODULE_ID, "enabled", on);
      ui.notifications.info(on ? "MHP.Keys.toggleLocal.On" : "MHP.Keys.toggleLocal.Off", { localize: true });
      return true;
    }
  });
}

/** Keys core uses as modifiers on the board (Alt highlights, Shift / Control select): never a good "hold" key. */
const CORE_MODIFIER = /^(Alt|Shift|Control|Meta)(Left|Right)?$/;
const keyId = (b) => [...(b.modifiers ?? [])].sort().concat(b.key).join("+");

/** Bindings of ours that another action (core or a module) also uses: [{action, key, others: [labels]}]. */
export function clashes() {
  const out = [];
  const mine = ACTIONS.flatMap((a) => (game.keybindings.get(MODULE_ID, a) ?? []).map((b) => ({ action: a, id: keyId(b), key: b.key })));
  if (!mine.length) return out;
  for (const m of mine) {
    const others = CORE_MODIFIER.test(m.key) ? [game.i18n.localize("MHP.Keys.CoreModifier")] : [];
    for (const [action, list] of game.keybindings.bindings ?? []) {
      if (action.startsWith(`${MODULE_ID}.`)) continue;
      if ((list ?? []).some((b) => keyId(b) === m.id)) others.push(game.i18n.localize(game.keybindings.actions.get(action)?.name ?? action));
    }
    if (others.length) out.push({ action: m.action, key: m.id, others });
  }
  return out;
}
