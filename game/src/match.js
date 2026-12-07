// The match: phases, clock, score, and the rules that turn a drawn plan
// into eight seconds of football. Plan, then execute, then plan again —
// the match clock only runs while a move is live, so every second of play
// is a second you shaped on the chalkboard first.
import {
  GOAL_BAR_HEIGHT, GOAL_CELEBRATE_SECONDS, KICKOFF_SECONDS, MATCH_SECONDS, MAX_PLAYS,
  PASS, PITCH, PLAY_BURST_SECONDS, SHOT, SPEEDS, TEAMS,
} from './config.js';
import { Ball } from './ball.js';
import { Crowd } from './crowd.js';
import { ChalkPlan, mostOpenTeammate, nearestTeammate } from './tactics.js';
import { clamp, distance } from './random.js';
import {
  applyStamina, chaseLooseBall, defend, followPlannedRuns, makeTeams, moveToward,
  playerSpeed, resetFormation,
} from './players.js';

export const PHASES = {
  TITLE: 'title', PLAN: 'plan', PLAY: 'play',
  GOAL: 'goal', KICKOFF: 'kickoff', FULLTIME: 'fulltime',
};

export class Match {
  constructor(rng, sounds) {
    this.rng = rng;
    this.sounds = sounds || null;
    this.players = makeTeams();
    this.ball = new Ball();
    this.plan = new ChalkPlan();
    this.crowd = new Crowd(rng);
    this.events = [];
    this.reset();
  }

  reset() {
    this.phase = PHASES.TITLE;
    this.clock = MATCH_SECONDS;
    this.score = [0, 0];
    this.playTimer = 0;
    this.phaseTimer = 0;
    this.goalScorer = -1;
    this.goalText = '';
    this.stroke = null; // the arrow being drawn right now
    this.selectedId = -1;
    this.gkHold = 0; // a keeper who claims a fast ball holds it, then punts
    this.plan.clear();
    resetFormation(this.players, 0);
    this.ball.reset(PITCH.cx, PITCH.cy);
    const taker = this.players.find((p) => p.team === 0 && p.role === 'FW' && p.slot === 5);
    this.giveBall(taker);
    this.crowd.reset();
  }

  get homeCarrier() {
    return this.players.find((p) => p.team === 0 && p.hasBall) || null;
  }

