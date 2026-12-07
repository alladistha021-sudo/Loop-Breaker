# Loop Breaker

Open `index.html` in a browser. No build step, no dependencies, no external requests.

## Controls
A/D or arrows move, Space jumps, E ends the loop, Q removes the last echo, R restarts the level,
P/Esc pauses, M mutes, Enter goes to the next level. Touch devices get on-screen buttons.

## Levels
30 levels in six chapters of five: First Steps, Heavy Plates, Moving Parts, Against the Clock,
Laser Wing, The Core. Progress and best times are saved in the browser after each level.

## Files
| File | Purpose |
|---|---|
| js/levels.js | All 30 levels (40px tile coordinates) |
| js/replay.js | Loop recording and ghost playback |
| js/world.js | Physics, plates, switches, doors, platforms, lasers, win rules (no DOM) |
| js/input.js | Keyboard and touch |
| js/audio.js | Synthesised sound and music |
| js/render.js | Canvas drawing |
| js/poki.js | Poki SDK hook (no-op until the SDK script is added) |
| js/game.js | Menus, progression, HUD, hints, main loop |
| tests/ | Level solver and solutions. Do not upload this folder to Poki |

## Tests (Node.js)
    sh tests/run-all.sh                 # all 30 levels, a few minutes
    node tests/levels.test.js 14 14     # one level

`tests/solutions.js` contains the answers to every puzzle.
