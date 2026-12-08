// World Cup 32 — boot and the one loop. The app moves between screens:
// title, team select, group table, knockout bracket, the match itself,
// and the champion screen. Input is read every frame, the match advances
// in fixed 1/60 s steps, and the renderer paints what is there.
//
// ?seed=N fixes the draw. ?shot=cup|play|goal|bracket (with &seed=N)
// stages that scene instead of running the loop, paints it, and sets
// window.__shotReady for a screenshot.
import { MATCH_SECONDS } from './config.js';
import { makeRng } from './random.js';
import { SoundBoard } from './audio.js';
import { Match, PHASES } from './match.js';
import { Tournament } from './tournament.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { TEAMS, teamByCode } from './teams.js';
import { stadiumFor, weatherFor } from './stadiums.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25; // a longer stall (a hidden tab) is dropped, not replayed
const STEP = 1 / 60;
const SKILL_KEYS = ['KeyC', 'KeyR', 'KeyN', 'KeyT', 'KeyB', 'KeyV', 'KeyX', 'KeyL', 'KeyG'];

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

// A script error anywhere in the game writes itself into the status line,
// so a headless run can see it in the DOM instead of failing silently.
window.addEventListener('error', (e) => {
  announce(`World Cup 32 error: ${e.message}`);
});

function playEventSounds(match) {
  for (const event of match.events) {
    if (event === 'whistle') sounds.whistle();
    else if (event === 'kick') sounds.kick(0.6);
    else if (event === 'pass') sounds.pass();
    else if (event === 'goal' || event === 'cheer') sounds.cheer();
    else if (event === 'save') sounds.kick(0.3);
    else if (event === 'click') sounds.click();
  }
  match.events.length = 0;
}

const app = {
  screen: 'title',
  tournament: null,
  teams: TEAMS,
  teamByCode,
  match: null,
  stageLabel: '',
  fixture: null,
};

function startCampaign(teamCode) {
  app.tournament = new Tournament(makeRng(seed), teamCode);
  app.screen = 'group';
  announce(`World Cup 32: ${teamByCode(teamCode).name} enter Group ${app.tournament.playerGroup.name}.`);
}

function startMatch() {
  const t = app.tournament;
  const fx = t.nextPlayerMatch();
  if (!fx) return;
  const player = t.playerTeam;
  const oppCode = fx.home === t.playerCode ? fx.away : fx.home;
  const opp = teamByCode(oppCode);
  const stadium = stadiumFor(fx.roundIndex, fx.isFinal);
  app.fixture = fx;
  app.stageLabel = fx.stageLabel;
  app.match = new Match(makeRng(seed + t.played * 7919), sounds, player, opp, stadium, weatherFor(stadium), {
    names: { home: t.squads[t.playerCode], away: t.squads[oppCode] },
    knockout: fx.isKnockout,
    difficulty: 1 + fx.roundIndex * 0.05,
  });
  app.screen = 'match';
  announce(`World Cup 32: ${player.name} against ${opp.name} at ${stadium.name}.`);
}

/** Record the finished match into the campaign and move to the next screen. */
function finishMatch() {
  const t = app.tournament;
  const fx = app.fixture;
  const m = app.match;
  const r = m.result();
  const playerWonShootout = r.shootoutWinner === 0;
  const oppCode = fx.home === t.playerCode ? fx.away : fx.home;
  const hg = fx.home === t.playerCode ? r.home : r.away;
  const ag = fx.home === t.playerCode ? r.away : r.home;
  const scorers = r.scorers.map((s) => ({
    name: s.name,
    team: s.team === 0 ? t.playerCode : oppCode,
  }));
  const shootoutWinner = r.shootoutWinner === null
    ? null
    : (r.shootoutWinner === 0 ? t.playerCode : oppCode);
  t.recordPlayerResult(fx.home, fx.away, hg, ag, scorers, shootoutWinner);
  app.match = null;
  app.fixture = null;
  if (t.stage === 'done') app.screen = 'champion';
  else if (t.stage === 'group') app.screen = 'group';
  else app.screen = 'bracket';
  announce(`World Cup 32: ${t.playerCode} ${hg}-${ag} ${oppCode}. ${playerWonShootout ? 'Won on penalties.' : ''}`);
}

function runShot(name) {
  const rng = makeRng(seed);
  stageShot(name, app, rng);
  function paint() {
    renderer.draw(app, null, STEP);
    window.__shotReady = true;
  }
  // Setting the canvas size wipes it: a resize after the staged paint must
  // repaint the scene, or the screenshot comes out blank.
  window.addEventListener('resize', paint);
  requestAnimationFrame(paint);
  announce(`World Cup 32 screenshot: ${name}`);
}

