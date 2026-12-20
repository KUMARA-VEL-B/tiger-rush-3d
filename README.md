<p align="center"><img src="brand/tiger-rush-logo.svg" alt="Tiger Rush" width="420"></p>

# Tiger Rush 3D

A tiger has slipped out of a Chennai zoo at 4 PM. You have until midnight (three minutes of play) to guide it into a rescue crate without anyone getting hurt, the tiger included.

You don't chase the tiger. You steer it. It moves away from noise and crowds and toward the crate's bait, but only while it is calm. Push too hard and its stress hits 100: it panics, bolts, and if you've boxed it in with barricades, it leaps over one.

Made for the **TIGER RUSH** hackathon: a match lasts at most 3 minutes, ends with a clear result, and never harms the animal.

## Play

Open `index.html` in a desktop browser (Chrome, Edge or Firefox). No install and no server needed; it runs straight from the folder. It goes fullscreen on your first click or key press.

| Control | Action |
|---|---|
| `WASD` / arrow keys | Fly the drone |
| `Space` | Drone loud / quiet (loud pushes the tiger) |
| Click a road | Place or remove a barricade (6 max) |
| Right-click / Shift+Click | Siren (strong push, then cooldown) |
| Click a person or house | Send residents indoors |
| `H` / `?` | Tutorial (pauses) |
| `F` | Fullscreen · `R` restart |

**You win** when the tiger walks into the crate. **You lose** at midnight, or after 3 close calls between the tiger and residents.

6 maps are picked at random: Zoo Road, Riverside Market, Rail Colony, Temple Streets, Harbour Lanes, IT Corridor. Day turns to dusk and night as the clock runs, and at night you can only see the tiger near lights or the drone.

## How it's built

| Part | Where | Notes |
|---|---|---|
| Game logic, HUD, menus | `index.html` | Canvas 2D on top of the 3D view |
| 3D renderer | `lib/` (Three.js r147) | Classic builds, so it works from `file://` |
| 3D models | `models/`, `blender/build_assets.py` | Built in Blender (bpy); the GLB is embedded as base64 in `models/assets.js` |
| Tiger AI | `rust/tiger_ai.rs` → WebAssembly | Embedded in `index.html`; a JavaScript copy runs if WebAssembly fails |
| Intro and rescue films | `intro/`, `ending/` | Frame sheets (12 fps) + mp3 |

The tiger's AI scores each move it could make (stay, or one of four neighbours) by noise, nearby people, the zoo, bait pull and randomness, and picks the cheapest. A panicked tiger with no open move looks for a barricade with open road behind it and leaps.

Balance settings are one line near the top of the game code (`BAL`): bait strength, bait range and how fast stress drops.

## Rebuilding

The 3D game is generated from the 2D game source:

```bash
python3 source/make3d.py          # source/game-2d.html + source/renderer3d.js + rust/tiger_ai.wasm → index.html
```

Rust AI (see `rust/BUILD.md`):

```bash
rustup target add wasm32-unknown-unknown
rustc --edition 2021 --target wasm32-unknown-unknown -C opt-level=s -C panic=abort -C strip=symbols -C lto --crate-type cdylib rust/tiger_ai.rs -o rust/tiger_ai.wasm
python3 source/make3d.py
```

Models: `pip install bpy`, then `python3 blender/build_assets.py out.glb`.

## Tests

Playwright scripts, run against a local server on port 8766:

```bash
python3 -m http.server 8766 &
node tests/play-test.js     # hands-on play, random-input matches, rule checks every frame
node tests/balance-bot.js   # a bot that plays to win on all 6 maps and reports win times
```

The game exposes `window.advanceTime(ms)`, `window.render_game_to_text()` and `window.__game` for testing.

## Credits

- [Three.js](https://threejs.org) (MIT)
- Notebook-style buttons adapted from "Notebook Button [Rustic]" by AatreyuShau on [uiverse.io](https://uiverse.io/AatreyuShau/brown-baboon-8) (MIT)
- [Bangers](https://fonts.google.com/specimen/Bangers) font by Vernon Adams (SIL Open Font License)
