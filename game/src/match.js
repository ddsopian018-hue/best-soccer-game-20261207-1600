// World Cup 32 — the match. Ninety seconds of arcade football: kickoff,
// live play, goal celebrations, full time, and — when a knockout tie is
// level — thirty seconds of golden goal and then a penalty shootout.
// The human steers one shirt at a time; the other nine run on the AI in
// players.js. All twelve skills live here: each one is a real mechanic
// with a cooldown, an effect and a commentary line.
import {
  BALL_RADIUS, EXTRA_TIME_SECONDS, GOAL_CELEBRATE_SECONDS, GOAL_HALF,
  MATCH_SECONDS, PASS_SPEED, PITCH, SHOT_SPEED, SHOOT_RANGE, TACKLE_RANGE,
} from './config.js';
import { Ball } from './ball.js';
import { Crowd } from './crowd.js';
import { commentLine } from './commentary.js';
import { SKILL_COOLDOWN } from './skills.js';
import { clamp, distance, pick, range } from './random.js';
import {
  applyStamina, chaseLooseBall, defend, makeSquads, moveToward,
  playerSpeed, resetFormation, supportRuns,
} from './players.js';

export const PHASES = {
  KICKOFF: 'kickoff', PLAY: 'play', GOAL: 'goal',
  FULLTIME: 'fulltime', PENALTIES: 'penalties',
};

const KICKOFF_PAUSE = 1.0;
const BAR_HEIGHT = 26; // a ball higher than this over the line flies over the bar

export class Match {
  constructor(rng, sounds, home, away, stadium, weather, opts) {
    this.rng = rng;
    this.sounds = sounds || null;
    this.home = home; // team records (code, name, shirt, att, def, stars)
    this.away = away;
    this.stadium = stadium;
    this.weather = weather;
    this.opts = opts || {};
    this.names = opts.names || { home: [], away: [] };
    this.knockout = !!opts.knockout;
    // Knockout rounds lift the opponent: later rounds defend better.
    this.difficulty = (opts.difficulty || 1) * (this.away.att / 88);
    this.players = makeSquads();
    this.ball = new Ball();
    this.crowd = new Crowd(rng, stadium.crowd);
    this.events = [];
    this.scorers = []; // { name, team } in goal order, own goals excluded
    this.lastGoal = null; // { name, team, ownGoal } for the banner
    this.ticker = '';
    this.tickerTimer = 0;
    this.reset();
  }

