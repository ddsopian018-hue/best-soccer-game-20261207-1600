// World Cup 32 — the ten players. Five a side: a keeper, two defenders,
// a midfielder and a striker, each with a job, a tank of stamina and a
// home spot to return to. The human steers one; the rest run on the
// simple, honest AI in this file: press the carrier, mark a man, chase a
// loose ball, and let the keeper guess at shots.
import { GOAL_HALF, PITCH, SPRINT_REGEN, SPRINT_DRAIN, SPRINT_SPEED, TEAM_SIZE, WALK_SPEED } from './config.js';
import { clamp, distance, toward } from './random.js';

// Where each shirt lines up at kickoff, as fractions across and down the
// pitch from its own goal. The away team mirrors it.
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.50 },
  { role: 'DF', fx: 0.24, fy: 0.24 },
  { role: 'DF', fx: 0.24, fy: 0.76 },
  { role: 'MF', fx: 0.48, fy: 0.50 },
  { role: 'FW', fx: 0.70, fy: 0.50 },
];

let nextId = 0;

/** One player: a body on the pitch with a job and a tank of stamina. */
export function makePlayer(team, slot) {
  const form = FORMATION[slot];
  return {
    id: nextId++,
    team, slot, role: form.role,
    x: 0, y: 0, homeX: 0, homeY: 0,
    faceX: team === 0 ? 1 : -1, faceY: 0,
    stamina: 100, tired: false,
    hasBall: false, tackleCd: 0, skillCd: 0, speedMul: 1,
    diveFor: null, diveError: 0,
    radius: 14,
  };
}

/** Both teams, five a side, fresh ids. */
export function makeSquads() {
  nextId = 0;
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < TEAM_SIZE; slot += 1) players.push(makePlayer(team, slot));
  }
  return players;
}

/** Put every player on their home spot; `kickoffTeam` takes the centre. */
export function resetFormation(players, kickoffTeam) {
  for (const p of players) {
    const form = FORMATION[p.slot];
    const attack = p.team === 0 ? 1 : -1;
    const fx = attack === 1 ? form.fx : 1 - form.fx;
    p.homeX = PITCH.x0 + fx * PITCH.w;
    p.homeY = PITCH.y0 + form.fy * PITCH.h;
    p.x = p.homeX;
    p.y = p.homeY;
    p.faceX = attack;
    p.faceY = 0;
    p.stamina = 100;
    p.tired = false;
    p.hasBall = false;
    p.tackleCd = 0;
    p.skillCd = 0;
    p.diveFor = null;
  }
  const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (taker) { taker.x = PITCH.cx - (kickoffTeam === 0 ? 1 : -1) * 14; taker.y = PITCH.cy; }
}

/** Walk toward (tx, ty) at `speed`, facing the way you go. */
export function moveToward(p, tx, ty, speed, dt) {
  const d = distance(p.x, p.y, tx, ty);
  if (d < 1) return;
  const dir = toward(p.x, p.y, tx, ty);
  const step = Math.min(d, speed * dt);
  p.x += dir.x * step;
  p.y += dir.y * step;
  p.faceX = dir.x;
  p.faceY = dir.y;
  p.x = clamp(p.x, PITCH.x0 - 26, PITCH.x1 + 26);
  p.y = clamp(p.y, PITCH.y0 - 26, PITCH.y1 + 26);
}

/** Sprinting drains the tank; resting refills it; empty means slow. */
export function applyStamina(p, sprinting, dt) {
  if (sprinting && !p.tired) {
    p.stamina -= SPRINT_DRAIN * dt;
    if (p.stamina <= 0) { p.stamina = 0; p.tired = true; }
  } else {
    p.stamina += SPRINT_REGEN * dt;
    if (p.stamina > 100) p.stamina = 100;
    if (p.tired && p.stamina > 22) p.tired = false;
  }
}

export function playerSpeed(p, sprinting) {
  let base = p.role === 'GK' ? 205 : 175;
  if (sprinting && !p.tired) base = SPRINT_SPEED;
  if (p.tired) base *= 0.62;
  if (p.hasBall) base = Math.min(base, 195); // dribbling costs pace
  return base * p.speedMul;
}

/**
 * The team without the ball: the nearest outfielders press the carrier,
 * the rest mark goal-side, and the keeper tracks the ball and guesses at
 * shots. `excludeId` is the human-controlled player, steered elsewhere.
 */
