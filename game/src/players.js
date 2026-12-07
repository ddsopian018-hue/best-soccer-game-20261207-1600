// The fourteen players: where they stand, how they move, how tired they
// get, and how the team without the ball hunts it. The team WITH the ball
// is steered by the plan and the player's own input, never by this file.
import { FORMATION, PITCH, SPEEDS, STAMINA, TEAMS } from './config.js';
import { clamp, distance, toward } from './random.js';
import { followRoute } from './tactics.js';

let nextId = 0;

/** One player: a body on the pitch with a job, a tank of stamina and a route. */
export function makePlayer(team, slot) {
  const form = FORMATION[slot];
  return {
    id: nextId++,
    team, slot, role: form.role,
    x: 0, y: 0, homeX: 0, homeY: 0,
    faceX: TEAMS[team].attack, faceY: 0,
    stamina: STAMINA.max, tired: false,
    hasBall: false, route: null, routeIndex: 0,
    tackleCd: 0, stealTick: 0, speedMul: 1,
    radius: 14,
  };
}

/** Both teams, seven a side, in their home shape. */
export function makeTeams() {
  nextId = 0;
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 7; slot += 1) players.push(makePlayer(team, slot));
  }
  return players;
}

/** Put every player on their home spot; `kickoffTeam` takes the centre. */
export function resetFormation(players, kickoffTeam) {
  for (const p of players) {
    const form = FORMATION[p.slot];
    const attack = TEAMS[p.team].attack;
    // Mirror across the centre for the team attacking left.
    const fx = attack === 1 ? form.fx : 1 - form.fx;
    p.homeX = PITCH.x + fx * PITCH.width;
    p.homeY = PITCH.y + form.fy * PITCH.height;
    p.x = p.homeX;
    p.y = p.homeY;
    p.faceX = attack;
    p.faceY = 0;
    p.stamina = STAMINA.max;
    p.tired = false;
    p.hasBall = false;
    p.route = null;
    p.routeIndex = 0;
    p.tackleCd = 0;
    p.stealTick = 0;
  }
  // The kickoff taker stands on the ball at the centre spot.
  const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW' && p.slot === 5);
  if (taker) { taker.x = PITCH.cx - TEAMS[kickoffTeam].attack * 14; taker.y = PITCH.cy; }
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
  p.x = clamp(p.x, PITCH.x - 26, PITCH.x1 + 26);
  p.y = clamp(p.y, PITCH.y - 26, PITCH.y1 + 26);
}

/** Sprinting drains the tank; resting refills it; empty means slow. */
export function applyStamina(p, sprinting, dt) {
  if (sprinting && !p.tired) {
    p.stamina -= STAMINA.sprintDrain * dt;
    if (p.stamina <= 0) { p.stamina = 0; p.tired = true; }
  } else {
    p.stamina += STAMINA.recover * dt;
    if (p.stamina > STAMINA.max) p.stamina = STAMINA.max;
    if (p.tired && p.stamina > STAMINA.tiredAt) p.tired = false;
  }
}

export function playerSpeed(p, sprinting) {
  let base = p.role === 'GK' ? SPEEDS.keeper : SPEEDS.jog;
  if (sprinting && !p.tired) base = SPEEDS.sprint;
  if (p.tired) base *= 0.62;
  // Dribbling slows you down: the ball at your feet costs pace, which is
  // what lets a press actually catch a carrier instead of chasing shadows.
  if (p.hasBall) base = Math.min(base, SPEEDS.jog * 1.12);
  return base * p.speedMul;
}

/**
 * The defending team: the two nearest outfielders press the carrier, the
 * rest hold a goal-side shape, and the keeper tracks the ball along his line.
 * Returns nothing; it moves players in place.
 */
