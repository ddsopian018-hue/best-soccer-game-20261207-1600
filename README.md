# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ddsopian018-hue/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ddsopian018-hue/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**World Cup 32** — a full World Cup campaign in the browser: pick one of 32 nations, win your group of four, then survive the round of 16, quarter-final, semi-final and the final. Every match is a 90-second arcade game — fast enough that a goal is never more than a minute away, with golden goal and a penalty shootout when a knockout tie is level. Eight stadiums from the Maracana to Wembley each bring their own weather (rain grips the ball, wind bends shots, snow slows everyone down), a Golden Boot race runs across the whole campaign, and twelve skills are on the keys from the first minute.

What is in the game: 32 national teams with star ratings, shirt colours and captains (Brazil 5★ to Scotland 2★); 8 groups of 4 with live tables and simulated results for the fixtures you do not play; a 16-team knockout bracket with golden-goal extra time and a best-of-five penalty shootout (pick a corner to shoot, pick a corner to dive); 8 stadiums with distinct grass, crowds and weather; 5v5 matches (keeper, two defenders, a midfielder, a striker) with pressing, marking, stamina, diving keepers who guess at shots, and a crowd that jumps and roars; 12 skills — sprint, charged power shot, curve shot, chip, rainbow flick, nutmeg, slide tackle, bicycle kick, through ball, long ball, keeper rush, first-time volley; a commentary ticker that names the scorer, the skill and the stadium; and synthesised WebAudio sounds (whistle, kicks, goal cheer, crowd bed) — no audio files, no network requests, all art and sound original and drawn in code.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Any static file server works too: `game/index.html` is the entry point, and the game runs fully offline.

## How to play

- **Pick a nation:** click a shirt on the grid, or press `ENTER` for a random draw.
- **Win the group:** top two of four advance. Press `ENTER` or the ▶ PLAY THE MATCH button to play your next fixture; the other fixtures are simulated from the teams' ratings.
- **In a match:** steer with `WASD` / arrow keys, hold `SHIFT` to sprint (stamina drains). Hold `SPACE` to charge a power shot and release to fire — steer with `A`/`D` as it flies to curve it. `X` plays a through ball, `L` a long ball, `C` chips over the keeper, `R` rainbow-flicks a marker, `N` nutmegs, `T` slide-tackles when defending, `B` bicycle-kicks a loose ball, `V` volleys first time, `G` rushes your keeper out. `M` mutes.
- **Knockouts:** level after 90 seconds means 30 seconds of golden goal, then penalties — pick a corner with `1`, `2` or `3` (or click a zone) to shoot, and the same keys to choose where your keeper dives.
- After full time, press `ENTER` to see the table or the bracket. `R` abandons a campaign and starts a new one.

---

<sub>Entered on [make.fun](https://make.fun/?ref=15w4cn26&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