export function defend(players, defendingTeam, ball, dt, excludeId, rng) {
  const defenders = players.filter((p) => p.team === defendingTeam);
  const carrier = ball.owner;
  const ownGoalX = defendingTeam === 0 ? PITCH.x0 : PITCH.x1;
  const attackDir = defendingTeam === 0 ? 1 : -1;
  const pressers = defenders
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y))
    .slice(0, 2)
    .filter((p) => distance(p.x, p.y, ball.x, ball.y) < 300);
  const marked = new Set();
  let markersUsed = 0;
  for (const p of defenders) {
    if (p.id === excludeId) continue;
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.role === 'GK') {
      const goalX = ownGoalX;
      if (ball.loose && ball.speed < 300 && Math.abs(ball.x - goalX) < 150 && Math.abs(ball.y - PITCH.cy) < 130) {
        moveToward(p, ball.x, ball.y, 235, dt);
        continue;
      }
      const incoming = ball.loose && ball.speed > 300
        && Math.sign(ball.vx) === -attackDir
        && Math.abs(ball.x - goalX) < 260;
      if (incoming) {
        if (p.diveFor !== ball.lastTouch) {
          p.diveFor = ball.lastTouch;
          p.diveError = rng ? rng() * 170 - 85 : 0;
        }
        const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
        const crossY = clamp(ball.y + ball.vy * timeToLine, PITCH.cy - GOAL_HALF, PITCH.cy + GOAL_HALF);
        const guessY = clamp(crossY + p.diveError, PITCH.cy - GOAL_HALF, PITCH.cy + GOAL_HALF);
        moveToward(p, goalX, guessY, 100, dt);
        continue;
      }
      const targetY = clamp(ball.y, PITCH.cy - GOAL_HALF + 8, PITCH.cy + GOAL_HALF - 8);
      // Stand just INSIDE the line: a keeper behind his own line carries
      // the ball past it, and the next release is an own goal.
      moveToward(p, ownGoalX + attackDir * 8, targetY, 205, dt);
      continue;
    }
    if (pressers.includes(p) && carrier) {
      const sprint = distance(p.x, p.y, ball.x, ball.y) > 130;
      applyStamina(p, sprint, dt);
      moveToward(p, ball.x, ball.y, playerSpeed(p, sprint), dt);
    } else {
      const attackers = players.filter((q) => q.team !== defendingTeam && q !== carrier && q.role !== 'GK');
      let mark = null;
      let markD = 150;
      for (const a of attackers) {
        if (marked.has(a.id)) continue;
        const d = distance(p.x, p.y, a.x, a.y);
        if (d < markD) { markD = d; mark = a; }
      }
      applyStamina(p, false, dt);
      if (mark && markersUsed < 2) {
        marked.add(mark.id);
        markersUsed += 1;
        moveToward(p, mark.x + (ownGoalX - mark.x) * 0.22, mark.y + (PITCH.cy - mark.y) * 0.12, WALK_SPEED, dt);
      } else {
        moveToward(p, p.homeX + (ball.x - PITCH.cx) * 0.18, p.homeY + (ball.y - PITCH.cy) * 0.22, WALK_SPEED, dt);
      }
    }
  }
}

/**
 * The team with the ball, off the ball: the striker makes a run toward
 * goal, the midfielder finds space, and everyone else drifts home so the
 * shape survives. `excludeId` is the carrier, steered by the human or AI.
 */
export function supportRuns(players, attackingTeam, ball, dt, excludeId) {
  for (const p of players) {
    if (p.team !== attackingTeam || p.id === excludeId || p.hasBall || p.role === 'GK') continue;
    applyStamina(p, false, dt);
    const goalX = attackingTeam === 0 ? PITCH.x1 : PITCH.x0;
    if (p.role === 'FW') {
      // The striker bends a run toward the far post, ahead of the ball.
      const tx = goalX - (attackingTeam === 0 ? 1 : -1) * 120;
      const ty = PITCH.cy + (p.y < PITCH.cy ? -90 : 90);
      moveToward(p, tx, ty, 190, dt);
    } else if (p.role === 'MF') {
      const tx = p.homeX + (ball.x - PITCH.cx) * 0.3;
      const ty = p.homeY + (ball.y - PITCH.cy) * 0.3;
      moveToward(p, tx, ty, WALK_SPEED, dt);
    } else {
      const d = distance(p.x, p.y, p.homeX, p.homeY);
      if (d > 26) moveToward(p, p.homeX, p.homeY, WALK_SPEED, dt);
    }
  }
}

/**
 * The nearest outfielder chases a loose ball that has slowed enough to
 * win, running at where it will be rather than where it is.
 */
export function chaseLooseBall(players, team, ball, dt, excludeId) {
  if (!ball.loose || ball.speed > 420) return;
  const lead = 0.35;
  const ix = ball.x + ball.vx * lead;
  const iy = ball.y + ball.vy * lead;
  let best = null;
  let bestD = 340;
  for (const p of players) {
    if (p.team !== team || p.id === excludeId || p.role === 'GK' || p.hasBall) continue;
    const d = distance(p.x, p.y, ix, iy);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    applyStamina(best, true, dt);
    moveToward(best, ix, iy, playerSpeed(best, true), dt);
  }
}
