# Moinen's Hover Portraits

[![Foundry VTT v14](https://img.shields.io/badge/Foundry_VTT-v14-f06a2f)](https://foundryvtt.com)
[![Latest release](https://img.shields.io/github/v/release/Hexnen/moinens-hover-portraits?label=release)](https://github.com/Hexnen/moinens-hover-portraits/releases/latest)

Hover a token and its actor's portrait appears in a free corner of the screen. When Moinen's AI Gen has a depth map for
the picture, the portrait is drawn with depth parallax and tilts with the pointer; without one it gets a light flat
tilt. Hidden, secret and disguised tokens never give the real portrait away.

![A hovered token with its portrait card in the corner](docs/images/hover.webp)
<sub>Hovering a token: the card picks a corner that covers neither the sidebar, the hotbar nor the token. Map and portraits were made with Moinen's AI Gen.</sub>

## Features

| | |
|---|---|
| **Portrait on hover** | After a short delay, sized as a share of the window, in a corner you choose or **Auto** |
| **Depth parallax** | Uses Moinen's AI Gen depth maps; can be switched off per device for weak graphics cards |
| **Fair to players** | A player sees a portrait only when Foundry would show them the actor's picture (Limited by default) |
| **Secrets kept** | Hidden, secret and imprecisely detected tokens show nothing; a disguised token shows its token art and name |
| **Show to all** | GM keybinding: the hovered token's portrait on everyone's screen for a few seconds, disguise kept |
| **Pins** | Keep a portrait on screen as a card; several can stand at once |
| **Per token** | No hover portrait, also for the owner, and the crop (whole, bust, face) in the token configuration |
| **Compute depth** | Makes the missing depth maps for a scene's portraits with AI Gen's free local engine |

## Rules and look

![The Hover Portraits world rules window and the per-player settings](docs/images/settings.webp)
<sub>Left: the world rules (GM): who sees portraits, in combat or not, the frame and name plate, Show to all. Right: each player's own settings.</sub>

Each player sets the position, size, hover delay and motion for themselves in **Configure Settings**.

## Installation

In Foundry: **Add-on Modules → Install Module**, paste this manifest URL and click **Install**:

```
https://github.com/Hexnen/moinens-hover-portraits/releases/latest/download/module.json
```

Then enable **Moinen's Hover Portraits** in your world.

**Requirements**

- Foundry VTT **v14**.
- Recommended: [Moinen's AI Gen](https://github.com/Hexnen/ai-image-gen) for the depth parallax and for computing
  depth maps. Without it the portraits tilt flat.
- Works with Moinen's Talking Heads and Invincible Plus Ultra: **Auto** keeps clear of their stage, party cards and
  combat bar.

## Getting started

1. Enable the module and give your actors a portrait (the actor's image).
2. Hover a token on the map: its portrait appears after the hover delay.
3. GM: **Configure Settings → Moinen's Hover Portraits → Hover Portraits** to set who sees what.
4. Optional: bind **Show portrait to all** and **Pin portrait** in **Configure Controls** (unbound by default).

## For module developers

`game.modules.get("moinens-hover-portraits").api` shows, closes, pins and broadcasts a token's portrait, tells what a
viewer would see for a token (`decision`), and reports its state (`status`). Developer notes: `dev/README-dev.md`.
Interface languages: English and Polish.

## Credits

Made by Hexnen. Bugs and ideas: [issues](https://github.com/Hexnen/moinens-hover-portraits/issues).
