# Moinen's Hover Portraits

Foundry VTT v14 module. Hover a token and its actor's portrait appears in a free corner of the screen. When
Moinen's AI Gen has a depth map for the picture, the portrait is drawn with depth parallax and tilts with the pointer
around the token; without one it gets a light CSS tilt.

- Everyone who may see the actor's picture sees the hover (Limited by default). Hidden, secret, imprecisely detected
  and disguised tokens never show the real portrait to players; a disguised token shows its token art and name.
- Position "auto" keeps clear of the sidebar, hotbar, Invincible Plus Ultra's party cards and combat bar and the Talking
  Heads stage.
- GM: "Show to all" (keybinding, unbound by default) shows a token's portrait to everyone on the scene, keeping the
  disguise. Per token: "No hover portrait" / "Also for the owner" in the token config.
- Settings: Configure Settings -> Moinen's Hover Portraits -> Hover Portraits (world rules, GM) and the per-player options below it.

Install: Manifest URL `https://github.com/Hexnen/moinens-hover-portraits/releases/latest/download/module.json`.
Recommended: Moinen's AI Gen (depth parallax), Moinen's Talking Heads.
