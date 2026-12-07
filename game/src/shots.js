// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh match for a fixed number of steps, steered by a simple
// autopilot (chase the ball, dribble at the goal, shoot in range, pass when pressed),
// so the frame is what a real match looks like and the same seed always gives the
// same frame.
import { PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 45;
const GOAL_LIMIT_SECONDS = 170;
const END_LIMIT_SECONDS = 400;
const CELEBRATE_HOLD = 1.4; // seconds into the celebration the goal shot freezes at

/** Steer the controlled player: chase the ball, dribble upfield, shoot in range. */
function autopilot(match) {
  const state = match.state;
  const c = state.players[state.controlled];
  if (!c) return { dir: { x: 0, y: 0 }, sprint: false, shoot: null, shootTarget: null, pass: false, tackle: false, switch: false };
  const ball = state.ball;
  const goalX = PITCH.x1;
  const goalY = 360;
  const ctrl = { dir: { x: 0, y: 0 }, sprint: false, shoot: null, shootTarget: null, pass: false, tackle: false, switch: false };
  if (c.hasBall) {
    const dGoal = Math.sqrt((goalX - c.x) ** 2 + (goalY - c.y) ** 2);
    if (dGoal < 240) {
      ctrl.shoot = 0.85;
      return ctrl;
    }
    const dx = goalX - c.x;
    const dy = goalY - c.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    ctrl.dir = { x: dx / len, y: dy / len };
    ctrl.sprint = dGoal > 460;
    // A defender breathing down the neck: lay it off.
    let nearest = Infinity;
    for (const p of state.players) {
      if (p.team === 1) nearest = Math.min(nearest, Math.sqrt((p.x - c.x) ** 2 + (p.y - c.y) ** 2));
    }
    if (nearest < 75) ctrl.pass = true;
    return ctrl;
  }
  // Chase the ball; sprint when it is far.
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  ctrl.dir = { x: dx / len, y: dy / len };
  ctrl.sprint = len > 320;
  return ctrl;
}

function stepMatch(match, seconds, stopAt) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events = match.step(STEP, autopilot(match));
    if (stopAt && events & stopAt) return { events, stopped: true };
    if (events & EVENT_FULLTIME) return { events, stopped: true };
  }
  return { events, stopped: false };
}

/**
 * Set `match` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best cup run to show.
 */
export function stageShot(name, match, bestStage) {
  match.resetPositions(0);
  match.state.clock = 180;
  match.state.phase = 'play';
  match.state.phaseTimer = 0;
  match.state.score = [0, 0];
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    stepMatch(match, START_SECONDS, 0);
    match.state.phase = 'kickoff';
    match.state.phaseTimer = 1.2;
    return { screen: SCREEN_TITLE, bestStage };
  }
  if (name === 'play') {
    stepMatch(match, PLAY_SECONDS, 0);
    return { screen: SCREEN_PLAY, bestStage };
  }
  if (name === 'goal') {
    const found = stepMatch(match, GOAL_LIMIT_SECONDS, EVENT_GOAL);
    if (!found.stopped) {
      // No goal came in the window: settle for a live play frame instead.
      return { screen: SCREEN_PLAY, bestStage };
    }
    // Freeze part-way through the celebration, crowd mid-roar.
    for (let i = 0; i < Math.floor(CELEBRATE_HOLD / STEP); i += 1) match.step(STEP, autopilot(match));
    return { screen: SCREEN_PLAY, bestStage };
  }
  // end: play a whole match, overtime included, to full time.
  stepMatch(match, END_LIMIT_SECONDS, EVENT_FULLTIME);
  return { screen: SCREEN_OVER, bestStage };
}
