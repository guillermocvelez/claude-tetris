---
name: verify
description: How to launch and drive this Tetris game (vanilla JS + canvas, no build step) to observe runtime behavior for verification.
---

# Verifying changes in this repo

No build/test tooling exists — verification means actually running the game in a
browser and watching the canvas.

## Launch

```bash
python3 -m http.server 8934 &   # serve repo root; index.html loads game.js directly
```

Browser automation: Playwright is not a project dependency. Install it ad hoc in the
scratchpad (don't add to the repo):

```bash
cd <scratchpad>/verify && npm init -y && npm install playwright@1.61.1 --no-save
npx -y playwright install chromium --with-deps   # first time only, downloads browser
```

Then drive `http://localhost:8934/index.html` with `chromium.launch()` (headless is
fine) and `page.keyboard.press(...)` — see git history around the Game Over freeze fix
for a working script (`check.js` pattern: hard-drop with `Space` to build board height
fast, then go fully passive and poll for the state you want).

## Driving the game

Keybindings (handled in `game.js`'s `keydown` listener): `ArrowLeft`/`ArrowRight` move,
`ArrowDown` soft-drops, `ArrowUp`/`KeyX` rotates, `Space` hard-drops (instant lock),
`KeyP` pauses.

**Gotcha — two different code paths trigger `endGame()`, and they behave differently:**
- Locking via `Space` (hard drop) or `ArrowDown` (soft drop into a collision) calls
  `lockPiece()` **from the keydown handler**, i.e. from outside `loop()`. At that point
  `animId` still refers to a *pending, not-yet-fired* animation frame, so
  `cancelAnimationFrame(animId)` inside `endGame()` actually works.
- Locking via the automatic gravity tick (`dropAccum >= dropInterval` inside `loop()`)
  calls `lockPiece()` **from inside the currently-executing `loop()` callback**. There,
  `animId` still holds *this same frame's own id* (already fired), so cancelling it is a
  no-op — `loop()` falls through to `draw()` + reschedules regardless of `gameOver`.

So: to reproduce (or verify the fix for) the "pieces keep appearing after Game Over"
bug, you must trigger Game Over via the **automatic drop tick**, not via a keypress.
Practical recipe: hard-drop ~6-7 pieces with `Space` to build height fast, then stop
sending any input at all and just poll `#overlay` (`classList.contains('hidden')` /
`#overlay-title` text `'GAME OVER'`) until it flips — that final lock+spawn will be
gravity-driven.

## Observing state

`board`, `current`, `gameOver`, etc. are module-scope `let`/`const` in a classic
(non-module) script — not on `window`, not reachable via `page.evaluate`. Two things
*are* reachable:
- DOM: `#overlay`, `#overlay-title`, `#score`, `#lines`, `#level`, `#restart-btn`.
- The canvas 2D context: `document.getElementById('board').getContext('2d')` returns
  the *same* context instance the game itself draws with (browser guarantee), so
  `getImageData`/screenshots reflect real draw calls.

To check "is the board still changing after Game Over" (the actual bug symptom):
screenshot the `#board` canvas element at t=0, t+1.2s, t+2.4s and md5-hash the PNG
bytes. Identical hashes across all three = frozen (correct). Any diff = still drawing
(bug).
