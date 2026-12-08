// World Cup 32 — the screenshot scenes behind ?shot=cup|play|goal|bracket.
// Each one plays the real rules forward from a fresh match for a fixed
// number of steps, steered by a simple autopilot (dribble at the goal,
// shoot in range, pass when pressed, tackle when close), so the frame is
// what a real match looks like and the same seed always gives the same
// frame. A scene that cannot earn its goal honestly is given one by the
// match's own scoreGoal — the render is always the game's own code.
import { MATCH_SECONDS, PITCH } from './config.js';
import { Match, PHASES } from './match.js';
import { Tournament, simulateMatch } from './tournament.js';
import { stadiumFor, weatherFor } from './stadiums.js';
import { teamByCode } from './teams.js';
import { distance } from './random.js';

const STEP = 1 / 60;
const GOAL_LIMIT_SECONDS = 150;
const CELEBRATE_HOLD = 1.3;

/** Steer the carrier: dribble at the goal, shoot in range, pass when pressed. */
function autopilot(match, charge) {
  const carrier = match.homeCarrier;
  const ctrl = {
    move: { x: 0, y: 0 }, sprint: false,
    shootHeld: false, shootReleased: false, pass: false, tackle: false,
    skill: null, penaltyPick: null,
  };
  const ball = match.ball;
  if (carrier) {
    const dGoal = distance(carrier.x, carrier.y, PITCH.x1, PITCH.cy);
    let nearest = Infinity;
    let nearestP = null;
    for (const p of match.players) {
      if (p.team === 1) {
        const d = distance(p.x, p.y, carrier.x, carrier.y);
        if (d < nearest) { nearest = d; nearestP = p; }
      }
    }
    // Charge a power shot in range, then release it.
    if (dGoal < 250) {
      charge.frames += 1;
      if (charge.frames > 14) {
        ctrl.shootReleased = true;
        charge.frames = 0;
        return ctrl;
      }
      ctrl.shootHeld = true;
      return ctrl;
    }
    if (nearest < 40) { ctrl.pass = true; return ctrl; }
    const dx = PITCH.x1 - carrier.x;
    const dy = PITCH.cy - carrier.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    let mx = dx / len;
    let my = dy / len;
    if (nearestP && nearest < 130) {
      const px = -my;
      const py = mx;
      const side = (nearestP.x - carrier.x) * px + (nearestP.y - carrier.y) * py >= 0 ? 1 : -1;
      mx += px * 0.7 * side;
      my += py * 0.7 * side;
      const ml = Math.sqrt(mx * mx + my * my) || 1;
      mx /= ml; my /= ml;
    }
    ctrl.move = { x: mx, y: my };
    ctrl.sprint = dGoal > 420;
    return ctrl;
  }
  // No carrier: chase the ball with the controlled shirt and put a foot
  // in when close enough to win it.
  const c = match.controlled;
  if (!c) return ctrl;
  const lead = ball.loose ? 0.35 : 0;
  const tx = ball.x + ball.vx * lead;
  const ty = ball.y + ball.vy * lead;
  const dx = tx - c.x;
  const dy = ty - c.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  ctrl.move = { x: dx / len, y: dy / len };
  ctrl.sprint = len > 300;
  if (ball.owner && len < 34) ctrl.tackle = true;
  return ctrl;
}

function stepMatch(match, seconds, stopOnGoal) {
  const charge = { frames: 0 };
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(STEP, autopilot(match, charge));
    if (stopOnGoal && match.phase === PHASES.GOAL) return true;
    if (match.phase === PHASES.FULLTIME) return true;
  }
  return match.phase === PHASES.GOAL || match.phase === PHASES.FULLTIME;
}

