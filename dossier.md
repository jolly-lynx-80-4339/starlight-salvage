# Dossier — Starlight Salvage

## Concept (original)
A lone salvage drone in a debris field. Not a clone of any commercial
game: the ship, the star shards, the jagged asteroids, the combo system
and the wave pacing were designed for this bounty. All art is drawn on
canvas at runtime; all sound is synthesised with WebAudio. No images,
fonts, audio files, or code are copied from anywhere.

## How to play
1. Open `game/index.html` (or `out/index.html` after `node main.ts`) in a
   desktop browser — Chrome recommended. No server needed; double-clicking
   the file works because the game makes no network requests.
2. Click **START FLYING** (or press Enter).
3. Fly with Arrow keys or WASD (or drag with mouse/touch). Fire with SPACE.
4. Collect the glowing yellow star shards (+10 each, combo multiplier up
   to x5 if you keep collecting without a hit). Blast asteroids (+5 each;
   big ones take 2 hits and sometimes drop a shard).
5. Waves: every 25 shards the wave number rises and asteroids spawn faster
   and move faster. You have 3 lives (hearts, top-left). A hit costs a life,
   resets the combo, and gives 2 seconds of invulnerability (blinking).
6. P pauses; R restarts after game over. The game-over screen shows the
   final score, wave reached, shards collected, and asteroids blasted.

## Scoring
| Action | Points |
|---|---|
| Star shard | 10 × combo (combo 1–5, 4 s window) |
| Asteroid blasted | 5 |
| Surviving a wave | wave number rises; no direct points, faster spawns |

## HUD (as the bounty requires)
- Score — top centre, large yellow number, combo shown beside it
- Lives — top-left, hearts
- Wave — top-right
- Game over — full-screen panel with final score

## Technical notes
- Single canvas (960×600), `requestAnimationFrame`, delta-time updates
  clamped to 0.05 s so a backgrounded tab cannot jump the simulation.
- Player has inertia (acceleration + exponential damping) for a weighty
  feel; asteroids rotate and drift; shards sway.
- Particles, floating score popups, screen shake, and a parallax
  starfield for game feel. All state resets cleanly on restart.

## Testing done in this build session
- `node --check game/game.js` — syntax valid.
- Runtime smoke test in Node with a stubbed DOM (`/tmp/smoke-arcade.mjs`,
  kept out of the repo): 130 frames, menu → start (Enter) → fly/fire →
  pause → resume, no exceptions; HUD shows score 0, 3 lives, wave 1 at start.
  This proves the code runs without crashing; it does not prove the game
  is fun or balanced — that needs a human in a real browser.
- `node main.ts --check` — all deliverable checks pass (HUD elements,
  game-over screen, start screen, pause, no network requests).
- `node main.ts` — copies `game/` to `out/`; `out/index.html` opens the
  same game.
- Static audit: no external URLs, no `fetch`, no copied assets.

## Status — updated 2026-12-02 (verified in the repo)
- **Real browser play-test and 4 screenshots** under `screenshots/`:
  done — 01-start, 02-gameplay, 03-gameover, 04-gameplay-2, all real
  renders at 1280x800, taken 2026-12-02 in a desktop browser.
- **`main.ts` rewritten to the kit's approach** and
  **`vendor/makefun-game.ts`** in place (copied unchanged from the
  competition kit). Running `node main.ts` generated a 1.1 MB
  `dossier.json` (schema `makefun/dossier/v1`, 4 images) in the build
  output — verified 2026-12-02.
- **Still to do:** create the public GitHub repo owned by the user,
  commit and push this tree, run the kit CLI `check`, and the signed
  submission via the kit CLI with the user's own wallet — submission is
  done by the user, never by handing over a private key.

## Bounty
- Competition: Make the best arcade game (`best-arcade-game-20261201-2000`)
- Reward: $100 USDC, top 50 entries paid (1st $20 … 15th–50th $1)
- Entries close: 2026-12-02 20:00 UTC (2026-12-03 04:00 CST)
- Account: 笑笑 @jolly-lynx-80-4339, wallet 7CgC6SZsDJoKG5SzikWpSLSLdpJSCR1KsDMndXaGhzfm