  get controlled() {
    const carrier = this.homeCarrier;
    if (carrier) return carrier;
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 0) continue;
      const d = distance(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  giveBall(player) {
    for (const p of this.players) p.hasBall = false;
    if (!player) { this.ball.owner = null; return; }
    player.hasBall = true;
    this.ball.carry(player);
  }

  startMatch() {
    this.reset();
    this.phase = PHASES.KICKOFF;
    this.phaseTimer = KICKOFF_SECONDS;
    this.events.push('whistle');
  }

  // ---- chalkboard drawing (PLAN phase, mouse) ----

  playerAt(x, y) {
    let best = null;
    let bestD = 30;
    for (const p of this.players) {
      if (p.team !== 0) continue;
      const d = distance(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  beginDraw(x, y) {
    if (this.phase !== PHASES.PLAN) return null;
    const player = this.playerAt(x, y);
    if (!player) { this.selectedId = -1; return null; }
    this.selectedId = player.id;
    this.stroke = { player, points: [{ x: player.x, y: player.y }] };
    return player;
  }

  extendDraw(x, y) {
    if (!this.stroke) return;
    const pts = this.stroke.points;
    const last = pts[pts.length - 1];
    if (distance(last.x, last.y, x, y) > 14) {
      pts.push({ x: clamp(x, PITCH.x, PITCH.x1), y: clamp(y, PITCH.y, PITCH.y1) });
      if (pts.length > 14) pts.shift();
    }
  }

  finishDraw() {
    if (!this.stroke) return null;
    const { player, points } = this.stroke;
    this.stroke = null;
    if (points.length < 2) return null;
    const ok = player.hasBall
      ? this.plan.addPass(player.id, points)
      : this.plan.addRun(player.id, points);
    if (ok) this.events.push('chalk');
    return ok ? (player.hasBall ? 'pass' : 'run') : null;
  }

  clearPlan() {
    this.plan.clear();
    this.events.push('chalk');
  }

  // ---- executing the plan ----

  executePlan() {
    if (this.phase !== PHASES.PLAN) return false;
    for (const play of this.plan.plays) {
      if (play.kind !== 'run') continue;
      const p = this.players.find((q) => q.id === play.playerId);
      if (p) { p.route = play.points.slice(1); p.routeIndex = 0; }
    }
    const pass = this.plan.passPlay();
    if (pass) {
      const carrier = this.homeCarrier;
      const target = pass.points[pass.points.length - 1];
      if (carrier) {
        const receiver = nearestTeammate(this.players, 0, target.x, target.y, carrier.id);
        const aim = receiver
          ? { x: receiver.x + (target.x - receiver.x) * PASS.lead, y: receiver.y + (target.y - receiver.y) * PASS.lead }
          : target;
        carrier.hasBall = false;
        this.ball.passTo(aim.x, aim.y, PASS.speed, carrier);
        this.events.push('pass');
      }
    }
    this.plan.clear();
    this.selectedId = -1;
    this.stroke = null;
    this.phase = PHASES.PLAY;
    this.playTimer = PLAY_BURST_SECONDS;
    this.events.push('execute');
    return true;
  }

  // ---- the live eight seconds ----

  step(dt, input) {
    const nearGoal = this.ball.loose
      && (Math.abs(this.ball.x - PITCH.x) < 220 || Math.abs(this.ball.x - PITCH.x1) < 220);
    this.crowd.update(dt, nearGoal);
    if (this.phase === PHASES.PLAY) this.stepPlay(dt, input);
    else if (this.phase === PHASES.GOAL || this.phase === PHASES.KICKOFF) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.phase === PHASES.GOAL) this.afterGoal();
        else { this.phase = PHASES.PLAN; this.events.push('whistle'); }
      }
    }
  }

  stepPlay(dt, input) {
    this.clock -= dt;
    this.playTimer -= dt;
    const carrier = this.homeCarrier;
    const ctrl = this.controlled;

    // The player steers the carrier; the plan steers everyone else. When
    // the other team has the ball, the same stick steers the nearest
    // defender, so the chase never goes dead.
    if (carrier && input) {
      const sprint = input.sprint && !carrier.tired;
      applyStamina(carrier, sprint, dt);
      const mx = input.move.x;
      const my = input.move.y;
      if (mx !== 0 || my !== 0) {
        const len = Math.sqrt(mx * mx + my * my) || 1;
        carrier.x += (mx / len) * playerSpeed(carrier, sprint) * dt;
        carrier.y += (my / len) * playerSpeed(carrier, sprint) * dt;
        carrier.faceX = mx / len;
        carrier.faceY = my / len;
        carrier.x = clamp(carrier.x, PITCH.x - 26, PITCH.x1 + 26);
        carrier.y = clamp(carrier.y, PITCH.y - 26, PITCH.y1 + 26);
      } else {
        applyStamina(carrier, false, dt);
      }
      if (input.shoot) this.shoot(carrier);
      if (input.pass) this.passNow(carrier);
      // Only re-glue the ball when the carrier still has it: a shot or a
      // pass has just let it go, and carry() would silently undo that.
      if (carrier.hasBall) this.ball.carry(carrier);
    } else if (ctrl && input) {
      const sprint = input.sprint && !ctrl.tired;
      applyStamina(ctrl, sprint, dt);
      const mx = input.move.x;
      const my = input.move.y;
      if (mx !== 0 || my !== 0) moveToward(ctrl, ctrl.x + mx * 100, ctrl.y + my * 100, playerSpeed(ctrl, sprint), dt);
      else applyStamina(ctrl, false, dt);
    }
    if (input && input.tackle && ctrl && !ctrl.hasBall) this.tryTackle(ctrl);

    // A keeper holding a claimed shot is untouchable for a beat, then
    // punts it long upfield to restart the attack properly.
    const holdingKeeper = this.ball.owner && this.ball.owner.role === 'GK' ? this.ball.owner : null;
    if (holdingKeeper && this.gkHold > 0) {
      this.gkHold -= dt;
      this.ball.carry(holdingKeeper);
      if (this.gkHold <= 0) {
        const receiver = mostOpenTeammate(this.players, holdingKeeper.team, holdingKeeper, this.players.filter((p) => p.team !== holdingKeeper.team));
        if (receiver) {
          holdingKeeper.hasBall = false;
          this.ball.passTo(receiver.x, receiver.y, 560, holdingKeeper);
          this.events.push('pass');
        }
      }
    }

    // Who moves off the ball depends on who has it: the attacking team runs
    // its plan (or its carrier brain), the defending team presses, and a
    // loose ball sends one chaser from each side after it. The keeper reads
    // shots off the same seeded chance as the rest of the match.
    const rng = this.rng;
    const ownerTeam = this.ball.owner ? this.ball.owner.team : -1;
    if (ownerTeam === 0) {
      followPlannedRuns(this.players, 0, dt);
      defend(this.players, 1, this.ball, dt, -1, rng);
    } else if (ownerTeam === 1) {
      this.attackAI(dt);
      defend(this.players, 0, this.ball, dt, ctrl ? ctrl.id : -1, rng);
    } else {
      chaseLooseBall(this.players, 0, this.ball, dt, ctrl ? ctrl.id : -1);
      chaseLooseBall(this.players, 1, this.ball, dt, -1);
      defend(this.players, 0, this.ball, dt, ctrl ? ctrl.id : -1, rng);
      defend(this.players, 1, this.ball, dt, -1, rng);
    }
    this.stealChecks(dt);
    this.ball.update(dt);
    this.boards();
    // Collection runs AFTER the ball has moved: collecting before update
    // let a teammate standing at the shooter's feet trap the shot on the
    // spot, so the two forwards ping-ponged "shots" at each other forever.
    this.collectLooseBall(dt);
    const goal = this.checkGoal();
    if (goal !== -1) { this.onGoal(goal); return; }
    if (this.ball.loose && (this.ball.x <= PITCH.x - 4 || this.ball.x >= PITCH.x1 + 4)) {
      // Crossed a goal line outside the mouth, or high over the bar: goal
      // kick. A ball in the mouth and under the bar is a goal (checked above).
      const overBar = this.ball.z > 40;
      const outsideMouth = Math.abs(this.ball.y - PITCH.cy) >= PITCH.goalHalf;
      if (outsideMouth || overBar) this.goalKick(this.ball.x <= PITCH.x - 4 ? 0 : 1);
    }

    if (this.clock <= 0) {
      this.clock = 0;
      this.phase = PHASES.FULLTIME;
      this.events.push('fulltime');
      this.events.push('whistle');
      return;
    }
    if (this.playTimer <= 0) {
      this.phase = PHASES.PLAN;
      this.events.push('whistle');
    }
  }

  shoot(carrier) {
    const goalX = TEAMS[carrier.team].attack === 1 ? PITCH.x1 : PITCH.x;
    // Place it, don't blast it central: pick a corner, so the keeper has a
    // real dive to make and a wrong guess concedes. The further out the
    // shot, the wider the error: long shots miss the mouth, close ones test
    // the keeper.
    const side = this.rng.chance(0.5) ? -1 : 1;
    const d = distance(carrier.x, carrier.y, goalX, PITCH.cy);
    const spread = 8 + d * 0.12;
    const aimY = PITCH.cy + side * this.rng.range(28, PITCH.goalHalf - 10) + this.rng.range(-spread, spread);
    const power = clamp(SHOT.minPower + d * 0.55, SHOT.minPower, SHOT.maxPower);
    // The rise is sized to the distance: the ball lifts off the turf and
    // is back down under the bar by the time it reaches the line. A shot
    // that is still 90px up at the line has flown over it, not scored.
    const lift = SHOT.lift + d * 0.55;
    carrier.hasBall = false;
    this.ball.shootAt(goalX, aimY, power, lift, carrier);
    this.events.push('shoot');
  }

  // The Slate carrier's brain: dribble at the Chalk goal, shoot only at a
  // good look, lay it off when pressed. Shooting into a crowd from 280px
  // wastes the attack; a patient carrier scores more than a hasty one.
  attackAI(dt) {
    const carrier = this.players.find((p) => p.team === 1 && p.hasBall);
    if (!carrier) return;
    const goalX = PITCH.x;
    const dGoal = distance(carrier.x, carrier.y, goalX, PITCH.cy);
    let nearest = Infinity;
    for (const p of this.players) {
      if (p.team === 0) nearest = Math.min(nearest, distance(p.x, p.y, carrier.x, carrier.y));
    }
    if (dGoal < 200 && nearest > 60) { this.shoot(carrier); return; }
    if (nearest < 40) {
      const receiver = mostOpenTeammate(this.players, 1, carrier, this.players.filter((p) => p.team === 0));
      if (receiver) {
        carrier.hasBall = false;
        this.ball.passTo(receiver.x, receiver.y, PASS.speed, carrier);
        this.events.push('pass');
        return;
      }
    }
    const dir = { x: goalX - carrier.x, y: PITCH.cy - carrier.y };
    const len = Math.sqrt(dir.x * dir.x + dir.y * dir.y) || 1;
    const sprint = dGoal > 420;
    applyStamina(carrier, sprint, dt);
    carrier.x += (dir.x / len) * playerSpeed(carrier, sprint) * dt;
    carrier.y += (dir.y / len) * playerSpeed(carrier, sprint) * dt;
    carrier.faceX = dir.x / len;
    carrier.faceY = dir.y / len;
    this.ball.carry(carrier);
  }

  passNow(carrier) {
    const receiver = mostOpenTeammate(this.players, 0, carrier, this.players.filter((p) => p.team === 1));
    if (!receiver) return;
    const aim = {
      x: receiver.x + (receiver.x - carrier.x) * 0.12,
      y: receiver.y + (receiver.y - carrier.y) * 0.12,
    };
    carrier.hasBall = false;
    this.ball.passTo(aim.x, aim.y, PASS.speed, carrier);
    this.events.push('pass');
  }

  tryTackle(player) {
    if (player.tackleCd > 0) return;
    player.tackleCd = 1.1;
    const carrier = this.players.find((p) => p.team === 1 && p.hasBall);
    if (!carrier || carrier.role === 'GK') return;
    if (distance(player.x, player.y, carrier.x, carrier.y) < 34) {
      if (this.rng.chance(0.35)) {
        carrier.hasBall = false;
        this.ball.knock(player.x - carrier.x, player.y - carrier.y, 260, player);
        this.giveBall(player);
        this.events.push('steal');
      } else {
        this.ball.knock(carrier.x - player.x, carrier.y - player.y, 200, carrier);
        carrier.hasBall = false;
        this.events.push('steal');
      }
    }
  }

  stealChecks(dt) {
    const carrier = this.players.find((p) => p.hasBall);
    if (!carrier || carrier.role === 'GK') return;
    for (const p of this.players) {
      if (p.team === carrier.team || p.role === 'GK') continue;
      if (distance(p.x, p.y, carrier.x, carrier.y) < 22) {
        p.stealTick += dt;
        if (p.stealTick > 1.1) {
          p.stealTick = 0;
          if (this.rng.chance(0.25)) {
            carrier.hasBall = false;
            this.ball.knock(p.x - carrier.x, p.y - carrier.y, 240, p);
            this.giveBall(p);
            this.events.push('steal');
          }
        }
      } else {
        p.stealTick = 0;
      }
    }
  }

  collectLooseBall(dt) {
    if (!this.ball.loose || this.ball.speed > 620) return;
    // A fast ball needs a fingertip: the trap radius shrinks with speed,
    // so a shot flying past a keeper a foot away is a goal, not a save.
    const reach = this.ball.speed > 350 ? 18 : 32;
    const incoming = this.ball.speed;
    let best = null;
    let bestD = reach;
    for (const p of this.players) {
      // The player who just kicked it cannot trap it again on the spot.
      if (p === this.ball.lastTouch) continue;
      const d = distance(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      this.giveBall(best);
      if (best.team === 1) this.events.push('steal');
      // A keeper who claims a shot holds it for a beat, then distributes:
      // the save ends the attack instead of feeding the next one instantly.
      if (best.role === 'GK' && incoming > 350) this.gkHold = 1.2;
    }
  }

  // Street boards: the ball stays in play off the touchlines, so a move
  // never dies on a throw-in. The goal lines have no boards: a ball that
  // crosses one is a goal in the mouth, or a goal kick outside it.
  boards() {
    if (!this.ball.loose) return;
    if (this.ball.y < PITCH.y + BALL_R) { this.ball.y = PITCH.y + BALL_R; this.ball.vy = Math.abs(this.ball.vy) * 0.6; }
    if (this.ball.y > PITCH.y1 - BALL_R) { this.ball.y = PITCH.y1 - BALL_R; this.ball.vy = -Math.abs(this.ball.vy) * 0.6; }
  }

  checkGoal() {
    if (!this.ball.loose || this.ball.z >= GOAL_BAR_HEIGHT) return -1;
    if (this.ball.x <= PITCH.x - 4 && Math.abs(this.ball.y - PITCH.cy) < PITCH.goalHalf) return 1;
    if (this.ball.x >= PITCH.x1 + 4 && Math.abs(this.ball.y - PITCH.cy) < PITCH.goalHalf) return 0;
    return -1;
  }

  goalKick(team) {
    const gk = this.players.find((p) => p.team === team && p.role === 'GK');
    if (!gk) return;
    this.ball.reset(gk.x, gk.y);
    this.giveBall(gk);
    this.gkHold = 1.2;
    this.events.push('whistle');
  }

  onGoal(team) {
    this.score[team] += 1;
    this.goalScorer = team;
    this.goalText = team === 0 ? 'CHALK SCORES!' : 'SLATE SCORES!';
    this.phase = PHASES.GOAL;
    this.phaseTimer = GOAL_CELEBRATE_SECONDS;
    this.crowd.goalBurst();
    this.events.push('goal');
    this.events.push('cheer');
  }

  afterGoal() {
    if (this.clock <= 0) {
      this.clock = 0;
      this.phase = PHASES.FULLTIME;
      this.events.push('fulltime');
      this.events.push('whistle');
      return;
    }
    const conceding = this.goalScorer === 0 ? 1 : 0;
    resetFormation(this.players, conceding);
    this.ball.reset(PITCH.cx, PITCH.cy);
    const taker = this.players.find((p) => p.team === conceding && p.role === 'FW' && p.slot === 5);
    this.giveBall(taker);
    this.goalScorer = -1;
    this.phase = PHASES.KICKOFF;
    this.phaseTimer = KICKOFF_SECONDS;
  }
}

const BALL_R = 9;
