// World Cup 32 — the ball. It rolls on the ground, rises on chips and
// shots, and falls back under gravity, with its shadow staying on the
// turf so the eye can track it. Weather reaches it here: rain grips it,
// wind pushes it sideways, and a chip in the snow hangs a little longer.
import { BALL_FRICTION, BALL_GRAVITY, BALL_RADIUS, GOAL_DEPTH, PITCH } from './config.js';
import { clamp } from './random.js';

export class Ball {
  constructor() {
    this.x = PITCH.cx;
    this.y = PITCH.cy;
    this.z = 0; // height above the turf
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null; // the player carrying it, or null while loose
    this.lastTouch = null;
    // The last player of EACH team to touch the ball: a goal is credited
    // to the scoring team's last toucher, never to a defender or keeper
    // whose parry or clearance went in off them.
    this.lastByTeam = [null, null];
    // A live shot and the team that hit it: a parried shot that goes in
    // is still the shooter's goal.
    this.shotLive = false;
    this.shotTeam = null;
    this.curve = 0; // sideways bend applied to a shot in flight
  }

  reset(x, y) {
    this.x = x; this.y = y; this.z = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.owner = null; this.lastTouch = null; this.curve = 0;
    this.lastByTeam = [null, null];
    this.shotLive = false;
    this.shotTeam = null;
  }

  get loose() { return this.owner === null; }
  get speed() { return Math.sqrt(this.vx * this.vx + this.vy * this.vy); }

  /** Stick the ball to its carrier's feet. The ball is clamped inside
   *  the pitch: a keeper standing on his line must never carry it past
   *  the line, or the next release is an instant own goal. */
  carry(player) {
    this.owner = player;
    this.x = clamp(player.x + player.faceX * 16, PITCH.x0, PITCH.x1);
    this.y = clamp(player.y + player.faceY * 16, PITCH.y0, PITCH.y1);
    this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.curve = 0;
    this.lastTouch = player;
    if (player) this.lastByTeam[player.team] = player;
    this.shotLive = false;
  }

  /** A pass that travels flat and fast toward (tx, ty). */
  passTo(tx, ty, speed, fromPlayer) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.owner = null;
    this.vx = (dx / len) * speed;
    this.vy = (dy / len) * speed;
    this.vz = 0;
    this.curve = 0;
    this.lastTouch = fromPlayer;
    if (fromPlayer) this.lastByTeam[fromPlayer.team] = fromPlayer;
    this.shotLive = false; // a pass is not a shot
  }

  /** A shot toward (tx, ty): power sets the pace, lift sets the rise, and
   *  `curve` bends it sideways while it flies. `isShot` marks a real
   *  attempt on goal: while a live shot is flying, any goal it produces
   *  belongs to the shooter, even if a defender gets a touch on the way
   *  in — only a ball that was never a shot can be an own goal. */
  shootAt(tx, ty, power, lift, curve, fromPlayer, isShot) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.owner = null;
    this.vx = (dx / len) * power;
    this.vy = (dy / len) * power;
    this.vz = lift;
    this.curve = curve || 0;
    this.lastTouch = fromPlayer;
    if (fromPlayer) this.lastByTeam[fromPlayer.team] = fromPlayer;
    if (isShot && fromPlayer) {
      this.shotLive = true;
      this.shotTeam = fromPlayer.team;
    } else {
      this.shotLive = false;
    }
  }

  /** A loose knock: a tackle poke, a deflection, a keeper parry. */
  knock(dx, dy, power, fromPlayer) {
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.owner = null;
    this.vx = (dx / len) * power;
    this.vy = (dy / len) * power;
    this.vz = 110;
    this.curve = 0;
    this.lastTouch = fromPlayer;
    if (fromPlayer) this.lastByTeam[fromPlayer.team] = fromPlayer;
    this.shotLive = false; // a knock is not a shot
  }

  /** Roll, fly and fall. `weather` is the stadium's weather record. */
  update(dt, weather) {
    if (this.owner) return;
    const drag = BALL_FRICTION * (weather ? weather.ballDrag : 1);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= BALL_GRAVITY * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = -this.vz * 0.45;
        if (Math.abs(this.vz) < 60) this.vz = 0;
      }
    }
    // A curving shot bends sideways while it is still in the air.
    if (this.curve !== 0 && this.z > 2) {
      this.vy += this.curve * dt;
      this.curve *= Math.exp(-1.4 * dt);
    }
    // Wind pushes a loose ball sideways across the pitch.
    if (weather && weather.wind) this.vx += weather.wind * 0.12 * dt;
    const damp = this.z > 2 ? 0.12 : drag;
    const f = Math.exp(-damp * dt);
    this.vx *= f;
    this.vy *= f;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    this.x = clamp(this.x, PITCH.x0 - GOAL_DEPTH - 6, PITCH.x1 + GOAL_DEPTH + 6);
    this.y = clamp(this.y, PITCH.y0 - 24, PITCH.y1 + 24);
  }
}

export { BALL_RADIUS };