  reset() {
    this.phase = PHASES.KICKOFF;
    this.clock = MATCH_SECONDS;
    this.score = [0, 0];
    this.phaseTimer = KICKOFF_PAUSE;
    this.extraTime = false;
    this.shootoutWinner = null;
    this.charge = 0;
    this.charging = false;
    this.gkRush = 0;
    this.gkHold = 0;
    this.heldBall = null;
    this.pk = null;
    this.scorers = [];
    this.events.push('whistle');
    resetFormation(this.players, 0);
    this.ball.reset(PITCH.cx, PITCH.cy);
    const taker = this.players.find((p) => p.team === 0 && p.role === 'FW');
    this.giveBall(taker);
    this.crowd.reset();
    this.setTicker(commentLine(this.rng, 'kickoff', {
      stadium: this.stadium.name, home: this.home.name, away: this.away.name,
    }));
    this.setTicker(commentLine(this.rng, 'weather', { stadium: this.stadium.name, weather: this.stadium.weather }));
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

  setTicker(line) {
    this.ticker = line;
    this.tickerTimer = 4;
  }

  playerName(p) {
    const list = p.team === 0 ? this.names.home : this.names.away;
    return list[p.slot] || `${p.team === 0 ? this.home.code : this.away.code} ${p.slot + 1}`;
  }

  goalXFor(team) {
    return team === 0 ? PITCH.x1 : PITCH.x0;
  }

  // ---- the twelve skills ----

  trySkill(ctrl, player) {
    if (!ctrl.skill || !player || player.skillCd > 0) return;
    const code = ctrl.skill;
    const ball = this.ball;
    const use = (label) => {
      player.skillCd = SKILL_COOLDOWN;
      this.setTicker(commentLine(this.rng, 'skill', { skill: label, player: this.playerName(player) }));
      this.events.push('kick');
    };
    if (code === 'KeyC' && player.hasBall) { // chip shot over the keeper
      const gx = this.goalXFor(0);
      const gy = PITCH.cy + (player.y < PITCH.cy ? GOAL_HALF * 0.7 : -GOAL_HALF * 0.7);
      ball.shootAt(gx, gy, 560, 430, 0, player, true);
      this.giveBall(null);
      use('CHIP SHOT');
    } else if (code === 'KeyR' && player.hasBall) { // rainbow flick over a marker
      const foe = this.nearestFoe(player, 48);
      if (foe) {
        ball.shootAt(player.x + player.faceX * 30, player.y + player.faceY * 30, 160, 330, 0, player);
        this.giveBall(null);
        player.speedMul = 1.3;
        setTimeout(() => { player.speedMul = 1; }, 700);
        use('RAINBOW FLICK');
      }
    } else if (code === 'KeyN' && player.hasBall) { // nutmeg through the legs
      const foe = this.nearestFoe(player, 36);
      if (foe) {
        ball.passTo(player.x + player.faceX * 70, player.y + player.faceY * 70, 420, player);
        this.giveBall(null);
        player.speedMul = 1.3;
        setTimeout(() => { player.speedMul = 1; }, 700);
        use('NUTMEG');
      }
    } else if (code === 'KeyT' && !player.hasBall) { // slide tackle
      player.skillCd = SKILL_COOLDOWN;
      this.slideTackle(player);
    } else if (code === 'KeyB' && ball.loose && ball.z > 6 && distance(player.x, player.y, ball.x, ball.y) < 44) {
      const gx = this.goalXFor(0);
      ball.shootAt(gx, PITCH.cy + range(this.rng, -50, 50), 820, 160, 0, player, true);
      use('BICYCLE KICK');
    } else if (code === 'KeyV' && ball.loose && distance(player.x, player.y, ball.x, ball.y) < 36) {
      const gx = this.goalXFor(0);
      ball.shootAt(gx, PITCH.cy + range(this.rng, -40, 40), 700, 120, 0, player, true);
      use('FIRST-TIME VOLLEY');
    } else if (code === 'KeyX' && player.hasBall) { // through ball to the striker
      const fw = this.players.find((p) => p.team === 0 && p.role === 'FW' && p !== player);
      if (fw) {
        const gx = this.goalXFor(0);
        ball.passTo(fw.x + (gx - fw.x) * 0.35, fw.y, PASS_SPEED + 60, player);
        this.giveBall(null);
        this.events.push('pass');
        use('THROUGH BALL');
      }
    } else if (code === 'KeyL' && player.hasBall) { // long ball to the striker
      const fw = this.players.find((p) => p.team === 0 && p.role === 'FW' && p !== player);
      if (fw) {
        ball.shootAt(fw.x, fw.y, 520, 380, 0, player);
        this.giveBall(null);
        this.events.push('pass');
        use('LONG BALL');
      }
    } else if (code === 'KeyG') { // keeper rush
      this.gkRush = 1.6;
      use('KEEPER RUSH');
    }
  }

  nearestFoe(player, maxD) {
    let best = null;
    let bestD = maxD;
    for (const p of this.players) {
      if (p.team === player.team) continue;
      const d = distance(p.x, p.y, player.x, player.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  slideTackle(player) {
    player.tackleCd = 1.0;
    const carrier = this.ball.owner;
    if (carrier && carrier.team !== 0 && distance(player.x, player.y, carrier.x, carrier.y) < TACKLE_RANGE + 14) {
      if (this.rng() < 0.72) {
        this.giveBall(player);
        this.events.push('kick');
        this.setTicker(commentLine(this.rng, 'skill', { skill: 'SLIDE TACKLE', player: this.playerName(player) }));
      } else {
        // Beaten and booked in spirit: the carrier skips past, we stumble.
        player.speedMul = 0.5;
        setTimeout(() => { player.speedMul = 1; }, 600);
      }
    } else {
      player.speedMul = 0.6;
      setTimeout(() => { player.speedMul = 1; }, 500);
    }
  }

  mostOpenTeammate(team, exclude) {
    let best = null;
    let bestScore = -Infinity;
    for (const p of this.players) {
      if (p.team !== team || p === exclude || p.role === 'GK') continue;
      let nearestFoe = Infinity;
      for (const q of this.players) {
        if (q.team === team) continue;
        nearestFoe = Math.min(nearestFoe, distance(p.x, p.y, q.x, q.y));
      }
      const forward = team === 0 ? p.x : PITCH.x1 - p.x;
      const score = nearestFoe + forward * 0.35;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  // ---- shooting ----

  shoot(player, power, curve) {
    const gx = this.goalXFor(0);
    const aimY = clamp(PITCH.cy + (player.y - PITCH.cy) * 0.4 + range(this.rng, -46, 46), PITCH.cy - GOAL_HALF + 6, PITCH.cy + GOAL_HALF - 6);
    const lift = 120 + (power / SHOT_SPEED) * 160;
    this.ball.shootAt(gx, aimY, power, lift, curve, player, true);
    this.giveBall(null);
    this.events.push('kick');
  }

  aiShoot(player) {
    const gx = this.goalXFor(1);
    // Pick a corner: a shot at the keeper's chest is a save, a shot at
    // the post is a goal. The error grows as the attack rating falls.
    const err = (95 - this.away.att) * 1.1 * this.difficulty;
    const side = this.rng() < 0.5 ? -1 : 1;
    const aimY = clamp(PITCH.cy + side * range(this.rng, 30, GOAL_HALF - 12) + range(this.rng, -err, err),
      PITCH.cy - GOAL_HALF + 6, PITCH.cy + GOAL_HALF - 6);
    const d = distance(player.x, player.y, gx, PITCH.cy);
    const power = clamp(560 + d * 0.9, 560, SHOT_SPEED + 60);
    this.ball.shootAt(gx, aimY, power, 150, 0, player, true);
    this.giveBall(null);
    this.events.push('kick');
  }

  // ---- goals, saves and restarts ----

  scoreGoal(team, scorer, ownGoal) {
    this.score[team] += 1;
    // An own goal names the unfortunate player on the banner but earns
    // nobody a Golden Boot goal.
    this.lastGoal = { name: this.playerName(scorer), team, ownGoal: !!ownGoal };
    if (!ownGoal) this.scorers.push({ name: this.playerName(scorer), team });
    this.crowd.goalBurst();
    this.events.push('goal');
    this.events.push('cheer');
    this.phase = PHASES.GOAL;
    this.phaseTimer = GOAL_CELEBRATE_SECONDS;
    if (ownGoal) {
      this.setTicker(commentLine(this.rng, 'owngoal', {
        scorer: this.playerName(scorer),
        team: team === 0 ? this.home.name : this.away.name,
        stadium: this.stadium.name,
      }));
    } else {
      this.setTicker(commentLine(this.rng, 'goal', {
        scorer: this.playerName(scorer),
        team: team === 0 ? this.home.name : this.away.name,
        stadium: this.stadium.name,
      }));
    }
  }

  keeperSave(team) {
    this.events.push('save');
    this.setTicker(commentLine(this.rng, 'save', {}));
    const gk = this.players.find((p) => p.team === team && p.role === 'GK');
    if (gk) {
      // Parry toward midfield, never toward the keeper's own line: a save
      // that pushes the ball goalward scores an own goal.
      this.ball.knock(PITCH.cx - this.ball.x, PITCH.cy - this.ball.y, 420, gk);
      this.ball.vz = 260;
    }
  }

  kickoff(team) {
    resetFormation(this.players, team);
    this.ball.reset(PITCH.cx, PITCH.cy);
    const taker = this.players.find((p) => p.team === team && p.role === 'FW');
    this.giveBall(taker);
    this.phase = PHASES.KICKOFF;
    this.phaseTimer = KICKOFF_PAUSE;
  }

  startExtraTime() {
    this.extraTime = true;
    this.clock = EXTRA_TIME_SECONDS;
    this.setTicker('Golden goal! The next goal wins the tie.');
    this.kickoff(0);
  }

  startPenalties() {
    this.phase = PHASES.PENALTIES;
    this.pk = {
      round: 1, turn: 'player', pick: null, keeper: null, timer: 0,
      homeKicks: [], awayKicks: [], over: false, message: 'Penalty shootout — pick a corner: 1 left, 2 centre, 3 right.',
    };
    this.setTicker(this.pk.message);
  }

  // ---- the frame ----

  step(dt, ctrl) {
    this.tickerTimer = Math.max(0, this.tickerTimer - dt);
    for (const p of this.players) {
      p.skillCd = Math.max(0, p.skillCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
    }
    this.gkRush = Math.max(0, this.gkRush - dt);

    if (this.phase === PHASES.KICKOFF) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.phase = PHASES.PLAY;
      return;
    }
    if (this.phase === PHASES.GOAL) {
      this.ball.update(dt, this.weather);
      this.crowd.update(dt, true);
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.extraTime || this.clock <= 0) this.endMatch();
        else this.kickoff(this.score[0] + this.score[1] > 0 ? 1 - this.lastScorerTeam : 0);
      }
      return;
    }
    if (this.phase === PHASES.FULLTIME) return;
    if (this.phase === PHASES.PENALTIES) {
      this.stepPenalties(dt, ctrl);
      return;
    }

    // PLAY (and golden-goal extra time): the clock runs, the ball moves.
    this.clock -= dt;
    const me = this.controlled;
    const carrier = this.ball.owner;
    const ball = this.ball;

    // The human steers the controlled shirt.
    if (me) {
      const sprint = ctrl.sprint && !me.tired;
      applyStamina(me, sprint, dt);
      const speed = playerSpeed(me, sprint) * (this.weather ? this.weather.speedMul : 1);
      if (ctrl.move.x !== 0 || ctrl.move.y !== 0) {
        moveToward(me, me.x + ctrl.move.x * 10, me.y + ctrl.move.y * 10, speed, dt);
      }
      if (me.hasBall) {
        // Hold Space to charge a power shot; release to fire.
        if (ctrl.shootHeld) { this.charging = true; this.charge = Math.min(0.8, this.charge + dt); }
        if (ctrl.shootReleased && this.charging) {
          const power = 520 + (this.charge / 0.8) * 430;
          const curve = (ctrl.move.x < 0 ? -260 : 0) + (ctrl.move.x > 0 ? 260 : 0);
          this.shoot(me, power, curve);
          this.charging = false;
          this.charge = 0;
        }
        // Skills first: X is the through ball while it is ready. A plain
        // pass only fires when the carrier still has the ball after the
        // skill — for example when the skill is on cooldown.
        this.trySkill(ctrl, me);
        if (ctrl.pass && me.hasBall) {
          const mate = this.mostOpenTeammate(0, me);
          if (mate) {
            const lead = 0.35;
            ball.passTo(mate.x + (mate.x - me.x) * lead * 0.4, mate.y, PASS_SPEED, me);
            this.giveBall(null);
            this.events.push('pass');
          }
        }
      } else {
        this.charging = false;
        this.charge = 0;
        this.trySkill(ctrl, me);
      }
    }

    // The AI steers its own carrier.
    const aiCarrier = carrier && carrier.team === 1 ? carrier : null;
    if (aiCarrier) {
      const gx = this.goalXFor(1);
      const dGoal = distance(aiCarrier.x, aiCarrier.y, gx, PITCH.cy);
      const nearest = this.nearestFoe(aiCarrier, 999);
      const pressD = nearest ? distance(aiCarrier.x, aiCarrier.y, nearest.x, nearest.y) : 999;
      if (dGoal < SHOOT_RANGE * this.difficulty + 50 && this.rng() < dt * 2.2) {
        this.aiShoot(aiCarrier);
      } else if (pressD < 44 && this.rng() < dt * 2.2) {
        const mate = this.mostOpenTeammate(1, aiCarrier);
        if (mate) {
          ball.passTo(mate.x, mate.y, PASS_SPEED, aiCarrier);
          this.giveBall(null);
          this.events.push('pass');
        }
      } else {
        const dx = gx - aiCarrier.x;
        const dy = PITCH.cy - aiCarrier.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        let mx = dx / len;
        let my = dy / len;
        if (nearest && pressD < 130) {
          const px = -my;
          const py = mx;
          const side = (nearest.x - aiCarrier.x) * px + (nearest.y - aiCarrier.y) * py >= 0 ? 1 : -1;
          mx += px * 0.7 * side;
          my += py * 0.7 * side;
          const ml = Math.sqrt(mx * mx + my * my) || 1;
          mx /= ml; my /= ml;
        }
        const sprint = dGoal > 420;
        applyStamina(aiCarrier, sprint, dt);
        moveToward(aiCarrier, aiCarrier.x + mx * 10, aiCarrier.y + my * 10,
          playerSpeed(aiCarrier, sprint) * this.difficulty * (this.weather ? this.weather.speedMul : 1), dt);
      }
    }

    // Everyone else: support runs, pressing, keeper, loose-ball chases.
    supportRuns(this.players, 0, ball, dt, me ? me.id : -1);
    supportRuns(this.players, 1, ball, dt, aiCarrier ? aiCarrier.id : -1);
    defend(this.players, 0, ball, dt, me ? me.id : -1, this.rng);
    defend(this.players, 1, ball, dt, aiCarrier ? aiCarrier.id : -1, this.rng);
    chaseLooseBall(this.players, 0, ball, dt, me ? me.id : -1);
    chaseLooseBall(this.players, 1, ball, dt, aiCarrier ? aiCarrier.id : -1);

    // Keeper rush: the human's keeper charges out on G.
    if (this.gkRush > 0) {
      const gk = this.players.find((p) => p.team === 0 && p.role === 'GK');
      if (gk) moveToward(gk, ball.x, ball.y, SPRINT_SPEED, dt);
    }

    // A keeper who claims a fast ball holds it, then punts upfield toward
    // midfield — never at a teammate standing by his own goal, or the
    // clearance can overshoot into his own net.
    if (this.gkHold > 0) {
      this.gkHold -= dt;
      if (this.gkHold <= 0 && this.heldBall) {
        const gk = this.heldBall;
        const dir = gk.team === 0 ? 1 : -1;
        ball.shootAt(PITCH.cx + dir * range(this.rng, 60, 200), PITCH.cy + range(this.rng, -120, 120), 540, 360, 0, gk);
        this.heldBall = null;
      }
    }

    ball.update(dt, this.weather);
    this.pickups();
    this.checkGoal();
    this.crowd.update(dt, Math.abs(ball.x - PITCH.x0) < 260 || Math.abs(ball.x - PITCH.x1) < 260);

    if (this.phase === PHASES.PLAY && this.clock <= 0) {
      if (this.knockout && this.score[0] === this.score[1]) {
        if (!this.extraTime) this.startExtraTime();
        else this.startPenalties();
      } else {
        this.endMatch();
      }
    }
  }

  /** Loose balls get claimed by the nearest shirt that can reach them. */
  pickups() {
    const ball = this.ball;
    if (!ball.loose || ball.z > BALL_RADIUS + 18) return;
    // A fast ball is only claimed by a keeper in his box or a teammate it was passed to.
    const claimable = ball.speed < 450 || ball.lastTouch === null;
    for (const p of this.players) {
      const d = distance(p.x, p.y, ball.x, ball.y);
      if (d < 24 && (claimable || p.role === 'GK' || (ball.lastTouch && ball.lastTouch.team === p.team))) {
        if (p.role === 'GK' && ball.speed > 450) {
          // The keeper smothers a shot and holds it.
          this.gkHold = 1.0;
          this.heldBall = p;
          ball.reset(p.x, p.y);
          ball.owner = p;
          p.hasBall = true;
          this.keeperSave(p.team);
          return;
        }
        this.giveBall(p);
        return;
      }
    }
  }

  /** A ball over the line inside the mouth, under the bar, is a goal —
   *  unless the keeper is there to smother it. The goal is credited to
   *  the scoring team's last toucher, so a parry that goes in counts for
   *  the shooter — a live shot is never an own goal. Only a ball that was
   *  never a shot, last touched by the conceding side, is an own goal.
   *  Outside the mouth the ball bounces back into play: arcade football
   *  never stops for a throw-in. */
  checkGoal() {
    const ball = this.ball;
    if (ball.owner) return;
    const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL_HALF;
    if (ball.x > PITCH.x1) {
      if (inMouth && ball.z < BAR_HEIGHT) {
        const gk = this.players.find((p) => p.team === 1 && p.role === 'GK');
        if (gk && distance(gk.x, gk.y, ball.x, ball.y) < 18) { this.keeperSave(1); return; }
        this.lastScorerTeam = 0;
        const ownGoal = ball.lastTouch !== null && ball.lastTouch.team !== 0 && !ball.shotLive;
        const scorer = ownGoal ? ball.lastTouch : (ball.lastByTeam[0] || this.players[4]);
        this.scoreGoal(0, scorer, ownGoal);
      } else {
        ball.x = PITCH.x1;
        ball.vx = -Math.abs(ball.vx) * 0.5;
      }
    } else if (ball.x < PITCH.x0) {
      if (inMouth && ball.z < BAR_HEIGHT) {
        const gk = this.players.find((p) => p.team === 0 && p.role === 'GK');
        if (gk && distance(gk.x, gk.y, ball.x, ball.y) < 18) { this.keeperSave(0); return; }
        this.lastScorerTeam = 1;
        const ownGoal = ball.lastTouch !== null && ball.lastTouch.team !== 1 && !ball.shotLive;
        const scorer = ownGoal ? ball.lastTouch : (ball.lastByTeam[1] || this.players[9]);
        this.scoreGoal(1, scorer, ownGoal);
      } else {
        ball.x = PITCH.x0;
        ball.vx = Math.abs(ball.vx) * 0.5;
      }
    }
    if (ball.y > PITCH.y1) { ball.y = PITCH.y1; ball.vy = -Math.abs(ball.vy) * 0.5; }
    if (ball.y < PITCH.y0) { ball.y = PITCH.y0; ball.vy = Math.abs(ball.vy) * 0.5; }
  }

  endMatch() {
    this.phase = PHASES.FULLTIME;
    this.events.push('whistle');
    const won = this.score[0] > this.score[1];
    const drawn = this.score[0] === this.score[1];
    this.setTicker(commentLine(this.rng, drawn ? 'fulltimeDraw' : (won ? 'fulltimeWin' : 'fulltimeLose'), {
      team: this.home.name, stadium: this.stadium.name,
    }));
  }

  // ---- penalties ----

  stepPenalties(dt, ctrl) {
    const pk = this.pk;
    if (!pk || pk.over) return;
    if (pk.pick === null && ctrl.penaltyPick !== null && ctrl.penaltyPick !== undefined) {
      pk.pick = ctrl.penaltyPick;
      // The keeper guesses a corner; a better keeper guesses right more often.
      pk.keeper = Math.floor(this.rng() * 3);
      const saveChance = pk.turn === 'player' ? 0.55 : 0.5;
      const saved = pk.keeper === pk.pick && this.rng() < saveChance;
      pk.scored = !saved;
      pk.timer = 1.1;
      if (pk.turn === 'player') {
        pk.homeKicks.push(pk.scored);
        this.events.push(pk.scored ? 'goal' : 'save');
        this.setTicker(pk.scored ? 'Penalty scored! Bottom corner, no chance.' : 'Saved! The keeper guessed right!');
      } else {
        pk.awayKicks.push(pk.scored);
        this.events.push(pk.scored ? 'goal' : 'save');
        this.setTicker(pk.scored ? 'They score from the spot.' : 'Saved! Your keeper reads it!');
      }
    }
    if (pk.pick !== null) {
      pk.timer -= dt;
      if (pk.timer <= 0) {
        pk.pick = null;
        pk.turn = pk.turn === 'player' ? 'away' : 'player';
        if (pk.turn === 'player') pk.round += 1;
        const decided = this.pkDecided();
        if (decided) {
          pk.over = true;
          const homeScore = pk.homeKicks.filter(Boolean).length;
          const awayScore = pk.awayKicks.filter(Boolean).length;
          // The player's team is team 0, the home side in this match.
          this.shootoutWinner = homeScore > awayScore ? 0 : 1;
          this.score = [homeScore, awayScore];
          this.setTicker(homeScore > awayScore
            ? 'Won on penalties! Through to the next round!'
            : 'Lost on penalties. The dream ends here.');
          this.phase = PHASES.FULLTIME;
          this.events.push('whistle');
        } else {
          this.setTicker(pk.turn === 'player'
            ? `Your penalty, round ${pk.round} — pick a corner: 1 left, 2 centre, 3 right.`
            : `Their penalty, round ${pk.round} — pick where your keeper dives: 1, 2 or 3.`);
        }
      }
    }
  }

  /** A shootout is decided only after both sides have taken the same
   *  number of kicks: when one side cannot be caught, or after five
   *  rounds each when the scores differ (sudden death past five). */
  pkDecided() {
    const pk = this.pk;
    if (pk.homeKicks.length !== pk.awayKicks.length) return false;
    const h = pk.homeKicks.filter(Boolean).length;
    const a = pk.awayKicks.filter(Boolean).length;
    if (pk.homeKicks.length >= 5) return h !== a;
    const hLeft = 5 - pk.homeKicks.length;
    const aLeft = 5 - pk.awayKicks.length;
    return h > a + aLeft || a > h + hLeft;
  }

  /** The result the campaign records: goals, scorers, shootout winner. */
  result() {
    return { home: this.score[0], away: this.score[1], scorers: this.scorers, shootoutWinner: this.shootoutWinner };
  }
}
