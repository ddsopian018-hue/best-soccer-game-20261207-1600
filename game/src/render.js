// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Flat shapes and canvas text; the crowd is deterministic dots
// (a hash of the index, no random source), so a frame is the same every run.
import { CENTRE, FIELD, FONT, GOAL, HOME_TEAM, PALETTE, PITCH, STAGES } from './config.js';
import { clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 720, line: 30 };
const CROWD_COLORS = ['#f87171', '#fbbf24', '#60a5fa', '#34d399', '#f472b6', '#e2e8f0', '#a78bfa'];
const SHIRT_DARK = 'rgba(0,0,0,0.35)';

function hash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // The crowd, fixed at boot: rows of dots in the stands above and below the pitch.
  const crowd = [];
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 52; i += 1) {
      const x = 24 + i * 24 + (row % 2) * 12;
      crowd.push({ x, y: 18 + row * 26, top: true, color: CROWD_COLORS[Math.floor(hash(i * 3 + row) * CROWD_COLORS.length)] });
      crowd.push({ x, y: 646 + row * 24, top: false, color: CROWD_COLORS[Math.floor(hash(i * 5 + row + 40) * CROWD_COLORS.length)] });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function drawCrowd(state) {
    const time = performance.now() / 1000;
    const exc = state ? state.excitement : 0.25;
    for (let i = 0; i < crowd.length; i += 1) {
      const dot = crowd[i];
      const jump = Math.abs(Math.sin(time * 6 + i * 0.6)) * exc * 7;
      context.fillStyle = dot.color;
      context.beginPath();
      context.arc(dot.x, dot.y - jump, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x0 + (i * (PITCH.x1 - PITCH.x0)) / 10, PITCH.y0, (PITCH.x1 - PITCH.x0) / 10 + 1, PITCH.y1 - PITCH.y0);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(CENTRE.x, PITCH.y0);
    context.lineTo(CENTRE.x, PITCH.y1);
    context.stroke();
    context.beginPath();
    context.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal areas and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x0 : PITCH.x1;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(x0, x0 + dir * 150), 210, 150, 300);
      context.strokeRect(Math.min(x0, x0 + dir * 62), 270, 62, 180);
      context.beginPath();
      context.arc(x0 + dir * 108, CENTRE.y, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      context.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y0, PITCH.y1]) {
        context.beginPath();
        context.arc(x0, cy, 16, 0, Math.PI * 2);
        context.stroke();
      }
    }
    // Goals: posts and net outside each line.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x0 - GOAL.depth : PITCH.x1;
      context.fillStyle = PALETTE.goalNet;
      context.fillRect(gx, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
      context.strokeStyle = 'rgba(15,23,42,0.35)';
      context.lineWidth = 1;
      for (let x = gx + 6; x < gx + GOAL.depth; x += 6) {
        context.beginPath();
        context.moveTo(x, GOAL.top);
        context.lineTo(x, GOAL.bottom);
        context.stroke();
      }
      for (let y = GOAL.top + 6; y < GOAL.bottom; y += 6) {
        context.beginPath();
        context.moveTo(gx, y);
        context.lineTo(gx + GOAL.depth, y);
        context.stroke();
      }
      context.fillStyle = PALETTE.goalPost;
      context.fillRect(side === 0 ? PITCH.x0 - 4 : PITCH.x1, GOAL.top - 4, 4, 8);
      context.fillRect(side === 0 ? PITCH.x0 - 4 : PITCH.x1, GOAL.bottom - 4, 4, 8);
    }
  }

  function drawPowerup(powerup, time) {
    if (!powerup) return;
    const pulse = 1 + Math.sin(time * 5) * 0.12;
    const colors = { TURBO: '#38bdf8', POWER: '#f59e0b', WALL: '#a78bfa' };
    const letters = { TURBO: 'T', POWER: 'P', WALL: 'W' };
    const names = { TURBO: 'TURBO', POWER: 'POWER SHOT', WALL: 'IRON WALL' };
    context.fillStyle = colors[powerup.type];
    context.beginPath();
    context.arc(powerup.x, powerup.y, 20 * pulse, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#f8fafc';
    context.lineWidth = 2.5;
    context.stroke();
    context.textBaseline = 'middle';
    text(letters[powerup.type], powerup.x, powerup.y + 1, 20, '#0f172a', 'center', '800');
    context.textBaseline = 'alphabetic';
    text(names[powerup.type], powerup.x, powerup.y - 30, 13, colors[powerup.type], 'center', '700');
  }

  function drawPlayer(p, controlled, time) {
    const teamColor = p.color;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(p.x + 2, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Controlled-player ring.
    if (controlled) {
      context.strokeStyle = '#f8fafc';
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(p.x, p.y, 19 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#f8fafc';
      context.beginPath();
      context.moveTo(p.x, p.y - 30);
      context.lineTo(p.x - 6, p.y - 40);
      context.lineTo(p.x + 6, p.y - 40);
      context.closePath();
      context.fill();
    }
    // Body and trim.
    context.fillStyle = teamColor;
    context.beginPath();
    context.arc(p.x, p.y, 14, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = p.trim;
    context.lineWidth = 2;
    context.stroke();
    // Facing tick.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(p.x, p.y);
    context.lineTo(p.x + p.fx * 12, p.y + p.fy * 12);
    context.stroke();
    // Number.
    context.textBaseline = 'middle';
    text(String(p.num), p.x, p.y + 1, 13, '#ffffff', 'center', '800');
    context.textBaseline = 'alphabetic';
    // Buff ring for the human's player.
    if (p.buffs.TURBO > 0 || p.buffs.POWER > 0 || p.buffs.WALL > 0) {
      context.strokeStyle = '#fbbf24';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(p.x, p.y, 17, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawBall(ball) {
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    // Motion trail at speed.
    if (speed > 500) {
      for (let i = 1; i <= 3; i += 1) {
        context.fillStyle = `rgba(248,250,252,${0.22 - i * 0.05})`;
        context.beginPath();
        context.arc(ball.x - (ball.vx / speed) * i * 12, ball.y - (ball.vy / speed) * i * 12, 7, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Ground shadow, then the ball itself lifted by its height.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + 7, 9, 4, 0, 0, Math.PI * 2);
    context.fill();
    const by = ball.y - ball.z * 0.85;
    const r = 9 + ball.z * 0.012;
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, by, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.ballPatch;
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = PALETTE.ballPatch;
    context.beginPath();
    context.arc(ball.x - 3, by - 2, 2.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ball.x + 3.5, by + 2.5, 2, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ball.x + 3, by - 4, 1.6, 0, Math.PI * 2);
    context.fill();
  }

  function clockText(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function drawHud(state, extras) {
    // Top bar over the north stand: one row for the teams, score and clock,
    // one row for the stage and difficulty, all inside the bar.
    context.fillStyle = 'rgba(15,23,42,0.92)';
    context.fillRect(280, 6, 720, 64);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.strokeRect(280, 6, 720, 64);
    context.textBaseline = 'middle';
    text(HOME_TEAM.short, 445, 30, 24, HOME_TEAM.color, 'right', '800');
    text(`${state.score[0]}  –  ${state.score[1]}`, 640, 30, 28, PALETTE.text, 'center', '800');
    text(state.overtime ? `GG ${clockText(state.clock)}` : clockText(state.clock), 705, 30, 20, PALETTE.clock, 'left', '700');
    text(state.stage.short, 850, 30, 24, state.stage.color, 'left', '800');
    context.textBaseline = 'alphabetic';
    text(`${state.stage.name}  •  ${state.difficulty.name}`, 640, 60, 13, PALETTE.muted, 'center', '700');
    // Stamina bar for the controlled player, bottom centre.
    const c = state.players[state.controlled];
    if (c) {
      const w = 200;
      const x = 640 - w / 2;
      const y = 682;
      context.fillStyle = PALETTE.staminaBack;
      context.fillRect(x, y, w, 10);
      context.fillStyle = c.stamina > 25 ? PALETTE.stamina : '#f97316';
      context.fillRect(x, y, w * clamp(c.stamina / 100, 0, 1), 10);
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1;
      context.strokeRect(x, y, w, 10);
      text('SPRINT', x - 8, y + 9, 12, PALETTE.muted, 'right', '700');
      // Active buffs.
      let bx = x + w + 14;
      for (const [name, left] of [['TURBO', c.buffs.TURBO], ['POWER', c.buffs.POWER], ['WALL', c.buffs.WALL]]) {
        if (left > 0) {
          context.fillStyle = PALETTE.gold;
          context.fillRect(bx, y - 2, 46, 14);
          text(`${name} ${Math.ceil(left)}s`, bx + 23, y + 9, 10, '#0f172a', 'center', '800');
          bx += 52;
        }
      }
      // Shoot charge bar while the shot is being wound up.
      if (extras && extras.charge !== null && extras.charge !== undefined) {
        const cw = 120;
        context.fillStyle = PALETTE.staminaBack;
        context.fillRect(640 - cw / 2, 668, cw, 8);
        context.fillStyle = extras.charge > 0.66 ? '#ef4444' : PALETTE.gold;
        context.fillRect(640 - cw / 2, 668, cw * extras.charge, 8);
        text('SHOT POWER', 640, 660, 12, PALETTE.gold, 'center', '800');
      }
    }
  }

  function drawField(state, extras) {
    const time = performance.now() / 1000;
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stands.
    context.fillStyle = PALETTE.standTop;
    context.fillRect(0, 0, FIELD.width, 92);
    context.fillStyle = PALETTE.standBottom;
    context.fillRect(0, 628, FIELD.width, 92);
    drawCrowd(state);
    drawPitch();
    drawPowerup(state.powerup, time);
    // Players sorted so the ball carrier draws on top.
    const order = [...state.players].sort((a, b) => (a.hasBall ? 1 : 0) - (b.hasBall ? 1 : 0));
    for (const p of order) drawPlayer(p, state.players.indexOf(p) === state.controlled, time);
    drawBall(state.ball);
    // Confetti.
    for (const pt of state.particles) {
      context.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      context.fillStyle = pt.color;
      context.fillRect(pt.x, pt.y, pt.size, pt.size * 0.6);
    }
    context.globalAlpha = 1;
    // Goal / kick-off / overtime banners.
    context.textBaseline = 'alphabetic';
    if (state.phase === 'celebrate') {
      const team = state.celebrateTeam === 0 ? HOME_TEAM : state.stage;
      context.fillStyle = 'rgba(15,23,42,0.75)';
      context.fillRect(340, 270, 600, 130);
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.strokeRect(340, 270, 600, 130);
      text('GOAL!', 640, 340, 64, PALETTE.gold, 'center', '900');
      text(`${team.name}  ${state.score[0]} – ${state.score[1]}`, 640, 382, 24, PALETTE.text, 'center', '700');
    } else if (state.phase === 'kickoff') {
      text(state.overtime ? 'GOLDEN GOAL — NEXT GOAL WINS' : `${state.stage.name} — KICK-OFF`, 640, 330, 30, PALETTE.text, 'center', '800');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 120 + lines.length * PANEL.line + 64;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(15,23,42,0.94)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    // Long titles shrink to fit inside the panel instead of spilling over it.
    let titleSize = 44;
    context.font = `900 ${titleSize}px ${FONT}`;
    while (titleSize > 24 && context.measureText(title).width > PANEL.width - 40) {
      titleSize -= 2;
      context.font = `900 ${titleSize}px ${FONT}`;
    }
    text(title, FIELD.width / 2, y + 66, titleSize, accent || PALETTE.text, 'center', '900');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 22, PALETTE.gold, 'center', '700');
  }

  function drawTitle(state, extras) {
    drawField(state, extras);
    const best = extras && extras.bestStage >= 0 ? `Best cup run: ${STAGES[extras.bestStage].name}` : 'Your first cup run — make it count';
    const diff = state.difficulty.name;
    const lines = [
      '5v5 arcade soccer  •  3-minute matches  •  Quarter, Semi, Final',
      'Sprint, pass, shoot, slide tackle  •  3 power-ups  •  stamina that matters',
      `The road:  ${STAGES[0].opponent}  →  ${STAGES[1].opponent}  →  ${STAGES[2].opponent}`,
      `Difficulty:  [1] AMATEUR   [2] PRO   [3] LEGEND   — now: ${diff}`,
      'Move WASD / arrows  •  SPACE hold to charge a shot',
      'X pass  •  C slide tackle  •  SHIFT sprint  •  TAB switch player',
      'Click the pitch to shoot at the click  •  P pause',
      best,
    ];
    drawPanel('STREET CUP', lines, 'Press SPACE or click to kick off', PALETTE.gold);
  }

  function drawOver(state, extras) {
    drawField(state, extras);
    const won = state.winner === 0;
    const isFinal = state.stageIndex === 2;
    let title;
    let accent = PALETTE.text;
    if (won && isFinal) {
      title = 'CHAMPIONS!';
      accent = PALETTE.gold;
    } else if (won) title = 'YOU WIN — ON TO THE NEXT ROUND';
    else title = 'KNOCKED OUT';
    const lines = [
      `FULL TIME — ${state.stage.name}   ${HOME_TEAM.short} ${state.score[0]} – ${state.score[1]} ${state.stage.short}`,
      state.decidedBy && state.decidedBy !== 'score' ? `Decided by ${state.decidedBy} — shots on target ${state.shotsOnTarget[0]} – ${state.shotsOnTarget[1]}` : `Shots on target ${state.shotsOnTarget[0]} – ${state.shotsOnTarget[1]}`,
      won && isFinal
        ? 'The cup is yours. Street Kings, champions of the neighbourhood.'
        : won
          ? `Next up: ${STAGES[state.stageIndex + 1].name} vs ${STAGES[state.stageIndex + 1].opponent}.`
          : 'The crowd still chants your name. Run it back and take the cup.',
    ];
    const prompt = won && isFinal ? 'Press SPACE to play again' : won ? 'Press SPACE for the next round' : 'Press SPACE to try again';
    drawPanel(title, lines, prompt, accent);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, extras) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, extras);
      return;
    }
    drawField(state, extras);
    drawHud(state, extras);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The ball waits for no one — except now.', 'SPACE / P to resume  •  M to mute'], 'Press P to resume', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      drawOver(state, extras);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