export function defend(players, defendingTeam, ball, dt, excludeId = -1, rng = null) {
  const defenders = players.filter((p) => p.team === defendingTeam);
  const carrier = ball.owner;
  const ownGoalX = TEAMS[defendingTeam].attack === 1 ? PITCH.x : PITCH.x1;
  const attackers = players.filter((p) => p.team !== defendingTeam && p !== carrier && p.role !== 'GK');
  const pressers = defenders
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y))
    .slice(0, 2)
    // A press only starts close in: from far away the shape holds, so a
    // carrier who receives with space gets a touch to turn and go.
    .filter((p) => distance(p.x, p.y, ball.x, ball.y) < 280);
  // Marks are claimed one per attacker: without this, every free defender
  // picks the same nearest attacker and the whole team stacks on one spot.
  // But only two may mark at all: man-marking everyone leaves no free
  // attacker, no pass ever comes off, and the game grinds to 0-0. The
  // rest hold the shape and let the attack breathe.
  const marked = new Set();
  let markersUsed = 0;
  for (const p of defenders) {
    if (p.id === excludeId) continue; // the human steers this one
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    if (p.role === 'GK') {
      // A slow loose ball near the goal is the keeper's: come out and claim it.
      const goalX = ownGoalX;
      if (ball.loose && ball.speed < 300 && Math.abs(ball.x - goalX) < 150 && Math.abs(ball.y - PITCH.cy) < 130) {
        moveToward(p, ball.x, ball.y, SPEEDS.keeper * 1.15, dt);
        continue;
      }
      // A shot flying at the goal: dive at where it will cross the line —
      // but a keeper guesses, so the dive carries one locked-in error per
      // shot, and only starts once the shot is close enough to read.
      const towardGoal = ball.loose && ball.speed > 300
        && Math.sign(ball.vx) === -TEAMS[p.team].attack
        && Math.abs(ball.x - goalX) < 340;
      if (towardGoal) {
        if (p.diveFor !== ball.lastTouch) {
          p.diveFor = ball.lastTouch;
          p.diveError = rng ? rng.range(-55, 55) : 0;
        }
        const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
        const crossY = clamp(ball.y + ball.vy * timeToLine, PITCH.cy - PITCH.goalHalf, PITCH.cy + PITCH.goalHalf);
        const guessY = clamp(crossY + (p.diveError || 0), PITCH.cy - PITCH.goalHalf, PITCH.cy + PITCH.goalHalf);
        // A dive is a guess at less than full pace: the keeper cannot cover
        // both corners in the half-second a shot takes to arrive.
        moveToward(p, goalX, guessY, SPEEDS.keeper * 0.65, dt);
        continue;
      }
      const targetY = clamp(ball.y, PITCH.cy - PITCH.goalHalf + 8, PITCH.cy + PITCH.goalHalf - 8);
      moveToward(p, ownGoalX + TEAMS[p.team].attack * -6, targetY, SPEEDS.keeper, dt);
      continue;
    }
    if (pressers.includes(p) && carrier) {
      const sprint = distance(p.x, p.y, ball.x, ball.y) > 130;
      applyStamina(p, sprint, dt);
      moveToward(p, ball.x, ball.y, playerSpeed(p, sprint), dt);
    } else {
      // Mark the nearest attacker nobody else has claimed: stand goal-side
      // of them, but loose — a marker on the attacker's shoulder kills every
      // pass, so give the receiver room to take the ball and turn. Only
      // attackers close enough to matter get a marker at all.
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
        const gx = mark.x + (ownGoalX - mark.x) * 0.22;
        const gy = mark.y + (PITCH.cy - mark.y) * 0.12;
        moveToward(p, gx, gy, SPEEDS.walk, dt);
      } else {
        const gx = p.homeX + (ball.x - PITCH.cx) * 0.18;
        const gy = p.homeY + (ball.y - PITCH.cy) * 0.22;
        moveToward(p, gx, gy, SPEEDS.walk, dt);
      }
    }
  }
}

/**
 * Teammates with a drawn run follow it; teammates without one drift back
 * toward their home spot so the shape survives the plan.
 */
export function followPlannedRuns(players, team, dt) {
  for (const p of players) {
    if (p.team !== team || p.hasBall) continue;
    if (p.route) {
      const done = followRoute(p, p.route, SPEEDS.sprint * 0.92, dt);
      applyStamina(p, true, dt);
      if (done) p.route = null;
    } else {
      applyStamina(p, false, dt);
      const d = distance(p.x, p.y, p.homeX, p.homeY);
      if (d > 26) moveToward(p, p.homeX, p.homeY, SPEEDS.walk, dt);
    }
  }
}

/**
 * The nearest outfielder of `team` chases a loose ball that has slowed
 * enough to win, skipping `excludeId` (the human-controlled player, who
 * chases on their own stick). Without this, passes roll to a spot nobody
 * runs to and the game stalls.
 */
export function chaseLooseBall(players, team, ball, dt, excludeId) {
  if (!ball.loose || ball.speed > 420) return;
  // Judge the chaser by where the ball WILL be, not where it is: the pass
  // receiver standing downfield is nearer the intercept point than a
  // teammate standing next to the passer, and picking by the ball's
  // current spot sends the wrong player after every pass.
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
    // Intercept, don't chase: run at where the ball will be.
    moveToward(best, ix, iy, playerSpeed(best, true), dt);
  }
}
