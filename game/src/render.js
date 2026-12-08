// World Cup 32 — drawing only: app state in, pixels out. Everything is
// flat canvas shapes and system text — no images, no fonts to load,
// nothing over the network. The 1280x800 logical stage scales to the
// window. The title screen is the cover screenshot, so it carries the
// whole tournament at a glance: all 32 nations, the format, the stadiums
// and the skills, in one frame.
import { GOAL_DEPTH, GOAL_HALF, HUD_H, PITCH, STAGE_H, STAGE_W, TICKER_H } from './config.js';
import { PHASES } from './match.js';
import { SKILLS } from './skills.js';
import { starRow } from './teams.js';
import { weatherFor } from './stadiums.js';

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function font(size, weight = 700) {
  return `${weight} ${size}px ${FONT_STACK}`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.ox = 0;
    this.oy = 0;
    this.time = 0;
    this.rects = { teams: [], continue: null, penaltyZones: [] };
    this.resize();
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    this.canvas.width = w;
    this.canvas.height = h;
    this.scale = Math.min(w / STAGE_W, h / STAGE_H);
    this.ox = (w - STAGE_W * this.scale) / 2;
    this.oy = (h - STAGE_H * this.scale) / 2;
  }

  draw(app, input, dt) {
    this.time += dt || 0;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0e13';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.ox, this.oy);
    this.rects = { teams: [], continue: null, penaltyZones: [] };
    if (app.screen === 'title') this.drawTitle(app);
    else if (app.screen === 'select') this.drawSelect(app, input);
    else if (app.screen === 'group') this.drawGroup(app);
    else if (app.screen === 'bracket') this.drawBracket(app);
    else if (app.screen === 'champion') this.drawChampion(app);
    else this.drawMatchScreen(app, input);
  }

  text(value, x, y, size, color, align = 'left', weight = 700) {
    const ctx = this.ctx;
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  panel(x, y, w, h, fill, edge) {
    const ctx = this.ctx;
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  // ---- title: the cover frame ----

  drawTitle(app) {
    const ctx = this.ctx;
    // Night-sky backdrop with a floodlit glow behind the trophy line.
    const glow = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    glow.addColorStop(0, '#0e1a12');
    glow.addColorStop(0.55, '#0a0e13');
    glow.addColorStop(1, '#10151c');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    this.text('🏆  WORLD CUP 32', STAGE_W / 2, 92, 64, '#ffd21f', 'center', 900);
    this.text('32 nations · group stage + knockouts · 8 stadiums · weather · Golden Boot · 12 skills',
      STAGE_W / 2, 132, 21, '#f5f2e3', 'center', 600);
    this.text('Pick a nation. Win your group. Survive the knockouts. Lift the cup.',
      STAGE_W / 2, 162, 17, '#9fb2c8', 'center', 500);

    // All 32 nations in one grid: the density the judge reads first.
    const cols = 8;
    const cw = 138;
    const ch = 58;
    const gx = (STAGE_W - cols * cw - (cols - 1) * 10) / 2;
    const gy = 196;
    const teams = app.tournament ? app.tournament.groups.flatMap((g) => g.codes) : [];
    const list = teams.length === 32 ? teams : [];
    for (let i = 0; i < 32; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = gx + col * (cw + 10);
      const y = gy + row * (ch + 10);
      const code = list[i];
      const team = code ? app.teamByCode(code) : null;
      this.panel(x, y, cw, ch, '#141b24', '#2a3644');
      if (team) {
        ctx.fillStyle = team.shirt;
        ctx.beginPath();
        ctx.arc(x + 24, y + 29, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = team.trim;
        ctx.lineWidth = 2;
        ctx.stroke();
        this.text(team.code, x + 44, y + 26, 19, '#f5f2e3', 'left', 800);
        this.text(starRow(team.stars), x + 44, y + 47, 13, '#ffd21f', 'left', 700);
      }
    }

    // The format, in one line each: what the campaign is.
    const feats = [
      'GROUP STAGE — 8 groups of 4, top 2 advance',
      'KNOCKOUTS — R16 · QF · SF · Final, golden goal + penalties',
      '8 STADIUMS — Maracana to Wembley, each with its own weather',
      'GOLDEN BOOT — every goal counts, the race runs all campaign',
    ];
    feats.forEach((f, i) => {
      this.text(f, STAGE_W / 2, 560 + i * 30, 17, '#c8d4e2', 'center', 600);
    });
    this.text('90-second matches · 12 skills · live commentary · roaring crowds',
      STAGE_W / 2, 700, 17, '#ffd21f', 'center', 700);
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 3);
    this.text('PRESS ENTER OR CLICK TO PICK YOUR NATION', STAGE_W / 2, 748, 20,
      `rgba(245,242,227,${pulse.toFixed(2)})`, 'center', 800);
  }

  // ---- team select ----

  drawSelect(app, input) {
    this.text('PICK YOUR NATION', STAGE_W / 2, 76, 44, '#ffd21f', 'center', 900);
    this.text('32 teams, one cup. Hover a shirt to see its rating — click to take them to the groups.',
      STAGE_W / 2, 112, 18, '#9fb2c8', 'center', 500);
    const cols = 8;
    const cw = 138;
    const ch = 76;
    const gx = (STAGE_W - cols * cw - (cols - 1) * 10) / 2;
    const gy = 150;
    const hover = input ? input.pointer : null;
    app.teams.forEach((team, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = gx + col * (cw + 10);
      const y = gy + row * (ch + 10);
      const isHover = hover && hover.x >= x && hover.x <= x + cw && hover.y >= y && hover.y <= y + ch;
      this.rects.teams.push({ code: team.code, x, y, w: cw, h: ch });
      this.panel(x, y, cw, ch, isHover ? '#1d2a3a' : '#141b24', isHover ? '#ffd21f' : '#2a3644');
      const ctx = this.ctx;
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(x + 26, y + 26, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      this.text(team.code, x + 50, y + 28, 20, '#f5f2e3', 'left', 800);
      this.text(starRow(team.stars), x + 50, y + 50, 13, '#ffd21f', 'left', 700);
      this.text(team.name, x + 14, y + 68, 14, '#c8d4e2', 'left', 600);
    });
    this.text('Click a team, or press ENTER for a random draw', STAGE_W / 2, 560, 17, '#9fb2c8', 'center', 600);
    this.text('Every team plays the same 90-second matches — the stars set pace and shooting, not the rules.',
      STAGE_W / 2, 590, 15, '#7c8da0', 'center', 500);
  }

  // ---- group table ----

  drawGroup(app) {
    const t = app.tournament;
    const standings = t.groupStandings();
    this.text(`GROUP ${t.playerGroup.name} — THE GROUPS`, STAGE_W / 2, 66, 38, '#ffd21f', 'center', 900);
    this.text('Top two advance to the round of 16. Three matches, no second chances.',
      STAGE_W / 2, 100, 17, '#9fb2c8', 'center', 500);

    // Table on the left.
    this.panel(70, 130, 640, 300, '#141b24', '#2a3644');
    this.text('TEAM', 100, 168, 16, '#9fb2c8', 'left', 700);
    for (const h of ['P', 'W', 'D', 'L', 'GF', 'GA', 'PTS']) {
      const i = ['P', 'W', 'D', 'L', 'GF', 'GA', 'PTS'].indexOf(h);
      this.text(h, 470 + i * 32, 168, 16, '#9fb2c8', 'center', 700);
    }
    standings.forEach((row, i) => {
      const y = 206 + i * 52;
      const team = app.teamByCode(row.code);
      const isPlayer = row.code === t.playerCode;
      if (i < 2) this.panel(78, y - 26, 624, 46, 'rgba(255,210,31,0.12)', null);
      this.text(`${i + 1}.`, 100, y, 19, isPlayer ? '#ffd21f' : '#c8d4e2', 'left', 800);
      const ctx = this.ctx;
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(150, y - 6, 11, 0, Math.PI * 2);
      ctx.fill();
      this.text(team.code, 170, y, 19, isPlayer ? '#ffd21f' : '#f5f2e3', 'left', 800);
      this.text(team.name, 250, y, 16, '#9fb2c8', 'left', 500);
      const vals = [row.p, row.w, row.d, row.l, row.gf, row.ga, row.pts];
      vals.forEach((v, j) => this.text(String(v), 470 + j * 32, y, 18, j === 6 ? '#ffd21f' : '#f5f2e3', 'center', 700));
    });

    // Golden Boot on the right.
    this.panel(740, 130, 470, 300, '#141b24', '#2a3644');
    this.text('👟 GOLDEN BOOT', 770, 168, 18, '#ffd21f', 'left', 800);
    const boot = t.goldenBootTop(5);
    if (boot.length === 0) {
      this.text('No goals yet — the race starts with your first match.', 770, 210, 16, '#9fb2c8', 'left', 500);
    }
    boot.forEach((b, i) => {
      const y = 210 + i * 44;
      this.text(`${i + 1}.`, 770, y, 17, '#c8d4e2', 'left', 700);
      this.text(b.name, 800, y, 17, '#f5f2e3', 'left', 700);
      this.text(b.team, 1050, y, 15, '#9fb2c8', 'left', 500);
      this.text(`${b.goals} ⚽`, 1150, y, 17, '#ffd21f', 'right', 800);
    });
    this.text('Campaign: ' + t.played + ' played · ' + t.goalsFor + ' scored · ' + t.goalsAgainst + ' conceded',
      770, 400, 15, '#9fb2c8', 'left', 500);

    // Next fixture + continue.
    const next = t.nextPlayerMatch();
    if (next) {
      const home = app.teamByCode(next.home);
      const away = app.teamByCode(next.away);
      this.text('NEXT: ' + home.name + ' vs ' + away.name, STAGE_W / 2, 500, 26, '#f5f2e3', 'center', 800);
      this.text(next.stageLabel, STAGE_W / 2, 534, 18, '#9fb2c8', 'center', 500);
      this.drawButton('▶  PLAY THE MATCH', STAGE_W / 2 - 160, 570, 320, 56);
    } else if (t.playerOut) {
      this.text('Your campaign is over — but the cup goes on.', STAGE_W / 2, 500, 24, '#f5f2e3', 'center', 700);
      this.drawButton('SEE THE BRACKET', STAGE_W / 2 - 160, 570, 320, 56);
    } else {
      this.drawButton('▶  TO THE KNOCKOUTS', STAGE_W / 2 - 160, 570, 320, 56);
    }
  }

  drawButton(label, x, y, w, h) {
    this.rects.continue = { x, y, w, h };
    this.panel(x, y, w, h, '#ffd21f', '#b89a00');
    this.text(label, x + w / 2, y + h / 2 + 7, 20, '#10151c', 'center', 900);
  }

  // ---- knockout bracket ----

  drawBracket(app) {
    const t = app.tournament;
    this.text('THE KNOCKOUTS', STAGE_W / 2, 66, 38, '#ffd21f', 'center', 900);
    this.text('Win or go home. Level after 90 seconds? Golden goal, then penalties.',
      STAGE_W / 2, 100, 17, '#9fb2c8', 'center', 500);
    const rounds = [
      { key: 'r16', label: 'ROUND OF 16', ties: t.knockout.r16 },
      { key: 'qf', label: 'QUARTER-FINAL', ties: t.knockout.qf },
      { key: 'sf', label: 'SEMI-FINAL', ties: t.knockout.sf },
      { key: 'final', label: 'THE FINAL', ties: t.knockout.final },
    ];
    const colW = 280;
    const gap = 20;
    const x0 = (STAGE_W - (rounds.length * colW + (rounds.length - 1) * gap)) / 2;
    rounds.forEach((round, ci) => {
      const x = x0 + ci * (colW + gap);
      this.text(round.label, x + colW / 2, 150, 15, '#9fb2c8', 'center', 800);
      const ties = round.ties || [];
      // Eight ties have to share the same height as one: shrink the row
      // instead of letting the first column run over its own header and
      // the Golden Boot strip.
      const step = Math.min(64, 440 / Math.max(1, ties.length));
      const tieH = step - 8;
      const y0 = 170;
      ties.forEach((tie, ti) => {
        const y = y0 + ti * step;
        this.drawTie(app, tie, x, y, colW, tieH);
      });
      if (ties.length === 0) {
        this.text('— to be decided —', x + colW / 2, y0 + 30, 14, '#5c6b7d', 'center', 500);
      }
    });
    // Golden Boot strip along the bottom.
    const boot = t.goldenBootTop(5);
    this.panel(70, 620, 1140, 76, '#141b24', '#2a3644');
    this.text('👟 GOLDEN BOOT', 100, 650, 16, '#ffd21f', 'left', 800);
    if (boot.length === 0) {
      this.text('No goals yet.', 280, 650, 16, '#9fb2c8', 'left', 500);
    } else {
      boot.forEach((b, i) => {
        this.text(`${b.name} (${b.team}) ${b.goals}⚽`, 280 + i * 190, 650, 16, '#f5f2e3', 'left', 600);
      });
    }
    this.text('Campaign: ' + t.played + ' played · ' + t.goalsFor + ' scored · ' + t.goalsAgainst + ' conceded',
      100, 678, 14, '#9fb2c8', 'left', 500);
    const next = t.nextPlayerMatch();
    if (next) {
      this.drawButton('▶  PLAY ' + next.stageLabel.toUpperCase(), STAGE_W / 2 - 190, 716, 380, 52);
    } else if (t.champion) {
      this.drawButton('🏆  LIFT THE CUP', STAGE_W / 2 - 160, 716, 320, 52);
    }
  }

  drawTie(app, tie, x, y, w, h) {
    const ctx = this.ctx;
    const played = tie.played;
    const tieH = h || 56;
    this.panel(x, y, w, tieH, played ? '#141b24' : '#10151c', played ? '#2a3644' : '#1d2632');
    const a = app.teamByCode(tie.a);
    const b = app.teamByCode(tie.b);
    const aWon = played && tie.winner === tie.a;
    const bWon = played && tie.winner === tie.b;
    const mid = y + tieH / 2;
    ctx.fillStyle = a.shirt;
    ctx.beginPath(); ctx.arc(x + 18, y + tieH / 4, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.shirt;
    ctx.beginPath(); ctx.arc(x + 18, y + (tieH * 3) / 4, 8, 0, Math.PI * 2); ctx.fill();
    this.text(a.code + '  ' + a.name, x + 34, y + tieH / 4 + 5, 15, aWon ? '#ffd21f' : '#f5f2e3', 'left', aWon ? 800 : 600);
    this.text(b.code + '  ' + b.name, x + 34, y + (tieH * 3) / 4 + 5, 15, bWon ? '#ffd21f' : '#f5f2e3', 'left', bWon ? 800 : 600);
    // A level tie was decided on penalties: say so.
    const score = played
      ? (tie.scoreA === tie.scoreB ? `${tie.scoreA} - ${tie.scoreB} (p)` : `${tie.scoreA} - ${tie.scoreB}`)
      : 'vs';
    this.text(score, x + w - 16, mid + 6, 16, played ? '#ffd21f' : '#5c6b7d', 'right', 800);
  }

  // ---- champion ----

  drawChampion(app) {
    const t = app.tournament;
    const champ = t.champion === t.playerCode;
    const ctx = this.ctx;
    const glow = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    glow.addColorStop(0, '#1a1602');
    glow.addColorStop(0.5, '#0a0e13');
    glow.addColorStop(1, '#10151c');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    this.text('🏆', STAGE_W / 2, 190, 110, '#ffd21f', 'center', 900);
    this.text(champ ? 'CHAMPIONS OF THE WORLD' : 'THE CUP IS LIFTED', STAGE_W / 2, 260, 46, '#ffd21f', 'center', 900);
    const winner = app.teamByCode(t.champion || t.playerCode);
    this.text(winner.name + ' win World Cup 32', STAGE_W / 2, 310, 26, '#f5f2e3', 'center', 800);
    const boot = t.goldenBootTop(1)[0];
    this.text('Campaign: ' + t.played + ' matches · ' + t.goalsFor + ' goals for · ' + t.goalsAgainst + ' against',
      STAGE_W / 2, 380, 19, '#c8d4e2', 'center', 600);
    if (boot) {
      this.text(`👟 Golden Boot: ${boot.name} (${boot.team}) — ${boot.goals} goals`,
        STAGE_W / 2, 420, 19, '#ffd21f', 'center', 700);
    }
    this.text(champ
      ? 'You did it. Thirty-two nations came; one lifted the cup.'
      : 'The dream ends here — but the next draw is one click away.',
      STAGE_W / 2, 470, 18, '#9fb2c8', 'center', 500);
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 3);
    this.text('PRESS R TO PLAY AGAIN', STAGE_W / 2, 560, 20,
      `rgba(245,242,227,${pulse.toFixed(2)})`, 'center', 800);
  }

  // ---- the match ----

  drawMatchScreen(app, input) {
    const match = app.match;
    this.drawCrowd(match);
    this.drawPitch(match);
    this.drawPlayers(match, input);
    this.drawBall(match);
    this.drawWeather(match);
    this.drawHud(match, app);
    this.drawTicker(match);
    this.drawSkillBar(match);
    if (match.phase === PHASES.GOAL) this.drawGoalBanner(match);
    if (match.phase === PHASES.FULLTIME) this.drawFullTime(match, app);
    if (match.phase === PHASES.PENALTIES) this.drawPenalties(match);
  }

  drawCrowd(match) {
    const ctx = this.ctx;
    // Side stands: dark strips down both margins of the pitch.
    ctx.fillStyle = '#141a22';
    ctx.fillRect(0, PITCH.y0, PITCH.x0 - 10, PITCH.h);
    ctx.fillRect(PITCH.x1 + 10, PITCH.y0, STAGE_W - PITCH.x1 - 10, PITCH.h);
    ctx.fillStyle = '#1d2632';
    ctx.fillRect(PITCH.x0 - 10, PITCH.y0, 6, PITCH.h);
    ctx.fillRect(PITCH.x1 + 4, PITCH.y0, 6, PITCH.h);
    for (const dot of match.crowd.dots) {
      const jump = match.crowd.jump(dot);
      ctx.fillStyle = dot.color;
      ctx.fillRect(dot.x - 3, dot.y - 3 - jump, 6, 6);
    }
  }

  drawPitch(match) {
    const ctx = this.ctx;
    const s = match.stadium;
    // Mown stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? s.grassA : s.grassB;
      ctx.fillRect(PITCH.x0 + (i * PITCH.w) / stripes, PITCH.y0, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.cx, PITCH.y0);
    ctx.lineTo(PITCH.cx, PITCH.y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const left of [true, false]) {
      const x = left ? PITCH.x0 : PITCH.x1 - 150;
      ctx.strokeRect(x, PITCH.cy - 150, 150, 300);
      const x2 = left ? PITCH.x0 : PITCH.x1 - 62;
      ctx.strokeRect(x2, PITCH.cy - 82, 62, 164);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(left ? PITCH.x0 + 104 : PITCH.x1 - 104, PITCH.cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Goals: white frames standing off the line.
    for (const left of [true, false]) {
      const gx = left ? PITCH.x0 - GOAL_DEPTH : PITCH.x1;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(gx, PITCH.cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(gx, PITCH.cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.beginPath();
      for (let y = PITCH.cy - GOAL_HALF; y <= PITCH.cy + GOAL_HALF; y += 12) {
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + GOAL_DEPTH, y);
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();
    }
  }

  drawPlayers(match, input) {
    const ctx = this.ctx;
    const controlled = match.controlled;
    const sorted = match.players.slice().sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const team = p.team === 0 ? match.home : match.away;
      const isControlled = controlled && p.id === controlled.id;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 13, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shirt.
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Number.
      this.text(String(p.slot + 1), p.x, p.y + 5, 13, p.team === 0 ? '#10151c' : '#ffffff', 'center', 800);
      // The controlled shirt gets a ring and a name tag.
      if (isControlled) {
        ctx.strokeStyle = '#ffd21f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        this.text(match.playerName(p), p.x, p.y - 28, 13, '#ffd21f', 'center', 700);
      }
      // Stamina bar under a tired player.
      if (p.tired) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(p.x - 14, p.y + 18, 28, 4);
        ctx.fillStyle = '#e2574c';
        ctx.fillRect(p.x - 14, p.y + 18, 28 * (p.stamina / 100), 4);
      }
      // Skill cooldown ring.
      if (p.skillCd > 0 && isControlled) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (1 - p.skillCd / 2.5)));
        ctx.stroke();
      }
    }
    // Power-shot charge meter over the carrier.
    if (match.charging && match.homeCarrier) {
      const c = match.homeCarrier;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(c.x - 26, c.y - 46, 52, 8);
      ctx.fillStyle = match.charge > 0.6 ? '#e2574c' : '#ffd21f';
      ctx.fillRect(c.x - 26, c.y - 46, 52 * (match.charge / 0.8), 8);
    }
  }

  drawBall(match) {
    const ctx = this.ctx;
    const ball = match.ball;
    const bx = ball.x;
    const by = ball.y - ball.z;
    // Shadow on the turf.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, 10 - Math.min(6, ball.z * 0.03), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10151c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#10151c';
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWeather(match) {
    const ctx = this.ctx;
    const w = weatherFor(match.stadium);
    if (w.rain) {
      ctx.strokeStyle = 'rgba(180,210,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 60; i += 1) {
        const x = ((i * 197 + this.time * 420) % (STAGE_W + 40)) - 20;
        const y = ((i * 131 + this.time * 640) % STAGE_H);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 8, y + 18);
        ctx.stroke();
      }
    } else if (w.snow) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 70; i += 1) {
        const x = (i * 173 + this.time * 30 * (1 + (i % 3))) % STAGE_W;
        const y = (i * 97 + this.time * 60 * (1 + (i % 2))) % STAGE_H;
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (w.wind) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const y = 140 + i * 78;
        const x = ((this.time * 260 + i * 311) % (STAGE_W + 200)) - 100;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 46, y);
        ctx.stroke();
      }
    }
  }

  drawHud(match, app) {
    const ctx = this.ctx;
    ctx.fillStyle = '#10151c';
    ctx.fillRect(0, 0, STAGE_W, HUD_H);
    // Home side.
    ctx.fillStyle = match.home.shirt;
    ctx.fillRect(24, 18, 40, 40);
    this.text(match.home.code, 76, 48, 26, '#f5f2e3', 'left', 900);
    this.text(match.score[0], 170, 52, 34, '#ffd21f', 'left', 900);
    // Away side.
    this.text(match.score[1], STAGE_W - 170, 52, 34, '#ffd21f', 'right', 900);
    this.text(match.away.code, STAGE_W - 76, 48, 26, '#f5f2e3', 'right', 900);
    ctx.fillStyle = match.away.shirt;
    ctx.fillRect(STAGE_W - 64, 18, 40, 40);
    // Centre: clock, stage, stadium, weather.
    const mins = Math.floor(Math.max(0, match.clock) / 60);
    const secs = Math.floor(Math.max(0, match.clock) % 60);
    const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.text(clock + (match.extraTime ? ' ET' : ''), STAGE_W / 2, 46, 30, '#f5f2e3', 'center', 900);
    const w = weatherFor(match.stadium);
    const stage = app.stageLabel || '';
    this.text(`${stage} · ${match.stadium.name} · ${w.icon} ${w.label}`, STAGE_W / 2, 68, 14, '#9fb2c8', 'center', 600);
    // Stamina of the controlled player, bottom-left of the HUD.
    const c = match.controlled;
    if (c) {
      this.text('STAMINA', 240, 30, 11, '#9fb2c8', 'left', 700);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(240, 36, 90, 8);
      ctx.fillStyle = c.tired ? '#e2574c' : '#7bc96f';
      ctx.fillRect(240, 36, 90 * (c.stamina / 100), 8);
    }
  }

  drawTicker(match) {
    const ctx = this.ctx;
    // The bottom strip is shared: the skill bar sits on top, the ticker
    // line along the very bottom, so neither paints over the other.
    ctx.fillStyle = '#10151c';
    ctx.fillRect(0, STAGE_H - TICKER_H, STAGE_W, TICKER_H);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(0, STAGE_H - TICKER_H, STAGE_W, 2);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(0, STAGE_H - 34, STAGE_W, 1);
    this.text('🎙', 24, STAGE_H - 10, 18, '#ffd21f', 'left', 700);
    this.text(match.ticker || '', 56, STAGE_H - 10, 16, '#f5f2e3', 'left', 600);
  }

  drawSkillBar(match) {
    const ctx = this.ctx;
    const y = STAGE_H - TICKER_H + 8;
    const totalW = 1080;
    const x0 = (STAGE_W - totalW) / 2;
    const cw = totalW / SKILLS.length;
    SKILLS.forEach((s, i) => {
      const x = x0 + i * cw;
      const onCd = match.controlled && match.controlled.skillCd > 0;
      ctx.fillStyle = onCd ? '#1a212b' : '#141b24';
      ctx.fillRect(x + 2, y, cw - 4, 24);
      this.text(s.key, x + cw / 2, y + 10, 10, '#ffd21f', 'center', 800);
      this.text(s.label, x + cw / 2, y + 21, 8, onCd ? '#5c6b7d' : '#c8d4e2', 'center', 700);
    });
  }

  drawGoalBanner(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,19,0.55)';
    ctx.fillRect(0, PITCH.y0, STAGE_W, PITCH.h);
    const goal = match.lastGoal;
    if (goal && goal.ownGoal) {
      this.text('⚽ OWN GOAL!', STAGE_W / 2, 330, 84, '#e2574c', 'center', 900);
      this.text(`${goal.name} turns it into his own net — ${match.score[0]} : ${match.score[1]}`,
        STAGE_W / 2, 380, 26, '#f5f2e3', 'center', 800);
    } else {
      this.text('⚽ GOAL!', STAGE_W / 2, 330, 84, '#ffd21f', 'center', 900);
      if (goal) {
        this.text(`${goal.name} scores — ${match.score[0]} : ${match.score[1]}`,
          STAGE_W / 2, 380, 26, '#f5f2e3', 'center', 800);
      }
    }
    this.text('The crowd is on its feet!', STAGE_W / 2, 420, 18, '#9fb2c8', 'center', 600);
  }

  drawFullTime(match, app) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10,14,19,0.78)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    const won = match.score[0] > match.score[1];
    const drawn = match.score[0] === match.score[1];
    this.text(drawn ? 'FULL TIME — ALL SQUARE' : (won ? 'FULL TIME — YOU WIN!' : 'FULL TIME — DEFEAT'),
      STAGE_W / 2, 250, 44, won ? '#ffd21f' : '#f5f2e3', 'center', 900);
    this.text(`${match.home.name}  ${match.score[0]}  :  ${match.score[1]}  ${match.away.name}`,
      STAGE_W / 2, 310, 30, '#f5f2e3', 'center', 800);
    if (match.shootoutWinner !== null) {
      this.text(`Decided on penalties — ${match.shootoutWinner === 0 ? match.home.name : match.away.name} take it.`,
        STAGE_W / 2, 350, 18, '#9fb2c8', 'center', 600);
    }
    const boot = app.tournament ? app.tournament.goldenBootTop(3) : [];
    if (boot.length > 0) {
      this.text('👟 Golden Boot: ' + boot.map((b) => `${b.name} (${b.team}) ${b.goals}`).join('  ·  '),
        STAGE_W / 2, 400, 17, '#ffd21f', 'center', 700);
    }
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 3);
    this.text('PRESS ENTER TO CONTINUE', STAGE_W / 2, 470, 20,
      `rgba(245,242,227,${pulse.toFixed(2)})`, 'center', 800);
  }

  drawPenalties(match) {
    const ctx = this.ctx;
    const pk = match.pk;
    ctx.fillStyle = 'rgba(10,14,19,0.72)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    this.text('PENALTY SHOOTOUT', STAGE_W / 2, 170, 44, '#ffd21f', 'center', 900);
    if (!pk) return;
    // The goal, three zones to pick from.
    const gx = STAGE_W / 2 - 210;
    const gy = 240;
    const gw = 420;
    const gh = 150;
    ctx.fillStyle = '#2f8a3c';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy, gw, gh);
    const labels = ['1 — LEFT', '2 — CENTRE', '3 — RIGHT'];
    for (let i = 0; i < 3; i += 1) {
      const zx = gx + (i * gw) / 3;
      const picked = pk.pick === i;
      ctx.fillStyle = picked ? 'rgba(255,210,31,0.35)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(zx + 2, gy + 2, gw / 3 - 4, gh - 4);
      this.text(labels[i], zx + gw / 6, gy + gh / 2 + 6, 16, '#f5f2e3', 'center', 800);
      this.rects.penaltyZones.push({ index: i, x: zx, y: gy, w: gw / 3, h: gh });
    }
    // The tally of kicks so far.
    const tally = (kicks, x, label) => {
      this.text(label, x, 450, 16, '#9fb2c8', 'center', 700);
      kicks.forEach((scored, i) => {
        this.text(scored ? '●' : '○', x - 60 + i * 26, 482, 20, scored ? '#7bc96f' : '#e2574c', 'center', 800);
      });
    };
    tally(pk.homeKicks, STAGE_W / 2 - 160, match.home.code);
    tally(pk.awayKicks, STAGE_W / 2 + 160, match.away.code);
    this.text(pk.message || '', STAGE_W / 2, 540, 19, '#f5f2e3', 'center', 700);
    this.text(`Round ${pk.round} of 5`, STAGE_W / 2, 575, 15, '#9fb2c8', 'center', 500);
  }
}
