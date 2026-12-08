// World Cup 32 — the crowd. Two stands of coloured dots down the sides
// of the pitch that murmur, lean toward the ball, and erupt when it
// crosses the line. The reaction is the payoff for a goal, so it is loud,
// visible, and impossible to miss — and the stands take the stadium's
// crowd colour, so each ground feels like its own place.
import { PITCH, STAGE_W } from './config.js';

export class Crowd {
  constructor(rng, crowdColor) {
    this.rng = rng;
    this.crowdColor = crowdColor || '#ffd21f';
    this.excitement = 0.25;
    this.time = 0;
    this.dots = [];
    this.reset();
  }

  reset() {
    this.excitement = 0.25;
    this.time = 0;
    this.dots = [];
    // The stands run down the SIDES of the pitch, in the margins the HUD
    // and the ticker do not cover: three columns a side, so the crowd is
    // visible in every frame instead of hiding behind the scoreboard.
    const colors = [this.crowdColor, '#e8eef6', '#f2c14e', '#7bc96f', '#e2574c'];
    for (let row = 0; row < 27; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        const y = PITCH.y0 + 12 + row * 22;
        this.dots.push(this.makeDot(12 + col * 22, y, colors, row));
        this.dots.push(this.makeDot(STAGE_W - 34 + col * 22, y, colors, row));
      }
    }
  }

  makeDot(x, y, colors, row) {
    return {
      x: x + (this.rng() * 8 - 4),
      y,
      color: colors[Math.floor(this.rng() * colors.length)],
      phase: this.rng() * Math.PI * 2,
      speed: 2.2 + this.rng() * 2,
      row,
    };
  }

  goalBurst() {
    this.excitement = 1;
  }

  update(dt, nearGoal = false) {
    this.time += dt;
    const target = nearGoal ? 0.55 : 0.25;
    this.excitement += (target - this.excitement) * Math.min(1, dt * 0.55);
  }

  /** How high this dot jumps right now: excitement times its own rhythm. */
  jump(dot) {
    const wave = Math.sin(this.time * dot.speed + dot.phase);
    const amp = 2 + this.excitement * 11;
    return wave > 0.4 ? (wave - 0.4) * amp : 0;
  }
}