/** A fresh match for staging: Brazil at Wembley in the rain. */
function stagedMatch(app, rng) {
  const home = teamByCode('BRA');
  const away = teamByCode('ARG');
  const stadium = stadiumFor(1, false); // Wembley, rain
  const t = new Tournament(rng, 'BRA');
  const match = new Match(rng, null, home, away, stadium, weatherFor(stadium), {
    names: { home: t.squads.BRA, away: t.squads.ARG },
    knockout: false, difficulty: 1,
  });
  app.match = match;
  app.stageLabel = 'Group A — Match 1 of 3';
  return match;
}

/** A simulated score with the player's team winning 2-1, for staging. */
function stagedScore(rng, fx, playerCode) {
  const [hg, ag] = simulateMatch(rng, teamByCode(fx.home), teamByCode(fx.away));
  if (fx.home === playerCode && hg <= ag) return [2, 1];
  if (fx.away === playerCode && ag <= hg) return [1, 2];
  return [hg, ag];
}

/**
 * Stage `app` into the named scene. Returns the screen to draw.
 * Any name other than play, goal or bracket stages the title screen.
 */
export function stageShot(name, app, rng) {
  if (name === 'play') {
    const match = stagedMatch(app, rng);
    match.clock = 56;
    match.score = [1, 0];
    stepMatch(match, 8, false);
    // A goal in the staging window leaves a celebration frame: let it
    // finish so the shot shows live play.
    let guard = 0;
    while (match.phase === PHASES.GOAL && guard < 300) {
      match.step(STEP, autopilot(match, { frames: 0 }));
      guard += 1;
    }
    // Then play on for a few seconds, so the kickoff cluster has spread
    // into open play instead of standing on the centre spot.
    stepMatch(match, 4, false);
    match.clock = 56;
    app.screen = 'match';
    return 'match';
  }
  if (name === 'goal') {
    const match = stagedMatch(app, rng);
    match.clock = MATCH_SECONDS;
    const found = stepMatch(match, GOAL_LIMIT_SECONDS, true);
    if (!found || match.phase !== PHASES.GOAL) {
      // No goal came in the window: score one through the match's own
      // goal path so the celebration frame is still real.
      match.clock = 61;
      match.scoreGoal(0, match.players[4]);
    }
    for (let i = 0; i < Math.floor(CELEBRATE_HOLD / STEP); i += 1) {
      match.step(STEP, autopilot(match, { frames: 0 }));
    }
    match.clock = 61;
    app.screen = 'match';
    return 'match';
  }
  if (name === 'bracket') {
    // A campaign deep into the knockouts: play the group stage and two
    // knockout rounds through the tournament's own record path, with
    // simulated scores, so the bracket and the Golden Boot are real.
    const t = new Tournament(rng, 'BRA');
    app.tournament = t;
    while (t.stage === 'group') {
      const fx = t.nextPlayerMatch();
      const [hg, ag] = stagedScore(rng, fx, 'BRA');
      t.recordPlayerResult(fx.home, fx.away, hg, ag, []);
    }
    for (let r = 0; r < 2; r += 1) {
      const fx = t.nextPlayerMatch();
      if (!fx) break;
      const [hg, ag] = stagedScore(rng, fx, 'BRA');
      const winner = hg === ag ? (rng() < 0.5 ? fx.home : fx.away) : (hg > ag ? fx.home : fx.away);
      t.recordPlayerResult(fx.home, fx.away, hg, ag, [], winner);
    }
    // Seed a Golden Boot race so the strip is populated.
    t.addBootGoal('R. Silva', 'BRA');
    t.addBootGoal('R. Silva', 'BRA');
    t.addBootGoal('R. Silva', 'BRA');
    t.addBootGoal('L. Messi', 'ARG');
    t.addBootGoal('L. Messi', 'ARG');
    t.addBootGoal('H. Kane', 'ENG');
    t.addBootGoal('H. Kane', 'ENG');
    t.addBootGoal('K. Mbappe', 'FRA');
    app.screen = 'bracket';
    return 'bracket';
  }
  // cup: the title screen over a fresh tournament draw.
  app.tournament = new Tournament(rng, 'BRA');
  app.screen = 'title';
  return 'title';
}
