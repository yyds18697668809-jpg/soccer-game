# Floodlight Five

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yyds18697668809-jpg/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yyds18697668809-jpg/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5-a-side soccer game under the floodlights: **Emberfield Rovers vs Tidepool United**. Built for make.fun's *best soccer game* bounty — played offline in a desktop browser from static files, no network requests, no libraries.

![Floodlight Five](https://make.fun/bounty/best-soccer-game-20261207-1600)

## The match

- **5-a-side, two 90-second halves** (the clock runs 0–45′ then 45–90′), with a half-time break and a full-time panel: scorers, shots, possession, and a rematch.
- **Real football, not a demo**: passing, pressing, shooting and stamina. Sprinting spends stamina; an empty tank means slower legs and weaker shots. Shape the move instead of chasing the ball.
- **Three difficulties** — Friendly, League Night, Cup Final — picked on the title screen. The AI presses, makes forward runs, tracks back, and the keeper dives at shots.
- **Restarts that follow the ball**: goals, throw-ins, corners and goal kicks, each with a kick-off reset.
- **Feel**: passes that travel, shots that rise and drop, a crowd that swells near either goal and erupts — confetti, a roar and a goal jingle — when the ball crosses the line.
- **Sound, synthesised live**: boot thumps, the referee's whistle, crowd bed and goal jingle, all WebAudio, no audio files. `M` mutes.

## Controls

| Key | Does |
| --- | --- |
| WASD / arrows | Move (you drive the gold-ringed player; control passes to the Rover nearest the ball) |
| SPACE or mouse click | Pass — toward the teammate you face, or toward the click |
| Hold K | Charge a shot, release to fire (aim with your movement) |
| SHIFT | Sprint — drains stamina |
| P | Pause · M — mute · ENTER — kick off / play again |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `game/src/config.js` — tuning, teams, modes
- `game/src/pitch.js` — field geometry (lines, boxes, goals)
- `game/src/physics.js` — running, dribbling, passing, shooting, tackling, the ball in the air
- `game/src/ai.js` — pressing, support runs, shooting decisions, keeper dives
- `game/src/world.js` — the match state machine, clock, score, stamina, stats, restarts
- `game/src/render.js` — stands, crowd, pitch, players, ball, scoreboard, all screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/particles.js` — confetti, grass, floating text
- `game/src/shots.js` — the four staged screenshot scenes, each driven by the real rules
- `game/src/main.js` — boot and the frame loop
- `main.ts` — the hand-in program (Node 22): stages `game/` + `screenshots/` and builds `dossier.json`

## Screenshots

1. `1-match.jpg` — mid-match: Emberfield pressing the Tidepool box, 35:00 on the clock.
2. `2-title.jpg` — title screen with the three difficulties.
3. `3-goal.jpg` — GOAL! Confetti over the net, crowd on its feet.
4. `4-fulltime.jpg` — full-time panel: 2–1, scorers, shots and possession.

All four are real renders of this code in headless Chromium (`?shot=` scenes in `game/src/shots.js`).
