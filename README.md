# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ddsopian018-hue/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ddsopian018-hue/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Chalkboard Cup** — plan-then-execute tactical soccer in the browser: a full 7v7 match on a marked pitch where play alternates between a frozen PLAN phase and a live PLAY phase. In PLAN the match stops and you draw up to 3 called plays on a chalkboard overlay — chalk run arrows for your teammates, gold pass arrows from the ball carrier. Hit PLAY THE MOVE and the next 8 seconds run live: your teammates sprint their drawn routes, the pass travels to the spot you picked, and you steer the carrier yourself. Shape the move, don't chase the ball.

What is in the game: 7v7 teams (goalkeeper, two defenders, two midfielders, two forwards) with X/O chalkboard markers; passing, pressing, shooting and stamina that reward shaping a move — sprint drains stamina, tired players slow down; shots that rise off the turf with a shadow tracking them on the grass; passes that travel to a leading teammate; a crowd in the stands that jumps and roars when the ball crosses the line; a live scoreboard and a 2:00 match clock that only runs while a move is live, ending in a full-time screen. Street boards keep the ball in play off the touchlines, so a move never dies on a throw-in. Synthesised WebAudio sounds (whistle, kicks, goal cheer, crowd bed) — no audio files, no network requests, all art and sound original and drawn in code.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Any static file server works too: `game/index.html` is the entry point, and the game runs fully offline.

## How to play

- **PLAN (frozen):** click a teammate and drag to draw their run in chalk; click the ball carrier and drag to draw a pass in gold. Up to 3 called plays. `C` clears the plan, `Esc` cancels the arrow you are drawing.
- **PLAY (8 seconds live):** press `SPACE`, `ENTER`, or the ▶ PLAY THE MOVE button to execute. Steer the carrier with `WASD` / arrow keys, hold `SHIFT` to sprint (stamina drains), `SPACE` to shoot, `X` to pass to the most open teammate, `C` to tackle when defending.
- The match clock runs only while a move is live. At 0:00 the full-time screen shows the result; press `R` to play again.

---

<sub>Entered on [make.fun](https://make.fun/?ref=15w4cn26&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
