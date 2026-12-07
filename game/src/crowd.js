// The crowd: two stands of dots around the pitch that murmur, lean toward
// the ball, and erupt when it crosses the line. The reaction is the payoff
// for a goal, so it is loud, visible, and impossible to miss.
import { COLORS, PITCH } from './config.js';

const STAND_ROWS = 3;
const STAND_GAP = 22;

export class Crowd {
  constructor(rng) {
    this.rng = rng;
    this.excitement = 0.25;
    this.time = 0;
    this.dots = [];
    this.reset();
  }

  reset() {
    this.excitement = 0.25;
    this.time = 0;
    this.dots = [];
    const colors = [COLORS.crowdA, COLORS.crowdB, COLORS.crowdC, COLORS.crowdD];
    for (let row = 0; row < STAND_ROWS; row += 1) {
      for (let x = PITCH.x + 10; x < PITCH.x1 - 6; x += STAND_GAP) {
        this.dots.push(this.makeDot(x, PITCH.y - 26 - row * 20, colors, row));
        this.dots.push(this.makeDot(x, PITCH.y1 + 26 + row * 20, colors, row));
      }
    }
  }

  makeDot(x, y, colors, row) {
    return {
      x: x + this.rng.range(-4, 4),
      y,
      color: this.rng.pick(colors),
      phase: this.rng.range(0, Math.PI * 2),
      speed: this.rng.range(2.2, 4.2),
      row,
    };
  }

  goalBurst() {
    this.excitement = 1;
  }

  update(dt, nearGoal = false) {
    this.time += dt;
    // A loose ball near either goal lifts the murmur: the crowd leans in.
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
