// The ball: ground roll, rising shots with a shadow, and the loose-ball
// physics every pass and tackle shares. Height (z) is real: a shot climbs,
// hangs, and drops, and the shadow stays on the turf so the eye can track it.
import { BALL, PITCH } from './config.js';
import { clamp } from './random.js';

export class Ball {
  constructor() {
    this.x = PITCH.cx;
    this.y = PITCH.cy;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the player carrying it, or null while loose
    this.lastTouch = null;
  }

  reset(x, y) {
    this.x = x; this.y = y; this.z = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.owner = null; this.lastTouch = null;
  }

  get loose() { return this.owner === null; }
  get speed() { return Math.sqrt(this.vx * this.vx + this.vy * this.vy); }

  /** Glue the ball to its carrier's feet. */
  carry(player) {
    this.owner = player;
    this.x = player.x + player.faceX * 16;
    this.y = player.y + player.faceY * 16;
    this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.lastTouch = player;
  }

  /** A pass that travels: flat, fast, toward (tx, ty) with a lead. */
  passTo(tx, ty, speed, fromPlayer) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.owner = null;
    this.vx = (dx / len) * speed;
    this.vy = (dy / len) * speed;
    this.vz = 0;
    this.lastTouch = fromPlayer;
  }

  /** A shot that rises: it climbs off the turf and drops late. */
  shootAt(tx, ty, power, lift, fromPlayer) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.owner = null;
    this.vx = (dx / len) * power;
    this.vy = (dy / len) * power;
    this.vz = lift;
    this.lastTouch = fromPlayer;
  }

  /** Loose knock: a tackle poke or a deflection. */
  knock(dx, dy, power, fromPlayer) {
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.owner = null;
    this.vx = (dx / len) * power;
    this.vy = (dy / len) * power;
    this.vz = 90;
    this.lastTouch = fromPlayer;
  }

  update(dt) {
    if (this.owner) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= BALL.gravity * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = -this.vz * BALL.bounce;
        if (Math.abs(this.vz) < 60) this.vz = 0;
      }
    }
    // Ground friction, heavier once the ball is rolling than while it flies.
    const damp = this.z > 2 ? 0.12 : BALL.friction;
    const f = Math.exp(-damp * dt);
    this.vx *= f;
    this.vy *= f;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    this.x = clamp(this.x, PITCH.x - PITCH.goalDepth - 6, PITCH.x1 + PITCH.goalDepth + 6);
    this.y = clamp(this.y, PITCH.y - 24, PITCH.y1 + 24);
  }
}