function runGame() {
  const input = new Input(canvas);
  let accumulator = 0;
  let last = performance.now();
  let prevSpaceHeld = false;

  function inRect(rect, at) {
    return rect && at.x >= rect.x && at.x <= rect.x + rect.w && at.y >= rect.y && at.y <= rect.y + rect.h;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    // Title: any key or click goes to team select.
    if (app.screen === 'title') {
      if (input.anyPressed(['Enter', 'Space']) || input.takeRelease()) {
        sounds.ensure();
        sounds.click();
        app.screen = 'select';
        announce('World Cup 32: pick your nation.');
      }
      input.drainPressed();
      renderer.draw(app, input, dt);
      return;
    }

    // Team select: click a shirt, or Enter for a random draw.
    if (app.screen === 'select') {
      const release = input.takeRelease();
      if (release) {
        sounds.ensure();
        const cell = renderer.rects.teams.find((c) => inRect(c, release));
        if (cell) {
          sounds.click();
          startCampaign(cell.code);
        }
      }
      if (input.anyPressed(['Enter', 'Space'])) {
        sounds.ensure();
        const idx = Math.floor(Math.random() * TEAMS.length);
        startCampaign(TEAMS[idx].code);
      }
      input.drainPressed();
      renderer.draw(app, input, dt);
      return;
    }

    // Group table / bracket: the big button (or Enter) plays the next match.
    if (app.screen === 'group' || app.screen === 'bracket') {
      const release = input.takeRelease();
      if (release && inRect(renderer.rects.continue, release)) {
        sounds.ensure();
        sounds.click();
        if (app.tournament.nextPlayerMatch()) startMatch();
        else if (app.tournament.stage === 'done') app.screen = 'champion';
      }
      if (input.anyPressed(['Enter', 'Space'])) {
        sounds.ensure();
        if (app.tournament.nextPlayerMatch()) startMatch();
        else if (app.tournament.stage === 'done') app.screen = 'champion';
      }
      // R abandons the campaign and goes back to the title screen.
      if (input.wasPressed('KeyR')) {
        sounds.ensure();
        app.tournament = null;
        app.screen = 'title';
      }
      input.drainPressed();
      renderer.draw(app, input, dt);
      return;
    }

    // Champion: R starts a new campaign.
    if (app.screen === 'champion') {
      if (input.wasPressed('KeyR')) {
        sounds.ensure();
        app.tournament = null;
        app.screen = 'title';
      }
      input.drainPressed();
      renderer.draw(app, input, dt);
      return;
    }

    // The match.
    const match = app.match;
    if (!match) { renderer.draw(app, input, dt); return; }
    const spaceHeld = input.held.has('Space');
    const shootReleased = prevSpaceHeld && !spaceHeld;
    prevSpaceHeld = spaceHeld;

    // Full time: Enter records the result and moves on.
    if (match.phase === PHASES.FULLTIME) {
      if (input.anyPressed(['Enter', 'Space'])) {
        sounds.ensure();
        finishMatch();
      }
      input.drainPressed();
      renderer.draw(app, input, dt);
      return;
    }

    let skill = null;
    for (const k of SKILL_KEYS) {
      if (input.held.has(k) || input.pressed.has(k)) { skill = k; break; }
    }
    // A penalty pick comes from keys 1/2/3 or a click on a goal zone.
    let penaltyPick = null;
    if (match.phase === PHASES.PENALTIES) {
      if (input.wasPressed('Digit1')) penaltyPick = 0;
      else if (input.wasPressed('Digit2')) penaltyPick = 1;
      else if (input.wasPressed('Digit3')) penaltyPick = 2;
      const release = input.takeRelease();
      if (release && penaltyPick === null) {
        const zone = renderer.rects.penaltyZones.find((z) => inRect(z, release));
        if (zone) penaltyPick = zone.index;
      }
    }
    const ctrl = {
      move: input.move(),
      sprint: input.sprinting(),
      shootHeld: spaceHeld,
      shootReleased,
      pass: input.wasPressed('KeyX'),
      tackle: input.wasPressed('KeyT'),
      skill,
      penaltyPick,
    };
    if (input.wasPressed('KeyM')) sounds.muted = !sounds.muted;
    input.drainPressed();
    accumulator += dt;
    while (accumulator >= STEP) {
      match.step(STEP, ctrl);
      ctrl.shootReleased = false;
      ctrl.pass = false;
      ctrl.tackle = false;
      ctrl.skill = null;
      ctrl.penaltyPick = null;
      accumulator -= STEP;
    }
    playEventSounds(match);
    renderer.draw(app, input, dt);
    if (match.phase === PHASES.GOAL) announce(match.ticker);
    else if (match.phase === PHASES.FULLTIME) announce('Full time.');
  }

  window.addEventListener('resize', () => renderer.resize());
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
