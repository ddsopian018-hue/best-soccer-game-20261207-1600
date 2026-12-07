// Street Cup — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// The pitch sits inside the crowd stands. Goals open beyond the left/right lines.
export const PITCH = { x0: 70, y0: 100, x1: 1210, y1: 620 };
export const GOAL = { top: 300, bottom: 420, depth: 30 };
export const CENTRE = { x: 640, y: 360 };

export const STEP = 1 / 60;
export const MATCH_SECONDS = 180; // 3-minute matches
export const OVERTIME_SECONDS = 60; // golden-goal overtime on a draw
export const CELEBRATE_SECONDS = 2.6;
export const KICKOFF_SECONDS = 1.2;

// 5v5: goalkeeper, two defenders, a midfielder, a striker. Home spots are for the
// team attacking right (+x); the other team mirrors them across the centre.
export const ROLES = ['GK', 'DF', 'DF', 'MF', 'ST'];
export const HOME = [
  { x: 112, y: 360 },
  { x: 300, y: 215 },
  { x: 300, y: 505 },
  { x: 520, y: 360 },
  { x: 760, y: 360 },
];

export const PLAYER = {
  radius: 14,
  speed: 252,
  sprintMul: 1.45,
  gkSpeed: 232,
  accel: 2600,
  staminaMax: 100,
  staminaDrain: 30, // per second of sprinting
  staminaRegen: 15, // per second while not sprinting
  staminaFloor: 20, // must recover past this before sprinting again
  tackleCooldown: 1.4,
  tackleLunge: 0.35,
  stealRadius: 24,
  stealTick: 1.0,
  stealChance: 0.25,
};

export const BALL = {
  radius: 9,
  rollDamp: 1.1, // exponential damping per second on the ground
  airDamp: 0.15,
  gravity: 900, // px/s^2 pulling the ball's height back down
  bounce: 0.45,
  passSpeed: 560,
  shotBase: 640,
  shotCharge: 320,
  maxCharge: 0.7, // seconds of holding shoot to reach full power
  catchSpeed: 950, // a goalkeeper catches anything slower than this
};

export const POWERUP = {
  firstAt: 18, // seconds into a match before the first pickup appears
  everyMin: 20,
  everyMax: 28,
  radius: 22,
  types: ['TURBO', 'POWER', 'WALL'],
  durations: { TURBO: 12, POWER: 15, WALL: 12 },
};

// The cup: quarter-final, semi-final, final. Original names only.
export const STAGES = [
  { name: 'QUARTER-FINAL', opponent: 'Harbor Dockers', short: 'DOCKERS', color: '#3b82f6', trim: '#dbeafe', speed: 0.94, aim: 42, react: 0.34 },
  { name: 'SEMI-FINAL', opponent: 'Neon Vipers', short: 'VIPERS', color: '#22c55e', trim: '#dcfce7', speed: 1.0, aim: 26, react: 0.27 },
  { name: 'THE FINAL', opponent: 'Crown Royals', short: 'ROYALS', color: '#a855f7', trim: '#f3e8ff', speed: 1.07, aim: 15, react: 0.2 },
];

export const DIFFICULTIES = [
  { name: 'AMATEUR', speed: 0.88, aim: 46, react: 0.4 },
  { name: 'PRO', speed: 1.0, aim: 28, react: 0.28 },
  { name: 'LEGEND', speed: 1.12, aim: 16, react: 0.18 },
];

export const HOME_TEAM = { name: 'Street Kings', short: 'KINGS', color: '#ef4444', trim: '#fecaca' };

export const PALETTE = {
  backdrop: '#0b1220',
  standTop: '#1e293b',
  standBottom: '#16202f',
  grassA: '#2fae4e',
  grassB: '#2a9c46',
  line: '#f8fafc',
  goalNet: '#e2e8f0',
  goalPost: '#f8fafc',
  ball: '#f8fafc',
  ballPatch: '#0f172a',
  panel: '#0f172a',
  panelEdge: '#334155',
  text: '#f1f5f9',
  muted: '#94a3b8',
  gold: '#fbbf24',
  clock: '#fbbf24',
  stamina: '#38bdf8',
  staminaBack: '#1e293b',
  confetti: ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best cup run is kept between visits (this browser only). */
export const BEST_KEY = 'street-cup.best-stage';
