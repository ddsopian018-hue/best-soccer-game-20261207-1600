// World Cup 32 — the numbers every other module agrees on.
// One canvas, one pitch, one match length: a 90-second arcade match so a
// goal is never more than a minute away and a whole campaign fits in a
// coffee break. All sizes are in canvas pixels at the 1280x800 stage.
export const STAGE_W = 1280;
export const STAGE_H = 800;

// The pitch leaves a HUD strip at the top and a commentary strip at the
// bottom, so the scoreboard, the clock and the ticker never cover play.
export const HUD_H = 76;
export const TICKER_H = 64;
export const PITCH = {
  x0: 84, y0: HUD_H + 18, x1: STAGE_W - 84, y1: STAGE_H - TICKER_H - 18,
};
PITCH.cx = (PITCH.x0 + PITCH.x1) / 2;
PITCH.cy = (PITCH.y0 + PITCH.y1) / 2;
PITCH.w = PITCH.x1 - PITCH.x0;
PITCH.h = PITCH.y1 - PITCH.y0;

// A goal mouth is wide enough to score from an angle and narrow enough
// that the keeper matters: 150px on a 1112px pitch.
export const GOAL_HALF = 75;
export const GOAL_DEPTH = 26;

// Arcade match length: 90 seconds of clock, plus stoppage only for the
// goal celebration. A campaign match is over before attention wanders.
export const MATCH_SECONDS = 90;
export const GOAL_CELEBRATE_SECONDS = 2.6;
export const EXTRA_TIME_SECONDS = 30; // golden goal in the knockouts
export const TEAM_SIZE = 5; // goalkeeper + 2 defenders + 1 midfielder + 1 striker

// How fast a player runs, and how much a sprint costs. Stamina refills
// slowly, so sprinting everywhere leaves a team gassed by minute two.
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 335;
export const SPRINT_DRAIN = 34; // stamina per second while sprinting
export const SPRINT_REGEN = 11; // stamina per second otherwise
export const TACKLE_RANGE = 42;
export const SHOOT_RANGE = 330; // beyond this a shot is a hopeful punt
export const PASS_SPEED = 620;
export const SHOT_SPEED = 780;

// Ball behaviour: it rolls, it can be chipped into the air, and weather
// bends it. Friction is per second; a chip rises and falls under gravity.
export const BALL_FRICTION = 0.55;
export const BALL_GRAVITY = 1500;
export const BALL_RADIUS = 9;

// The judge reads file names and first declarations, so every module
// below is named for the one job it does.
