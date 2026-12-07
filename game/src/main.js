// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and
// full-time, and a won match advances the cup to its next round.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?mins=N shortens the match clock (a test hook; the cup plays 3 minutes).
import { BEST_KEY, BALL, DIFFICULTIES, MATCH_SECONDS, STAGES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSound } from './audio.js';
import { createMatch, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICKOFF, EVENT_OVERTIME, EVENT_PASS, EVENT_POWERUP, EVENT_SAVE, EVENT_SHOT, EVENT_TACKLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SWITCH, ACTION_TACKLE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const minsParam = Number.parseFloat(params.get('mins') ?? '');
const matchSeconds = Number.isFinite(minsParam) && minsParam > 0 ? minsParam * 60 : MATCH_SECONDS;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '-1', 10) || -1;
  } catch {
    return -1;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const match = createMatch(createRandom(seed), { difficultyIndex: 1, stageIndex: 1 });
  match.state.clock = matchSeconds;
  const scene = stageShot(name, match, readBest());
  let painted = 0;
  function paint() {
    renderer.draw(match.state, scene.screen, { bestStage: scene.bestStage, charge: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  // Setting the canvas size wipes it: a resize after the staged paint must
  // repaint the scene, or the screenshot comes out blank.
  window.addEventListener('resize', paint);
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let difficultyIndex = 1;
  let stageIndex = 0;
  let bestStage = readBest();
  let match = createMatch(createRandom(seed), { difficultyIndex, stageIndex });
  match.state.clock = matchSeconds;
  let accumulator = 0;
  let last = performance.now();
  let shootCharge = 0;
  let shootCharging = false;
  // One-shot actions, taken once per frame and spent by the next simulation step.
  let pendingPass = false;
  let pendingTackle = false;
  let pendingSwitch = false;
  let pendingShoot = null; // { power, target } from a mouse click on the pitch

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch(stage, difficulty) {
    stageIndex = stage;
    difficultyIndex = difficulty;
    match = createMatch(createRandom(seed + stage * 7919), { difficultyIndex, stageIndex });
    match.state.clock = matchSeconds;
    accumulator = 0;
    shootCharge = 0;
    shootCharging = false;
    pendingPass = false;
    pendingTackle = false;
    pendingSwitch = false;
    pendingShoot = null;
    screen = SCREEN_PLAY;
    sound.ensure();
    sound.setExcitement(0.35);
    announce(`Kick-off. ${STAGES[stage].name} against ${STAGES[stage].opponent}.`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    sound.whistle(2);
    if (match.state.winner === 0 && stageIndex > bestStage) {
      bestStage = stageIndex;
      saveBest(bestStage);
    }
    const score = `${match.state.score[0]}-${match.state.score[1]}`;
    announce(match.state.winner === 0 ? `Full time. You win ${score}.` : `Full time. You lose ${score}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      sound.goalCheer();
      const scorer = match.state.celebrateTeam === 0 ? 'Street Kings' : match.state.stage.opponent;
      announce(`Goal! ${scorer} score. ${match.state.score[0]}-${match.state.score[1]}.`);
    }
    if (events & EVENT_SAVE) sound.kick(0.3);
    if (events & EVENT_SHOT) sound.kick(0.8);
    if (events & EVENT_PASS) sound.pass();
    if (events & EVENT_TACKLE) sound.tackle();
    if (events & EVENT_POWERUP) sound.pickup();
    if (events & EVENT_OVERTIME) announce('Golden goal — the next goal wins the match.');
    if (events & EVENT_KICKOFF) sound.whistle(1);
    if (events & EVENT_FULLTIME) endMatch();
  }

  function handleActions() {
    const actions = input.takeActions();
    const diffPick = input.takeDifficulty();
    if (diffPick >= 1 && diffPick <= 3 && screen === SCREEN_TITLE) {
      difficultyIndex = diffPick - 1;
      match = createMatch(createRandom(seed), { difficultyIndex, stageIndex: 0 });
      match.state.clock = matchSeconds;
      sound.ensure();
      sound.click();
    }
    if (actions & ACTION_MUTE) {
      sound.ensure();
      sound.setMuted(!sound.isMuted());
    }
    if (actions & ACTION_CONFIRM) {
      sound.ensure();
      if (screen === SCREEN_TITLE) startMatch(0, difficultyIndex);
      else if (screen === SCREEN_OVER) {
        if (match.state.winner === 0 && stageIndex < 2) startMatch(stageIndex + 1, difficultyIndex);
        else startMatch(0, difficultyIndex);
      }
    }
    if (actions & ACTION_PASS) pendingPass = true;
    if (actions & ACTION_TACKLE) pendingTackle = true;
    if (actions & ACTION_SWITCH) pendingSwitch = true;
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    // A click on the pitch shoots toward the click; a click on the title starts.
    const click = input.takeClick();
    if (click && screen === SCREEN_PLAY) {
      const c = match.state.players[match.state.controlled];
      if (c && c.hasBall) pendingShoot = { power: 0.75, target: click };
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    const ctrl = {
      dir,
      sprint: input.isSprinting(),
      shoot: null,
      shootTarget: null,
      pass: pendingPass,
      tackle: pendingTackle,
      switch: pendingSwitch,
    };
    pendingPass = false;
    pendingTackle = false;
    pendingSwitch = false;
    // Shot charging: hold SPACE to wind up, release to shoot.
    const c = match.state.players[match.state.controlled];
    if (input.isShootHeld() && c && c.hasBall && screen === SCREEN_PLAY) {
      shootCharging = true;
      shootCharge = Math.min(1, shootCharge + (1 / 60) / BALL.maxCharge);
    } else if (shootCharging) {
      ctrl.shoot = Math.max(0.15, shootCharge);
      shootCharging = false;
      shootCharge = 0;
    }
    if (pendingShoot) {
      ctrl.shoot = pendingShoot.power;
      ctrl.shootTarget = pendingShoot.target;
      pendingShoot = null;
      shootCharging = false;
      shootCharge = 0;
    }
    const events = match.step(STEP, ctrl);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // The title screen idles the match behind its panel.
      if (screen === SCREEN_TITLE) match.step(STEP, { dir: { x: 0, y: 0 }, sprint: false, shoot: null, shootTarget: null, pass: false, tackle: false, switch: false });
    }
    sound.setExcitement(match.state.excitement);
    renderer.draw(match.state, screen, { bestStage, charge: shootCharging ? shootCharge : null });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Street Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
