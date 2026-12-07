// The match itself: players, ball physics, AI, goals, the clock, power-ups, the
// crowd's excitement and the tournament ladder. No drawing and no browser in it:
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, banners) without the world knowing about screens.
// Nothing here uses Math.random — every chance comes from the seeded generator,
// so the same seed replays the same match.
import {
  BALL, CENTRE, DIFFICULTIES, GOAL, HOME, HOME_TEAM, MATCH_SECONDS, OVERTIME_SECONDS,
  CELEBRATE_SECONDS, KICKOFF_SECONDS, PITCH, PLAYER, POWERUP, ROLES, STAGES,
} from './config.js';
import { clamp, dist, pick, range } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_SAVE = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_KICKOFF = 8;
export const EVENT_OVERTIME = 16;
export const EVENT_POWERUP = 32;
export const EVENT_TACKLE = 64;
export const EVENT_PASS = 128;
export const EVENT_SHOT = 256;

const NUMBERS = [1, 4, 5, 8, 9];
const MOUTH_HALF = (GOAL.bottom - GOAL.top) / 2;
const MOUTH_CENTRE = (GOAL.top + GOAL.bottom) / 2;

function mirrorHome(role) {
  const h = HOME[role];
  return { x: 1280 - h.x, y: h.y };
}

export function createMatch(random, options) {
  const difficulty = DIFFICULTIES[options.difficultyIndex ?? 1];
  const stage = STAGES[options.stageIndex ?? 0];
  const awaySpeed = difficulty.speed * stage.speed;
  const awayAim = Math.min(difficulty.aim, stage.aim) + 6;
  const awayReact = Math.min(difficulty.react, stage.react);

  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let ri = 0; ri < 5; ri += 1) {
      const home = team === 0 ? HOME[ri] : mirrorHome(ri);
      players.push({
        team, role: ROLES[ri], num: NUMBERS[ri],
        color: team === 0 ? HOME_TEAM.color : stage.color,
        trim: team === 0 ? HOME_TEAM.trim : stage.trim,
        x: home.x, y: home.y, homeX: home.x, homeY: home.y,
        vx: 0, vy: 0, fx: team === 0 ? 1 : -1, fy: 0,
        speed: (ROLES[ri] === 'GK' ? PLAYER.gkSpeed : PLAYER.speed) * (team === 1 ? awaySpeed : 1),
        stamina: PLAYER.staminaMax,
        canSprint: true,
        stealTimer: 0, tackleTimer: 0, tackleCd: 0, lungeX: 0, lungeY: 0,
        thinkTimer: range(random, 0, 0.3), decideTimer: 0,
        targetX: home.x, targetY: home.y,
        buffs: { TURBO: 0, POWER: 0, WALL: 0 },
        hasBall: false,
      });
    }
  }

  const ball = { x: CENTRE.x, y: CENTRE.y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, shotTeam: -1, lastTouch: 0 };
  const state = {
    players, ball,
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | celebrate | over
    phaseTimer: KICKOFF_SECONDS,
    overtime: false,
    celebrateTeam: -1,
    stage, difficulty,
    stageIndex: options.stageIndex ?? 0,
    shotsOnTarget: [0, 0],
    possessionTime: [0, 0],
    excitement: 0.25,
    controlled: 4, // index into players: the home striker starts on the ball
    powerup: null,
    powerupTimer: POWERUP.firstAt,
    particles: [],
    winner: -1, // 0 home wins, 1 away wins, set at full time
    decidedBy: '', // 'score' | 'golden goal' | 'shots on target' | 'possession' | 'the crowd vote'
  };

  function goalTarget(team) {
    return team === 0 ? { x: PITCH.x1, y: MOUTH_CENTRE } : { x: PITCH.x0, y: MOUTH_CENTRE };
  }

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === 0 ? 1 : -1;
      p.fy = 0;
      p.stealTimer = 0;
      p.tackleTimer = 0;
      p.tackleCd = 0;
      p.hasBall = false;
    }
    ball.x = CENTRE.x;
    ball.y = CENTRE.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.shotTeam = -1;
    const striker = players[kickoffTeam === 0 ? 4 : 9];
    ball.owner = striker;
    striker.hasBall = true;
    striker.x = CENTRE.x - (kickoffTeam === 0 ? 24 : -24);
    striker.y = CENTRE.y;
    ball.lastTouch = kickoffTeam;
    state.controlled = kickoffTeam === 0 ? 4 : nearestHomeOutfield();
  }

  function nearestHomeOutfield() {
    let best = 4;
    let bestD = Infinity;
    for (let i = 1; i < 5; i += 1) {
      const d = dist(players[i].x, players[i].y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function giveBallTo(player) {
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = player;
    player.hasBall = true;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.shotTeam = -1;
    ball.lastTouch = player.team;
  }

  function looseBall(vx, vy) {
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = null;
    ball.vx = vx;
    ball.vy = vy;
    ball.vz = 0;
    ball.shotTeam = -1;
  }

  function spawnConfetti(x, y, teamColor) {
    for (let i = 0; i < 90; i += 1) {
      state.particles.push({
        x: x + range(random, -30, 30),
        y: y + range(random, -20, 20),
        vx: range(random, -160, 160),
        vy: range(random, -320, -40),
        life: range(random, 0.8, 1.8),
        maxLife: 1.8,
        color: i % 3 === 0 ? teamColor : pick(random, ['#f59e0b', '#f8fafc', '#38bdf8', '#ec4899']),
        size: range(random, 3, 7),
      });
    }
  }

  function spawnPowerup() {
    state.powerup = {
      type: pick(random, POWERUP.types),
      x: range(random, PITCH.x0 + 120, PITCH.x1 - 120),
      y: range(random, PITCH.y0 + 80, PITCH.y1 - 80),
    };
  }

  function applyBuff(player, type) {
    player.buffs[type] = POWERUP.durations[type];
  }

  function shootBall(shooter, targetX, targetY, power) {
    const speed = BALL.shotBase + BALL.shotCharge * power;
    const dx = targetX - ball.x;
    const dy = targetY - ball.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const rise = 140 + 300 * power; // a charged shot rises off the turf
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = null;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = rise;
    ball.shotTeam = shooter.team;
    ball.lastTouch = shooter.team;
    shooter.fx = dx / len;
    shooter.fy = dy / len;
    return EVENT_SHOT;
  }

  function passBall(passer) {
    // Best teammate: open space first, forward progress second.
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== passer.team || mate === passer || mate.role === 'GK') continue;
      let nearestOpp = Infinity;
      for (const opp of players) {
        if (opp.team === passer.team) continue;
        nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
      }
      const forward = (mate.x - passer.x) * (passer.team === 0 ? 1 : -1);
      const score = nearestOpp * 1.4 + forward * 0.9 - dist(mate.x, mate.y, passer.x, passer.y) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return 0;
    const lead = 0.22;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = null;
    ball.vx = (dx / len) * BALL.passSpeed;
    ball.vy = (dy / len) * BALL.passSpeed;
    ball.vz = 0;
    ball.shotTeam = -1;
    ball.lastTouch = passer.team;
    passer.fx = dx / len;
    passer.fy = dy / len;
    return EVENT_PASS;
  }

  function aimError(p) {
    return p.team === 1 ? awayAim : difficulty.aim;
  }

  function aiDecide(p, dt) {
    p.decideTimer -= dt;
    if (p.decideTimer > 0) return 0;
    p.decideTimer = p.team === 1 ? awayReact : 0.28;
    if (!p.hasBall) return 0;
    const goal = goalTarget(p.team);
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const nearestOpp = nearestOpponent(p);
    const pressured = nearestOpp && nearestOpp.d < 90;
    if (dGoal < 250 && random() < 0.5) {
      // Only pull the trigger when the lane is open: a defender standing on
      // the line from boot to goal blocks the shot, so the carrier dribbles on.
      const aimY = MOUTH_CENTRE + (random() < 0.5 ? -1 : 1) * range(random, 18, MOUTH_HALF - 6);
      let blocked = false;
      for (const opp of players) {
        if (opp.team === p.team) continue;
        for (const t of [0.35, 0.6, 0.85]) {
          const px = p.x + (goal.x - p.x) * t;
          const py = p.y + (aimY - p.y) * t;
          if (dist(opp.x, opp.y, px, py) < 34) {
            blocked = true;
            break;
          }
        }
        if (blocked) break;
      }
      if (!blocked) {
        const aimErr = range(random, -aimError(p), aimError(p));
        return shootBall(p, goal.x, aimY + aimErr, range(random, 0.45, 1));
      }
    }
    if (pressured && random() < 0.9) return passBall(p);
    if (dGoal > 420 && random() < 0.3) return passBall(p);
    return 0;
  }

  function nearestOpponent(p) {
    let best = null;
    let bestD = Infinity;
    for (const o of players) {
      if (o.team === p.team) continue;
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best ? { player: best, d: bestD } : null;
  }

  function aiTarget(p) {
    const carrier = ball.owner;
    const ballX = ball.x;
    const ballY = ball.y;
    if (p.role === 'GK') {
      const goalX = p.team === 0 ? PITCH.x0 + 14 : PITCH.x1 - 14;
      const trackY = clamp(ballY, GOAL.top + 8, GOAL.bottom - 8);
      const press = clamp((p.team === 0 ? PITCH.x1 - ballX : ballX - PITCH.x0) / 500, 0, 1);
      // A shot flying at this goal: dive for where it will cross the line.
      if (ball.shotTeam !== -1 && ball.shotTeam !== p.team) {
        const toward = p.team === 0 ? ball.vx < 0 : ball.vx > 0;
        if (toward) {
          const t = (goalX - ballX) / ball.vx;
          if (t > 0 && t < 1.2) {
            return { x: goalX, y: clamp(ballY + ball.vy * t, GOAL.top - 6, GOAL.bottom + 6) };
          }
        }
      }
      return { x: goalX + (p.team === 0 ? press * 26 : -press * 26), y: trackY };
    }
    if (carrier && carrier.team === p.team) {
      // Support the attack: push up, spread wide of the ball.
      const up = p.team === 0 ? 1 : -1;
      const spread = p.role === 'DF' ? -0.35 : p.role === 'MF' ? 0.15 : 0.55;
      return {
        x: clamp(p.homeX + up * 190 + (ballX - 640) * spread, PITCH.x0 + 30, PITCH.x1 - 30),
        y: clamp(p.homeY + (ballY - 360) * 0.45, PITCH.y0 + 30, PITCH.y1 - 30),
      };
    }
    if (carrier && carrier.team !== p.team) {
      // Press: the nearest two outfielders hunt the carrier, the rest go goal-side.
      const hunters = players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
      const isHunter = hunters[0] === p || hunters[1] === p;
      if (isHunter) return { x: carrier.x, y: carrier.y };
      const goalSide = p.team === 0 ? PITCH.x0 + 90 : PITCH.x1 - 90;
      return {
        x: clamp((p.homeX + goalSide) / 2 + (ballX - 640) * 0.2, PITCH.x0 + 30, PITCH.x1 - 30),
        y: clamp(p.homeY + (ballY - 360) * 0.3, PITCH.y0 + 30, PITCH.y1 - 30),
      };
    }
    // Loose ball: nearest outfielder chases, the rest hold shape.
    const chasers = players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ballX, ballY) - dist(b.x, b.y, ballX, ballY));
    if (chasers[0] === p) return { x: ballX, y: ballY };
    return {
      x: clamp(p.homeX + (ballX - 640) * 0.25, PITCH.x0 + 30, PITCH.x1 - 30),
      y: clamp(p.homeY + (ballY - 360) * 0.35, PITCH.y0 + 30, PITCH.y1 - 30),
    };
  }

  function movePlayer(p, tx, ty, dt, sprinting) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 4) {
      p.vx *= Math.exp(-8 * dt);
      p.vy *= Math.exp(-8 * dt);
    } else {
      let speed = p.speed;
      if (p.hasBall) speed *= 0.86;
      if (sprinting) speed *= p.role === 'GK' ? 1.9 : PLAYER.sprintMul; // the keeper's dive
      if (p.tackleTimer > 0) speed *= 2.1; // the lunge
      const ax = (dx / d) * PLAYER.accel;
      const ay = (dy / d) * PLAYER.accel;
      p.vx += ax * dt;
      p.vy += ay * dt;
      const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (v > speed) {
        p.vx = (p.vx / v) * speed;
        p.vy = (p.vy / v) * speed;
      }
      p.fx = dx / d;
      p.fy = dy / d;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, 24, 1256);
    p.y = clamp(p.y, 24, 696);
  }

  function separatePlayers() {
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function updateBall(dt) {
    let events = 0;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.fx * 18;
      ball.y = o.y + o.fy * 18;
      ball.z = 0;
      return events;
    }
    const damp = ball.z > 1 ? BALL.airDamp : BALL.rollDamp;
    const f = Math.exp(-damp * dt);
    ball.vx *= f;
    ball.vy *= f;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= BALL.gravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 70) {
          ball.vz = -ball.vz * BALL.bounce;
          events |= 0; // bounce thud handled by caller via speed check
        } else ball.vz = 0;
      }
    }
    // Top / bottom walls always bounce (arcade boards).
    if (ball.y < PITCH.y0 + BALL.radius) {
      ball.y = PITCH.y0 + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y > PITCH.y1 - BALL.radius) {
      ball.y = PITCH.y1 - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    // Goal lines: inside the mouth the ball can cross (a goal); outside it bounces.
    const inMouth = ball.y > GOAL.top && ball.y < GOAL.bottom;
    if (ball.x > PITCH.x1 + BALL.radius) {
      if (inMouth && ball.x > PITCH.x1 + 2) events |= scoreGoal(0);
      else {
        ball.x = PITCH.x1 + BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.6;
      }
    } else if (ball.x < PITCH.x0 - BALL.radius) {
      if (inMouth && ball.x < PITCH.x0 - 2) events |= scoreGoal(1);
      else {
        ball.x = PITCH.x0 - BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.6;
      }
    }
    return events;
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    if (ball.shotTeam >= 0) state.shotsOnTarget[ball.shotTeam] += 1;
    state.celebrateTeam = team;
    state.phase = 'celebrate';
    state.phaseTimer = CELEBRATE_SECONDS;
    state.excitement = 1;
    const gx = team === 0 ? PITCH.x1 + 10 : PITCH.x0 - 10;
    spawnConfetti(gx, MOUTH_CENTRE, team === 0 ? HOME_TEAM.color : stage.color);
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    if (state.overtime) {
      state.decidedBy = 'golden goal';
      state.winner = team;
    }
    return EVENT_GOAL;
  }

  function endMatch(decidedBy) {
    state.phase = 'over';
    state.phaseTimer = 0;
    if (state.score[0] !== state.score[1]) {
      state.winner = state.score[0] > state.score[1] ? 0 : 1;
      state.decidedBy = decidedBy;
    } else if (state.shotsOnTarget[0] !== state.shotsOnTarget[1]) {
      state.winner = state.shotsOnTarget[0] > state.shotsOnTarget[1] ? 0 : 1;
      state.decidedBy = 'shots on target';
    } else if (state.possessionTime[0] !== state.possessionTime[1]) {
      state.winner = state.possessionTime[0] > state.possessionTime[1] ? 0 : 1;
      state.decidedBy = 'possession';
    } else {
      state.winner = 0;
      state.decidedBy = 'the crowd vote';
    }
    return EVENT_FULLTIME;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.vy += 520 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0 || pt.y > 720) state.particles.splice(i, 1);
    }
  }

  resetPositions(0);
  state.phase = 'kickoff';
  state.phaseTimer = KICKOFF_SECONDS;

  /**
   * One fixed step. `ctrl` steers the human-controlled player:
   * { dir:{x,y}, sprint, shoot (power 0..1 when the shot is released, else null),
   *   shootTarget {x,y}|null, pass, tackle, switch }.
   */
  function step(dt, ctrl) {
    let events = 0;
    updateParticles(dt);
    state.excitement = Math.max(0.25, state.excitement - 0.03 * dt);

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'celebrate') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (state.overtime) {
          events |= endMatch('golden goal');
        } else {
          resetPositions(state.celebrateTeam === 0 ? 1 : 0);
          state.phase = 'kickoff';
          state.phaseTimer = KICKOFF_SECONDS;
        }
      }
      return events;
    }
    if (state.phase === 'over') return events;

    // The clock runs only while the ball is live.
    state.clock -= dt;
    if (ball.owner) state.possessionTime[ball.owner.team] += dt;

    // Power-up spawns and pickups (the human's player only).
    state.powerupTimer -= dt;
    if (state.powerupTimer <= 0 && !state.powerup) {
      spawnPowerup();
      state.powerupTimer = range(random, POWERUP.everyMin, POWERUP.everyMax);
    }
    if (state.powerup) {
      const c = players[state.controlled];
      if (c && dist(c.x, c.y, state.powerup.x, state.powerup.y) < PLAYER.radius + POWERUP.radius) {
        applyBuff(c, state.powerup.type);
        state.powerup = null;
        events |= EVENT_POWERUP;
      }
    }

    // Switch control (Tab): nearest home outfielder to the ball.
    if (ctrl && ctrl.switch) state.controlled = nearestHomeOutfield();

    // Auto-switch: chase the ball with the nearest home outfielder when we do not
    // have it; stick to the carrier when we do.
    if (!ball.owner || ball.owner.team !== 0) {
      const nearest = nearestHomeOutfield();
      const cur = players[state.controlled];
      if (nearest !== state.controlled && dist(players[nearest].x, players[nearest].y, ball.x, ball.y) < dist(cur.x, cur.y, ball.x, ball.y) - 40) {
        state.controlled = nearest;
      }
    } else if (ball.owner.team === 0 && ball.owner.role !== 'GK') {
      state.controlled = players.indexOf(ball.owner);
    }

    const controlled = players[state.controlled];

    // The human's one-shot actions.
    if (ctrl && controlled) {
      if (ctrl.pass && controlled.hasBall) events |= passBall(controlled);
      if (ctrl.tackle && controlled.tackleCd <= 0 && !controlled.hasBall) {
        controlled.tackleTimer = PLAYER.tackleLunge;
        controlled.tackleCd = PLAYER.tackleCooldown;
        events |= EVENT_TACKLE;
      }
      if (ctrl.shoot !== null && ctrl.shoot !== undefined && controlled.hasBall) {
        const goal = goalTarget(0);
        let tx = goal.x;
        // Human aim is good but not perfect: a little error, so some shots
        // fly just wide of the post instead of always finding the corner.
        let ty = MOUTH_CENTRE + (random() < 0.5 ? -1 : 1) * range(random, 10, MOUTH_HALF - 8) + range(random, -12, 12);
        if (ctrl.shootTarget) {
          // A mouse click shoots toward the click: keep the aim honest by
          // bending it toward the goal mouth when the click is near it.
          const toGoal = dist(ctrl.shootTarget.x, ctrl.shootTarget.y, goal.x, MOUTH_CENTRE);
          if (toGoal < 260) {
            tx = goal.x;
            ty = clamp(ctrl.shootTarget.y, GOAL.top + 10, GOAL.bottom - 10);
          } else {
            tx = ctrl.shootTarget.x;
            ty = ctrl.shootTarget.y;
          }
        }
        const power = clamp(ctrl.shoot, 0.15, 1) * (controlled.buffs.POWER > 0 ? 1.45 : 1);
        events |= shootBall(controlled, tx, ty, Math.min(power, 1));
      }
    }

    // Stamina: sprinting drains, resting refills; the controlled player only.
    for (const p of players) {
      if (p.buffs.TURBO > 0) p.buffs.TURBO -= dt;
      if (p.buffs.POWER > 0) p.buffs.POWER -= dt;
      if (p.buffs.WALL > 0) p.buffs.WALL -= dt;
      if (p.stealTimer > 0) p.stealTimer -= dt;
      if (p.tackleCd > 0) p.tackleCd -= dt;
      if (p.tackleTimer > 0) p.tackleTimer -= dt;
    }
    let sprinting = false;
    if (ctrl && ctrl.sprint && controlled && controlled.canSprint) {
      sprinting = controlled.buffs.TURBO > 0 || controlled.stamina > 0;
      if (sprinting && controlled.buffs.TURBO <= 0) {
        controlled.stamina -= PLAYER.staminaDrain * dt;
        if (controlled.stamina <= 0) {
          controlled.stamina = 0;
          controlled.canSprint = false;
          sprinting = false;
        }
      }
    }
    if (controlled) {
      if (!sprinting) {
        controlled.stamina = Math.min(PLAYER.staminaMax, controlled.stamina + PLAYER.staminaRegen * dt);
        if (controlled.stamina > PLAYER.staminaFloor) controlled.canSprint = true;
      }
    }

    // Move everyone: the human's player from input, the rest from AI.
    for (const p of players) {
      if (p === controlled) {
        const dir = ctrl ? ctrl.dir : { x: 0, y: 0 };
        const tx = p.x + dir.x * 100;
        const ty = p.y + dir.y * 100;
        movePlayer(p, tx, ty, dt, sprinting);
      } else {
        p.thinkTimer -= dt;
        if (p.thinkTimer <= 0) {
          const t = aiTarget(p);
          p.targetX = t.x;
          p.targetY = t.y;
          p.thinkTimer = p.team === 1 ? awayReact : 0.28;
        }
        // Dribbling AI steers at the goal; everyone else walks to their target.
        if (p.hasBall) {
          const goal = goalTarget(p.team);
          const nearestOpp = nearestOpponent(p);
          let gx = goal.x;
          let gy = goal.y;
          if (nearestOpp && nearestOpp.d < 80) {
            // Sidestep the presser instead of running straight into them.
            const away = Math.atan2(p.y - nearestOpp.player.y, p.x - nearestOpp.player.x);
            gx = p.x + Math.cos(away) * 120 + (goal.x - p.x) * 0.4;
            gy = p.y + Math.sin(away) * 120;
          }
          movePlayer(p, gx, gy, dt, false);
        } else {
          // A shot at this keeper's goal is tracked every step, not on the
          // think tick: a 0.35 s shot flight is over before the next tick.
          if (p.role === 'GK' && ball.shotTeam !== -1 && ball.shotTeam !== p.team) {
            const goalX = p.team === 0 ? PITCH.x0 + 14 : PITCH.x1 - 14;
            const toward = p.team === 0 ? ball.vx < 0 : ball.vx > 0;
            if (toward && ball.vx !== 0) {
              const t = (goalX - ball.x) / ball.vx;
              if (t > 0 && t < 1.2) {
                p.targetX = goalX;
                p.targetY = clamp(ball.y + ball.vy * t, GOAL.top - 6, GOAL.bottom + 6);
              }
            }
          }
          // Rush: the keeper dives at an incoming shot, hunters close down the
          // carrier from distance; everyone else walks to their target.
          let rush = false;
          if (p.role === 'GK' && ball.shotTeam !== -1 && ball.shotTeam !== p.team) {
            rush = (p.team === 0 && ball.vx < 0) || (p.team === 1 && ball.vx > 0);
          } else if (ball.owner && ball.owner.team !== p.team) {
            const d = dist(p.x, p.y, ball.owner.x, ball.owner.y);
            rush = d > 140 && d < 420;
          }
          movePlayer(p, p.targetX, p.targetY, dt, rush);
        }
        events |= aiDecide(p, dt);
      }
    }

    // The goalkeeper distributes after a catch instead of holding the ball:
    // a long clearance upfield to the furthest-forward teammate, so a save
    // moves play away from goal instead of feeding the next shot.
    for (const p of players) {
      if (p.role === 'GK' && p.hasBall) {
        p.decideTimer -= dt;
        if (p.decideTimer <= -0.8) {
          let target = null;
          for (const mate of players) {
            if (mate.team !== p.team || mate === p || mate.role === 'GK') continue;
            const forward = (mate.x - p.x) * (p.team === 0 ? 1 : -1);
            if (!target || forward > (target.x - p.x) * (p.team === 0 ? 1 : -1)) target = mate;
          }
          if (target) {
            const dx = target.x - ball.x;
            const dy = target.y - ball.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            if (ball.owner) ball.owner.hasBall = false;
            ball.owner = null;
            ball.vx = (dx / len) * 700;
            ball.vy = (dy / len) * 700;
            ball.vz = 220;
            ball.shotTeam = -1;
            ball.lastTouch = p.team;
            events |= EVENT_PASS;
          } else {
            events |= passBall(p);
          }
          p.decideTimer = 0;
        }
      }
    }

    separatePlayers();
    events |= updateBall(dt);

    // Loose-ball pickup, blocks, saves and steals.
    if (!ball.owner && state.phase === 'play') {
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      for (const p of players) {
        const reach = p.role === 'GK' ? PLAYER.radius + BALL.radius + 12 : PLAYER.radius + BALL.radius + 4;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d > reach) continue;
        if (p.role === 'GK' && ball.shotTeam !== -1 && ball.shotTeam !== p.team) {
          if (speed < BALL.catchSpeed) {
            state.shotsOnTarget[ball.shotTeam] += 1;
            giveBallTo(p);
            p.decideTimer = 0;
            events |= EVENT_SAVE;
          } else {
            // Parried: the ball is pushed wide, toward the nearest wing, so the
            // rebound does not fall straight back to the shooter — and the shot
            // still counts as on target.
            state.shotsOnTarget[ball.shotTeam] += 1;
            const wing = ball.y < CENTRE.y ? -1 : 1;
            looseBall(-ball.vx * 0.2, wing * 380);
            events |= EVENT_SAVE;
          }
          break;
        }
        if (speed < (p.team === ball.lastTouch ? 750 : 520)) {
          // A teammate traps a pass played to them; an opponent can only
          // collect a slow ball, anything faster is blocked and deflects.
          giveBallTo(p);
          break;
        }
        // A fast ball is blocked, not caught: it deflects away, half speed.
        const ang = Math.atan2(ball.vy, ball.vx) + range(random, 0.6, 1.4) * (random() < 0.5 ? 1 : -1);
        ball.vx = Math.cos(ang) * speed * 0.45;
        ball.vy = Math.sin(ang) * speed * 0.45;
        ball.shotTeam = -1;
        break;
      }
    }
    // Pressing steals: a defender glued to the carrier can win it.
    if (ball.owner && ball.owner.buffs.WALL <= 0) {
      const carrier = ball.owner;
      for (const p of players) {
        if (p.team === carrier.team || p.stealTimer > 0) continue;
        if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.stealRadius) {
          p.stealTimer = PLAYER.stealTick;
          if (p.tackleTimer > 0 || random() < PLAYER.stealChance) {
            if (p.tackleTimer > 0 || random() < 0.85) {
              giveBallTo(p);
              events |= EVENT_TACKLE;
            } else {
              const ang = Math.atan2(carrier.y - p.y, carrier.x - p.x) + range(random, -0.6, 0.6);
              looseBall(Math.cos(ang) * 220, Math.sin(ang) * 220);
            }
          }
          break;
        }
      }
    }

    // Full time.
    if (state.clock <= 0 && state.phase === 'play') {
      if (!state.overtime && state.score[0] === state.score[1]) {
        state.overtime = true;
        state.clock = OVERTIME_SECONDS;
        resetPositions(1);
        state.phase = 'kickoff';
        state.phaseTimer = KICKOFF_SECONDS;
        events |= EVENT_OVERTIME;
      } else {
        events |= endMatch(state.overtime ? 'golden goal' : 'score');
      }
    }
    return events;
  }

  return { state, step, resetPositions };
}
