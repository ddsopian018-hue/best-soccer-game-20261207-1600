// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between title, plan, play, goal and full-time screens.
//
// ?seed=N fixes the match. ?shot=plan|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it, and sets
// window.__shotReady for a screenshot.
import { MATCH_SECONDS } from './config.js';
import { makeRng } from './random.js';
import { SoundBoard } from './audio.js';
import { Match, PHASES } from './match.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25; // a longer stall (a hidden tab) is dropped, not replayed
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sounds = new SoundBoard();
const renderer = new Renderer(canvas);

function announce(text) {
  if (status) status.textContent = text;
}

function playEventSounds(match) {
  for (const event of match.events) {
    if (event === 'whistle') sounds.whistle();
    else if (event === 'shoot' || event === 'steal') sounds.kick(0.6);
    else if (event === 'pass') sounds.pass();
    else if (event === 'chalk') sounds.chalk();
    else if (event === 'cheer' || event === 'goal') sounds.cheer();
    else if (event === 'execute') sounds.click();
  }
  match.events.length = 0;
}

function runShot(name) {
  const match = new Match(makeRng(seed), sounds);
  match.clock = MATCH_SECONDS;
  const phase = stageShot(name, match);
  const ui = { hover: null };
  function paint() {
    renderer.draw(match, null, ui);
    window.__shotReady = true;
  }
  // Setting the canvas size wipes it: a resize after the staged paint must
  // repaint the scene, or the screenshot comes out blank.
  window.addEventListener('resize', paint);
  requestAnimationFrame(paint);
  announce(`Chalkboard Cup screenshot: ${phase}`);
}

function runGame() {
  const input = new Input(canvas);
  const match = new Match(makeRng(seed), sounds);
  const ui = { hover: null, playButton: null, clearButton: null };
  let accumulator = 0;
  let last = performance.now();

  function inButton(btn, at) {
    return btn && at.x >= btn.x && at.x <= btn.x + btn.w && at.y >= btn.y && at.y <= btn.y + btn.h;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    ui.hover = input.pointer;

    // Title: any key or click kicks off.
    if (match.phase === PHASES.TITLE) {
      if (input.anyPressed(['Enter', 'Space']) || input.takeRelease()) {
        sounds.ensure();
        sounds.click();
        match.startMatch();
        announce('Chalkboard Cup: plan phase. Draw up to three called plays.');
      }
      input.drainPressed();
      renderer.draw(match, input, ui);
      return;
    }

    // Full time: R plays again.
    if (match.phase === PHASES.FULLTIME) {
      if (input.wasPressed('KeyR')) {
        sounds.ensure();
        match.startMatch();
        announce('Chalkboard Cup: plan phase.');
      }
      input.drainPressed();
      renderer.draw(match, input, ui);
      return;
    }

    // Plan phase: mouse draws, SPACE / ENTER / button executes.
    if (match.phase === PHASES.PLAN) {
      if (input.pointerDown && !match.stroke) {
        sounds.ensure();
        const at = input.pointer;
        if (inButton(ui.playButton, at)) {
          // Wait for the release: a press on PLAY executes on release.
        } else if (inButton(ui.clearButton, at)) {
          // Same: clear on release.
        } else {
          match.beginDraw(at.x, at.y);
        }
      } else if (input.pointerDown && match.stroke) {
        match.extendDraw(input.pointer.x, input.pointer.y);
      }
      const release = input.takeRelease();
      if (release) {
        sounds.ensure();
        if (inButton(ui.playButton, release)) {
          if (!match.plan.empty && match.executePlan()) {
            sounds.click();
            announce('Chalkboard Cup: the move is live for eight seconds.');
          }
        } else if (inButton(ui.clearButton, release)) {
          match.clearPlan();
        } else if (match.stroke) {
          match.finishDraw();
        }
      }
      if (input.anyPressed(['Space', 'Enter']) && !match.plan.empty) {
        sounds.ensure();
        match.executePlan();
        announce('Chalkboard Cup: the move is live for eight seconds.');
      }
      if (input.wasPressed('KeyC')) match.clearPlan();
      // Escape cancels just the arrow being drawn, not the whole plan.
      if (input.wasPressed('Escape') && match.stroke) match.stroke = null;
      input.drainPressed();
      match.step(dt, null);
      playEventSounds(match);
      renderer.draw(match, input, ui);
      return;
    }

    // Play phase: steer the carrier, shoot, pass, tackle.
    const move = input.move();
    const stepInput = {
      move,
      sprint: input.sprinting(),
      shoot: input.wasPressed('Space'),
      pass: input.wasPressed('KeyX'),
      tackle: input.wasPressed('KeyC'),
    };
    if (input.wasPressed('KeyM')) sounds.muted = !sounds.muted;
    input.drainPressed();
    accumulator += dt;
    while (accumulator >= STEP) {
      match.step(STEP, stepInput);
      stepInput.shoot = false;
      stepInput.pass = false;
      stepInput.tackle = false;
      accumulator -= STEP;
    }
    playEventSounds(match);
    renderer.draw(match, input, ui);
    if (match.phase === PHASES.GOAL) announce(match.goalText);
    else if (match.phase === PHASES.FULLTIME) announce('Full time.');
  }

  window.addEventListener('resize', () => renderer.resize());
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
