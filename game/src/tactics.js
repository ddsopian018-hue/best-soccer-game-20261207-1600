// The chalkboard plan: the called plays drawn in the PLAN phase, and the
// route-following that executes them in the PLAY phase. A play is either a
// RUN (one teammate sprints along the drawn arrows) or a PASS (the ball
// carrier hits the drawn spot, leading the nearest teammate to it).
import { MAX_PLAYS, TEAMS } from './config.js';
import { distance, toward } from './random.js';

export class ChalkPlan {
  constructor() {
    this.plays = [];
  }

  get count() { return this.plays.length; }
  get full() { return this.plays.length >= MAX_PLAYS; }
  get empty() { return this.plays.length === 0; }

  addRun(playerId, points) {
    if (this.full || points.length < 2) return false;
    this.plays.push({ kind: 'run', playerId, points: points.slice() });
    return true;
  }

  addPass(playerId, points) {
    if (this.full || points.length < 2) return false;
    this.plays.push({ kind: 'pass', playerId, points: points.slice() });
    return true;
  }

  clear() { this.plays = []; }

  runFor(playerId) {
    return this.plays.find((p) => p.kind === 'run' && p.playerId === playerId) || null;
  }

  passPlay() {
    return this.plays.find((p) => p.kind === 'pass') || null;
  }
}

/**
 * Walk `player` along `points` at `speed` for one step. Returns true when
 * the last point is reached. The player slows into each corner so a drawn
 * bend reads as a bend, not a teleport.
 */
export function followRoute(player, points, speed, dt) {
  if (player.routeIndex >= points.length) return true;
  const target = points[player.routeIndex];
  const d = distance(player.x, player.y, target.x, target.y);
  const step = speed * dt;
  if (d <= step + 2) {
    player.x = target.x;
    player.y = target.y;
    player.routeIndex += 1;
    return player.routeIndex >= points.length;
  }
  const dir = toward(player.x, player.y, target.x, target.y);
  player.x += dir.x * step;
  player.y += dir.y * step;
  player.faceX = dir.x;
  player.faceY = dir.y;
  return false;
}

/** The teammate of `team` nearest (x, y), skipping `excludeId`. */
export function nearestTeammate(players, team, x, y, excludeId) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.id === excludeId) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** The most open teammate: the one with the most space around them. */
export function mostOpenTeammate(players, team, carrier, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== team || p.id === carrier.id || p.role === 'GK') continue;
    let nearestOpp = Infinity;
    for (const o of opponents) {
      nearestOpp = Math.min(nearestOpp, distance(p.x, p.y, o.x, o.y));
    }
    const forward = (p.x - carrier.x) * teamAttackSign(team);
    const score = nearestOpp + forward * 0.9;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function teamAttackSign(team) {
  return TEAMS[team].attack;
}
