// The screenshot scenes behind ?shot=plan|play|goal|end. Each one plays the
// real rules forward from a fresh match for a fixed number of steps, steered
// by a simple autopilot (draw a real plan, execute it, dribble at the goal,
// shoot in range, pass when pressed), so the frame is what a real match
// looks like and the same seed always gives the same frame.
import { PITCH, PLAY_BURST_SECONDS } from './config.js';
import { PHASES } from './match.js';
import { distance } from './random.js';

const STEP = 1 / 60;
const PLAN_STEER_SECONDS = 3; // mid-attack, team still spread: at 6s the
// whole move has already collapsed on the goalmouth into a scrum.
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 500;
const CELEBRATE_HOLD = 1.3; // seconds into the celebration the goal shot freezes at

/** Steer the carrier: dribble at the goal, shoot in range, pass when pressed. */
function autopilot(match) {
  const carrier = match.homeCarrier;
  const ctrl = { move: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, tackle: false };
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
    // Shoot from range: a shot is a chance, and waiting for a perfect look
    // that never comes is how a match ends 0-0. Pass only when truly
    // smothered — passing at the first touch of pressure just ping-pongs
    // the ball between teammates a thousand times a match.
    if (dGoal < 260) { ctrl.shoot = true; return ctrl; }
    if (nearest < 40) { ctrl.pass = true; return ctrl; }
    const dx = PITCH.x1 - carrier.x;
    const dy = PITCH.cy - carrier.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    let mx = dx / len;
    let my = dy / len;
    // A defender in the path gets dodged, not passed around: sidestep
    // across their run so the dribble keeps going at the goal.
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
  // No carrier: chase the ball with the nearest Chalk player, and put a
  // foot in when close enough to win it — without the tackle the away team
  // keeps the ball all match and a staged game ends 0-0. Lead a loose ball:
  // running at where it is now means chasing its tail forever.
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
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    // A staged match never waits for a human: when a move ends and the
    // board freezes again, draw a fresh plan and play it at once.
    if (match.phase === PHASES.PLAN) {
      drawQuickPlan(match);
      match.executePlan();
    }
    match.step(STEP, autopilot(match));
    if (stopOnGoal && match.phase === PHASES.GOAL) return true;
    if (match.phase === PHASES.FULLTIME) return true;
  }
  return match.phase === PHASES.GOAL || match.phase === PHASES.FULLTIME;
}

/** One run and one pass, drawn fast: enough to keep a staged match moving. */
function drawQuickPlan(match) {
  const carrier = match.homeCarrier;
  const runner = match.players.find((p) => p.team === 0 && p.role === 'FW' && p.id !== (carrier && carrier.id));
  if (runner) {
    match.plan.addRun(runner.id, [
      { x: runner.x, y: runner.y },
      { x: runner.x + 240, y: runner.y - 60 },
      { x: runner.x + 380, y: runner.y + 10 },
    ]);
  }
  if (carrier) {
    match.plan.addPass(carrier.id, [
      { x: carrier.x, y: carrier.y },
      { x: carrier.x + 220, y: carrier.y - 100 },
    ]);
  }
}

/** Draw a real three-play plan on the board, as a player would. */
function drawDemoPlan(match) {
  const runners = match.players.filter((p) => p.team === 0 && (p.role === 'MF' || p.role === 'FW'));
  const winger = runners[0];
  const striker = runners[1];
  const carrier = match.homeCarrier;
  if (winger) {
    match.plan.addRun(winger.id, [
      { x: winger.x, y: winger.y },
      { x: winger.x + 260, y: winger.y - 90 },
      { x: winger.x + 420, y: winger.y - 40 },
    ]);
  }
  if (striker) {
    match.plan.addRun(striker.id, [
      { x: striker.x, y: striker.y },
      { x: striker.x + 180, y: striker.y + 120 },
      { x: striker.x + 320, y: striker.y + 60 },
    ]);
  }
  if (carrier) {
    match.plan.addPass(carrier.id, [
      { x: carrier.x, y: carrier.y },
      { x: carrier.x + 200, y: carrier.y - 110 },
      { x: carrier.x + 330, y: carrier.y - 130 },
    ]);
  }
  // Leave one arrow visibly mid-draw: the stroke the screenshot catches.
  const third = runners[2];
  if (third) {
    match.selectedId = third.id;
    match.stroke = {
      player: third,
      points: [
        { x: third.x, y: third.y },
        { x: third.x + 120, y: third.y + 60 },
        { x: third.x + 210, y: third.y + 20 },
      ],
    };
  }
}

function startFreshMatch(match) {
  match.startMatch();
  // Skip the kickoff pause: straight to the board.
  match.phase = PHASES.PLAN;
  match.phaseTimer = 0;
}

/**
 * Stage `match` into the named scene and return the phase to draw.
 * Any name other than play, goal or end stages the plan scene.
 */
export function stageShot(name, match) {
  startFreshMatch(match);
  match.clock = 120;
  match.score = [0, 0];
  if (name === 'plan') {
    match.step(STEP, autopilot(match));
    drawDemoPlan(match);
    return PHASES.PLAN;
  }
  if (name === 'play') {
    drawDemoPlan(match);
    match.stroke = null;
    match.executePlan();
    stepMatch(match, PLAN_STEER_SECONDS, false);
    return PHASES.PLAY;
  }
  if (name === 'goal') {
    drawDemoPlan(match);
    match.stroke = null;
    match.executePlan();
    const found = stepMatch(match, GOAL_LIMIT_SECONDS, true);
    if (!found || match.phase !== PHASES.GOAL) {
      // No goal came in the window: settle for a live play frame instead.
      return match.phase === PHASES.FULLTIME ? PHASES.FULLTIME : PHASES.PLAY;
    }
    for (let i = 0; i < Math.floor(CELEBRATE_HOLD / STEP); i += 1) match.step(STEP, autopilot(match));
    return PHASES.GOAL;
  }
  // end: play a whole match to full time.
  if (name === 'end') {
    drawDemoPlan(match);
    match.stroke = null;
    match.executePlan();
    stepMatch(match, END_LIMIT_SECONDS, false);
    return PHASES.FULLTIME;
  }
  match.step(STEP, autopilot(match));
  drawDemoPlan(match);
  return PHASES.PLAN;
}
