# Moinen's Hover Portraits: developer notes

Plan and binding owner decisions: `Data/dev-shared/hover-portrait-proposal.md` (section "Decyzje właściciela (2026-12-02)").

## Layout

- `scripts/core/` pure rules, tested in Node, no Foundry globals: `visibility.mjs` (who sees which picture),
  `placement.mjs` (size + auto position), `machine.mjs` (hover state machine), `motion.mjs` (CSS tilt),
  `packet.mjs` ("Show to all" packet), `gate.mjs` (which ai-gen library version we accept), `num.mjs`.
- `scripts/*.mjs` Foundry glue, one job per file: `record.mjs` (token -> record), `decision.mjs`, `hover.mjs` (hooks +
  machine), `presenter.mjs` (one show: picture, CSS tilt, depth layer, timings), `overlay.mjs` (the single DOM
  element), `depth.mjs` (WebGL layer through `api.parallaxLib`), `images.mjs` (decoded `<img>` cache),
  `preload.mjs`, `screen.mjs` (viewport + obstacles), `show-all.mjs` (moinen-sync bus), `keys.mjs`, `settings.mjs`,
  `settings-app.mjs`, `token-config.mjs`, `aigen.mjs`, `api.mjs`, `module.mjs`.
- `scripts/vendor/` byte-identical copies of Talking Heads files (header + `// ---- copy below ----`); refresh with
  `node dev/vendor.mjs`, checked by `dev/test-vendor-structure.mjs`.
- `scripts/shared/sync/` moinen-sync, vendored by `node ../../dev-shared/moinen-sync/sync.mjs .` (checked with `--check`).

## Checks

- `node dev/run-tests.mjs` (all Node tests).
- From `Data/modules`: `node --expose-internals moinen-maps/dev/free-identifiers.test.mjs moinens-hover-portraits/scripts` (must say ok).
- Live: `Data/dev-shared/harness/suites/mhp.mjs` (GM + Test Gracz 1, real mouse hovers, latency, leaks, screenshots + webm
  into `dev/shots/`). A lane needs a junction `FoundryVTT-<lane>\Data\modules\moinens-hover-portraits` -> this folder and
  a server restart before the first run (Foundry reads the module list at start); the suite enables the module in the
  lane world. `lane-prep.ps1 down` restores the world; remove the junction afterwards.
  Suite notes: run with `--gpu` (real WebGL); the measured page is fronted (`Page.bringToFront`), a background page
  runs timers / rAF at 1 Hz and every latency becomes seconds; the lane's Data holds only part of the main world's
  pictures, so the suite picks actors whose portrait (and map) answer 200; it waits for moinen-maps' "Opening the scene".

## Done (phases 0-2)

- Phase 0: `api.parallaxLib` in ai-gen (`scripts/parallax/parallax-lib.mjs`, apiVersion 4), incl. the shared
  `loadPortraitAsset` (`portrait-asset.mjs`), `portraitDrawOptions` and `portraitMotionInput` (`portrait-core.mjs`),
  which the sheet portraits now use too.
- Phase 1: flat core, permissions, disguise, auto position, state machine, settings window, token flags, keybindings
  (all unbound), Show to all.
- Phase 2: depth portrait via `api.parallaxLib`, springs toward the pointer relative to the token, ai-gen FX, cost
  guard, CSS tilt without ai-gen / without a map.

## Left

Phase 3 (Talking Heads)
- Character on the TH stage: skip the hover and softly highlight their outline in TH (owner decision). Needs a TH API
  (e.g. `api.highlight(actorId, on)`) added at the source, not here.
- Intro colours (`flags.moinens-talking-heads.intro.color/color2`) for the frame accent; otherwise the colour sampler.
  Use the existing sampler through a public API (ai-gen already carries TH's `color-sample.mjs` byte-identical).
- Busts / expressions (G3): the owner decided "image = always the actor portrait"; whether busts still come in as an
  option is open (see the report).

Phase 4 (GM tools)
- "Compute depth for scene" (manual, GM only, ai-gen's local engine, progress bar, gpu-hold).
- Crop preset (G9) per actor: open, since the owner ruled out per-token image overrides (a crop is not an image choice).
- "At the token" position; pinning several portraits.

Phase 5 (release)
- Commit, public repo `Hexnen/moinens-hover-portraits`, topic `foundry`, release v0.1.0 (CI in `.github/workflows/release.yml`),
  install check on snieg.

Visual pass
- The look follows the family by hand (ink card, yellow skewed name plate). The proposal asks for an impeccable-skill
  agent pass and a video for the owner before release.
