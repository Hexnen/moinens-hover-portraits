// The GM's per-token switch (proposal P4, reduced by the owner's decision: no picture choice, no per-token override):
// "no hover portrait" and "also for the owner", in the Appearance tab of Token Config and Prototype Token Config. The
// inputs are named flags.<module>.<flag>, so core's own form submit stores them (TokenConfig and PrototypeTokenConfig both
// expand the form data into the document update).
import { MODULE_ID, FLAGS } from "./constants.mjs";

function inject(app, element) {
  if (!game.user.isGM) return;
  const root = element instanceof HTMLElement ? element : app.element;
  const tab = root?.querySelector('.tab[data-tab="appearance"]');
  if (!tab || tab.querySelector(".mhp-token-config")) return;
  const doc = app.document ?? app.token;
  const flag = (k) => (doc?.getFlag?.(MODULE_ID, k) ?? doc?.flags?.[MODULE_ID]?.[k]) === true;
  const L = (k) => game.i18n.localize(`MHP.TokenConfig.${k}`);
  const fs = document.createElement("fieldset");
  fs.className = "mhp-token-config";
  const row = (key) => {
    const g = document.createElement("div");
    g.className = "form-group";
    const id = `${app.id}-mhp-${key}`;
    g.innerHTML = `<label for="${id}"></label><div class="form-fields"><input type="checkbox" id="${id}" name="flags.${MODULE_ID}.${key}"></div><p class="hint"></p>`;
    g.querySelector("label").textContent = L(`${key}.Name`);
    g.querySelector("p.hint").textContent = L(`${key}.Hint`);
    g.querySelector("input").checked = flag(key);
    return g;
  };
  const legend = document.createElement("legend");
  legend.textContent = L("Legend");
  fs.append(legend, row(FLAGS.hide), row(FLAGS.hideOwner));
  tab.append(fs);
}

export function installTokenConfig() {
  Hooks.on("renderTokenConfig", inject);
  Hooks.on("renderPrototypeTokenConfig", inject);
}
