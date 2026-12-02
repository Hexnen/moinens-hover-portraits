// Moinen's Hover Portraits: hover a token, see its actor's portrait (depth parallax through Moinen's AI Gen when the
// picture has a map). Entry point: settings, keybindings and hooks in init; the API in ready.
// Plan and owner decisions: Data/dev-shared/hover-portrait-proposal.md. What is left: dev/README-dev.md.
import { MODULE_ID } from "./constants.mjs";
import { registerSettings } from "./settings.mjs";
import { HoverSettingsApp } from "./settings-app.mjs";
import { registerKeys } from "./keys.mjs";
import { installHover } from "./hover.mjs";
import { installShowAll } from "./show-all.mjs";
import { installTokenConfig } from "./token-config.mjs";
import { warmScene } from "./preload.mjs";
import { buildApi } from "./api.mjs";
import { installSceneDepthMenu } from "./scene-depth.mjs";

Hooks.once("init", () => {
  registerSettings(HoverSettingsApp);
  registerKeys();
  installShowAll();
  installHover();
  installTokenConfig();
  installSceneDepthMenu();
});

Hooks.once("ready", () => {
  game.modules.get(MODULE_ID).api = buildApi();
  if (canvas?.ready) warmScene();   // the first canvasReady came before ai-gen's depth index was there
});
