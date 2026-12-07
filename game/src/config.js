// Chalkboard Cup — the pitch, the teams and the numbers every other file
// shares. One place for every constant, so a tune is one edit, not a hunt.
export const VIEW = { width: 1280, height: 800 };

export const PITCH = {
  x: 90, y: 150, width: 1100, height: 560,
  get x1() { return this.x + this.width; },
  get y1() { return this.y + this.height; },
  get cx() { return this.x + this.width / 2; },
  get cy() { return this.y + this.height / 2; },
  goalHalf: 62,
  goalDepth: 30,
};

export const MATCH_SECONDS = 120; // a full match is two minutes of play time
export const PLAY_BURST_SECONDS = 8; // one real-time execution after each plan
export const MAX_PLAYS = 3; // called plays you may draw per plan phase
export const GOAL_CELEBRATE_SECONDS = 2.6;
export const KICKOFF_SECONDS = 1.2;

export const TEAMS = [
  {
    name: 'CHALK', short: 'CHK', attack: 1, // attacks the right-hand goal
    kit: '#f4f1e4', trim: '#20242c', socks: '#20242c', marker: 'X',
  },
  {
    name: 'SLATE', short: 'SLT', attack: -1, // attacks the left-hand goal
    kit: '#3f6ea8', trim: '#e8eef6', socks: '#e8eef6', marker: 'O',
  },
];

export const FORMATION = [
  // role, home x (0..1 across the pitch, from own goal), home y (0..1 down it)
  { role: 'GK', fx: 0.04, fy: 0.50 },
  { role: 'DF', fx: 0.22, fy: 0.26 },
  { role: 'DF', fx: 0.22, fy: 0.74 },
  { role: 'MF', fx: 0.46, fy: 0.30 },
  { role: 'MF', fx: 0.46, fy: 0.70 },
  { role: 'FW', fx: 0.68, fy: 0.38 },
  { role: 'FW', fx: 0.68, fy: 0.62 },
];

export const SPEEDS = {
  walk: 118, jog: 168, sprint: 238, keeper: 205, ballRoll: 0.86,
};
export const STAMINA = { max: 100, sprintDrain: 26, recover: 15, tiredAt: 22 };
export const BALL = { radius: 9, friction: 0.9, bounce: 0.45, gravity: 1500 };
export const GOAL_BAR_HEIGHT = 26; // a ball higher than this over the line flies over the bar
export const SHOT = { minPower: 420, maxPower: 880, lift: 200 };
export const PASS = { speed: 520, lead: 0.55 };

export const COLORS = {
  grassA: '#2f7d3a', grassB: '#2a7034', line: 'rgba(255,255,255,0.92)',
  chalk: '#f5f2e3', chalkDim: 'rgba(245,242,227,0.55)',
  board: 'rgba(18,24,30,0.88)', boardEdge: '#f5f2e3',
  hud: '#10151c', hudText: '#f5f2e3', accent: '#ffd94d',
  crowdA: '#e2574c', crowdB: '#4c8de2', crowdC: '#f2c14e', crowdD: '#7bc96f',
};
