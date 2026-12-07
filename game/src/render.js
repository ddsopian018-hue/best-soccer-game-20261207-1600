// Drawing only: match state in, pixels out. Everything is flat canvas
// shapes and system text — no images, no fonts to load, nothing over the
// network. The 1280x800 logical view scales to the window; the margin is
// filled with the backdrop colour.
import { COLORS, MAX_PLAYS, PITCH, TEAMS, VIEW } from './config.js';
import { PHASES } from './match.js';
import { clamp } from './random.js';

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const CHALK_FONT = '"Comic Sans MS", "Chalkboard SE", "Segoe Print", system-ui, sans-serif';

function font(size, weight = 700) {
  return `${weight} ${size}px ${FONT_STACK}`;
}

function chalkFont(size, weight = 700) {
  return `${weight} ${size}px ${CHALK_FONT}`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.ox = 0;
    this.oy = 0;
    this.resize();
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    this.canvas.width = w;
    this.canvas.height = h;
    this.scale = Math.min(w / VIEW.width, h / VIEW.height);
    this.ox = (w - VIEW.width * this.scale) / 2;
    this.oy = (h - VIEW.height * this.scale) / 2;
  }

  draw(match, input, ui) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0e13';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.ox, this.oy);
    this.drawCrowd(match);
    this.drawPitch();
    if (match.phase === PHASES.PLAN) this.drawBoardTint();
    this.drawPlannedArrows(match);
    this.drawPlayers(match);
    this.drawBall(match);
    this.drawHud(match);
    if (match.phase === PHASES.TITLE) this.drawTitle(match);
    if (match.phase === PHASES.PLAN) this.drawPlanHelp(match, ui);
    if (match.phase === PHASES.GOAL) this.drawGoalBanner(match);
    if (match.phase === PHASES.FULLTIME) this.drawFullTime(match);
  }

  text(value, x, y, size, color, align = 'left', weight = 700, chalk = false) {
    const ctx = this.ctx;
    ctx.font = chalk ? chalkFont(size, weight) : font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  // ---- stands ----

  drawCrowd(match) {
    const ctx = this.ctx;
    ctx.fillStyle = '#141a22';
    ctx.fillRect(0, 0, VIEW.width, PITCH.y - 14);
    ctx.fillRect(0, PITCH.y1 + 14, VIEW.width, VIEW.height - PITCH.y1 - 14);
    ctx.fillStyle = '#1d2632';
    ctx.fillRect(0, PITCH.y - 14, VIEW.width, 6);
    ctx.fillRect(0, PITCH.y1 + 8, VIEW.width, 6);
    for (const dot of match.crowd.dots) {
      const jump = match.crowd.jump(dot);
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- pitch ----

  drawPitch() {
    const ctx = this.ctx;
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10 + 1, PITCH.height);
    }
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.cx, PITCH.y);
    ctx.lineTo(PITCH.cx, PITCH.y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.line;
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x1;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH.cy - 165, 150, 330);
      ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH.cy - 92, 62, 184);
      // Penalty spot and corner arcs.
      ctx.beginPath();
      ctx.arc(gx + dir * 105, PITCH.cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawGoals();
  }

  drawGoals() {
    const ctx = this.ctx;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x1;
      const dir = side === 0 ? -1 : 1;
      // Net: cross-hatched box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), PITCH.cy - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + dir * ((i * PITCH.goalDepth) / 4), PITCH.cy - PITCH.goalHalf);
        ctx.lineTo(gx + dir * ((i * PITCH.goalDepth) / 4), PITCH.cy + PITCH.goalHalf);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, PITCH.cy - PITCH.goalHalf);
      ctx.lineTo(gx + dir * PITCH.goalDepth, PITCH.cy - PITCH.goalHalf);
      ctx.lineTo(gx + dir * PITCH.goalDepth, PITCH.cy + PITCH.goalHalf);
      ctx.lineTo(gx, PITCH.cy + PITCH.goalHalf);
      ctx.stroke();
    }
  }

  // ---- the chalkboard ----

  drawBoardTint() {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.board;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.strokeStyle = COLORS.boardEdge;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(PITCH.x + 6, PITCH.y + 6, PITCH.width - 12, PITCH.height - 12);
    ctx.setLineDash([]);
    this.text('CHALKBOARD — DRAW THE MOVE', PITCH.cx, PITCH.y + 34, 20, COLORS.chalk, 'center', 800, true);
  }

  drawArrow(points, color, width, dashed) {
    const ctx = this.ctx;
    if (points.length < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([12, 9]);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Arrowhead at the end, along the last segment.
    const a = points[points.length - 2];
    const b = points[points.length - 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - ux * 18 - uy * 9, b.y - uy * 18 + ux * 9);
    ctx.lineTo(b.x - ux * 18 + uy * 9, b.y - uy * 18 - ux * 9);
    ctx.closePath();
    ctx.fill();
  }

  drawPlannedArrows(match) {
    // Committed plays first, then the arrow still being drawn.
    for (const play of match.plan.plays) {
      const color = play.kind === 'pass' ? COLORS.accent : COLORS.chalk;
      this.drawArrow(play.points, color, play.kind === 'pass' ? 5 : 4, play.kind === 'run');
      // Chalk dots on every waypoint, so a run reads even where arrows cross.
      if (play.kind === 'run') {
        this.ctx.fillStyle = COLORS.chalk;
        for (const pt of play.points) {
          this.ctx.beginPath();
          this.ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
      const end = play.points[play.points.length - 1];
      this.text(play.kind === 'pass' ? 'PASS' : 'RUN', end.x, end.y - 12, 13, color, 'center', 800, true);
    }
    if (match.stroke && match.stroke.points.length >= 2) {
      const color = match.stroke.player.hasBall ? COLORS.accent : COLORS.chalk;
      this.drawArrow(match.stroke.points, color, 4, true);
    }
  }

  // ---- players and ball ----

  drawPlayers(match) {
    const ctx = this.ctx;
    const ctrl = match.phase === PHASES.PLAY ? match.controlled : null;
    // Chalk X / O markers under every player while planning.
    if (match.phase === PHASES.PLAN) {
      for (const p of match.players) {
        this.text(TEAMS[p.team].marker, p.x, p.y + 30, 15, COLORS.chalkDim, 'center', 800, true);
      }
    }
    for (const p of match.players) {
      const team = TEAMS[p.team];
      if (p.tired) ctx.globalAlpha = 0.72;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body.
      ctx.fillStyle = team.kit;
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.faceX * 14, p.y + p.faceY * 14);
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = team.trim;
      ctx.font = font(12, 800);
      ctx.textAlign = 'center';
      ctx.fillText(String(p.slot + 1), p.x, p.y + 4);
      ctx.globalAlpha = 1;
      // Controlled ring + stamina bar.
      if (ctrl && p.id === ctrl.id) {
        ctx.strokeStyle = COLORS.accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        const w = 40;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - w / 2, p.y + 22, w, 6);
        ctx.fillStyle = p.stamina > 30 ? '#38bdf8' : '#ef4444';
        ctx.fillRect(p.x - w / 2, p.y + 22, (w * p.stamina) / 100, 6);
      }
      // Selected player while drawing.
      if (match.selectedId === p.id && match.phase === PHASES.PLAN) {
        ctx.strokeStyle = COLORS.accent;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  drawBall(match) {
    const ctx = this.ctx;
    const b = match.ball;
    // Shadow stays on the turf; the ball itself climbs with z.
    const shadowScale = clamp(1 - b.z / 260, 0.45, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z * 0.85;
    // Speed streak while it travels.
    if (b.loose && b.speed > 240) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / b.speed) * 26, by - (b.vy / b.speed) * 26);
      ctx.lineTo(b.x, by);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#10151c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#10151c';
    ctx.beginPath();
    ctx.arc(b.x - 2, by - 2, 2.4, 0, Math.PI * 2);
    ctx.arc(b.x + 3.5, by + 2.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- HUD, banners, screens ----

  drawHud(match) {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.hud;
    ctx.fillRect(0, 0, VIEW.width, 104);
    ctx.fillStyle = '#232c38';
    ctx.fillRect(0, 104, VIEW.width, 4);
    this.text('CHALKBOARD CUP', 28, 44, 26, COLORS.hudText, 'left', 900);
    this.text('plan the move · play the move', 28, 74, 14, 'rgba(245,242,227,0.6)', 'left', 600);
    // Score, centre.
    const score = `${TEAMS[0].short}  ${match.score[0]}  —  ${match.score[1]}  ${TEAMS[1].short}`;
    this.text(score, VIEW.width / 2, 52, 34, COLORS.hudText, 'center', 900);
    const mins = Math.floor(match.clock / 60);
    const secs = Math.floor(match.clock % 60);
    const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.text(clock, VIEW.width / 2, 88, 22, COLORS.accent, 'center', 800);
    // Phase badge + plays left, right.
    const phaseLabel = { title: 'KICK OFF', plan: '✎ PLAN', play: '▶ PLAY', goal: 'GOAL!', kickoff: 'KICK OFF', fulltime: 'FULL TIME' }[match.phase];
    this.text(phaseLabel, VIEW.width - 28, 44, 22, COLORS.accent, 'right', 900);
    if (match.phase === PHASES.PLAN) {
      let pips = '';
      for (let i = 0; i < MAX_PLAYS; i += 1) pips += i < match.plan.count ? '●' : '○';
      this.text(`plays ${pips}`, VIEW.width - 28, 74, 15, COLORS.hudText, 'right', 700);
    } else if (match.phase === PHASES.PLAY) {
      this.text(`move ends in ${Math.max(0, match.playTimer).toFixed(0)}s`, VIEW.width - 28, 74, 15, COLORS.hudText, 'right', 700);
    }
  }

  drawPlanHelp(match, ui) {
    const ctx = this.ctx;
    // The help line sits above the buttons, not on their row: centred text
    // across the full width runs straight through the PLAY button.
    const y = VIEW.height - 82;
    this.text('Click a teammate, drag to draw their run  ·  click the ball carrier, drag to draw a pass  ·  up to 3 plays', VIEW.width / 2, y, 15, 'rgba(245,242,227,0.75)', 'center', 600);
    // Buttons: PLAY THE MOVE and CLEAR.
    const playBtn = { x: VIEW.width / 2 - 150, y: VIEW.height - 64, w: 190, h: 40 };
    const clearBtn = { x: VIEW.width / 2 + 60, y: VIEW.height - 64, w: 90, h: 40 };
    ui.playButton = playBtn;
    ui.clearButton = clearBtn;
    const hoverPlay = ui.hover && ui.hover.x >= playBtn.x && ui.hover.x <= playBtn.x + playBtn.w && ui.hover.y >= playBtn.y && ui.hover.y <= playBtn.y + playBtn.h;
    ctx.fillStyle = match.plan.empty ? '#3a4552' : (hoverPlay ? '#ffdf6b' : COLORS.accent);
    ctx.fillRect(playBtn.x, playBtn.y, playBtn.w, playBtn.h);
    ctx.fillStyle = '#10151c';
    ctx.font = font(17, 900);
    ctx.textAlign = 'center';
    ctx.fillText('▶  PLAY THE MOVE', playBtn.x + playBtn.w / 2, playBtn.y + 26);
    ctx.fillStyle = '#232c38';
    ctx.fillRect(clearBtn.x, clearBtn.y, clearBtn.w, clearBtn.h);
    ctx.strokeStyle = 'rgba(245,242,227,0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(clearBtn.x, clearBtn.y, clearBtn.w, clearBtn.h);
    ctx.fillStyle = COLORS.hudText;
    ctx.fillText('CLEAR', clearBtn.x + clearBtn.w / 2, clearBtn.y + 26);
  }

  drawGoalBanner(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,19,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.text('GOAL!', VIEW.width / 2, 330, 110, COLORS.accent, 'center', 900);
    this.text(match.goalText, VIEW.width / 2, 400, 34, '#ffffff', 'center', 800);
    this.text(`${TEAMS[0].short} ${match.score[0]} — ${match.score[1]} ${TEAMS[1].short}`, VIEW.width / 2, 448, 26, '#ffffff', 'center', 700);
  }

  drawTitle(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,19,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.text('CHALKBOARD CUP', VIEW.width / 2, 250, 64, COLORS.chalk, 'center', 900, true);
    this.text('plan-then-execute tactical soccer · 7v7 · 2:00', VIEW.width / 2, 300, 22, COLORS.accent, 'center', 700);
    this.text('Freeze the match. Draw up to 3 called plays on the chalkboard —', VIEW.width / 2, 380, 19, '#ffffff', 'center', 600);
    this.text('runs in chalk, passes in gold. Then play the move live for 8 seconds.', VIEW.width / 2, 408, 19, '#ffffff', 'center', 600);
    this.text('Steer the carrier with WASD / arrows · SPACE shoot · X pass · SHIFT sprint · C tackle', VIEW.width / 2, 452, 17, 'rgba(255,255,255,0.75)', 'center', 600);
    this.text('Click or press ENTER to kick off', VIEW.width / 2, 520, 22, COLORS.accent, 'center', 800, true);
  }

  drawFullTime(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,19,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.text('FULL TIME', VIEW.width / 2, 300, 64, COLORS.chalk, 'center', 900, true);
    this.text(`${TEAMS[0].name}  ${match.score[0]}  —  ${match.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 372, 34, '#ffffff', 'center', 900);
    const result = match.score[0] > match.score[1]
      ? 'CHALK win the cup — the board beats the chase.'
      : match.score[0] < match.score[1]
        ? 'SLATE take it — redraw the plan and go again.'
        : 'Level after 2:00 — a draw, settled on the board.';
    this.text(result, VIEW.width / 2, 424, 20, COLORS.accent, 'center', 700);
    this.text('Press R to play again', VIEW.width / 2, 492, 20, '#ffffff', 'center', 700);
  }
}
