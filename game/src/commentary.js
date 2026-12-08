// World Cup 32 — the commentary ticker. One line per moment, picked by
// the match engine: kickoff, goals, saves, skills, weather, and the
// campaign stakes. The ticker is the game's voice, so it names the
// scorer, the skill and the stadium instead of talking in generalities.
import { pick } from './random.js';

const KICKOFF = [
  'And we are underway here at {stadium}!',
  'The crowd is on its feet — {home} against {away}!',
  'Ninety seconds of football. Everything to play for.',
  '{home} kick off under the lights at {stadium}.',
];
const GOAL = [
  'GOAL! {scorer} smashes it home for {team}!',
  'GOAL! {scorer} — what a finish at {stadium}!',
  'GOAL! The crowd erupts — {scorer} does it again!',
  'GOAL! {team} strike, and {scorer} leads the Golden Boot race!',
];
const OWNGOAL = [
  'OWN GOAL! {scorer} turns it into his own net — {team} profit!',
  'Oh no — {scorer} puts it past his own keeper! {team} take the lead!',
  'An own goal at {stadium}! {scorer} will not want to see that again.',
];
const SAVE = [
  'What a save! The keeper gets a strong hand to it.',
  'Saved! The keeper reads it all the way.',
  'Off the woodwork — inches away from a goal!',
];
const SKILL_LINES = {
  'RAINBOW FLICK': 'Rainbow flick! {player} leaves the defender for dead!',
  NUTMEG: 'Nutmeg! {player} threads it through the legs!',
  'BICYCLE KICK': 'Bicycle kick! {player} goes for the spectacular!',
  'CHIP SHOT': 'Chip! {player} tries to lift it over the keeper!',
  'SLIDE TACKLE': 'Slide tackle! {player} wins it cleanly!',
  'THROUGH BALL': 'Through ball! {player} splits the defence!',
  'LONG BALL': 'Long ball forward — the striker is away!',
  'FIRST-TIME VOLLEY': 'First-time volley! {player} catches it sweetly!',
  'KEEPER RUSH': 'The keeper rushes out to smother it!',
};
const WEATHER_LINES = {
  rain: 'Rain is falling at {stadium} — the ball will skid on this surface.',
  wind: 'A strong wind swirls around {stadium} tonight.',
  snow: 'Snow on the pitch at {stadium} — heavy legs out there.',
  clear: 'A perfect night for football at {stadium}.',
};
const FULLTIME_WIN = [
  'Full time! {team} take the points — the dream lives on!',
  'It is over! {team} win it at {stadium}!',
];
const FULLTIME_DRAW = [
  'Full time, all square. A point apiece at {stadium}.',
  'Honours even at {stadium} — nobody blinked.',
];
const FULLTIME_LOSE = [
  'Full time. {team} fall short — the campaign goes on, but the margin is gone.',
  'Defeat for {team} at {stadium}. The next match is now a must-win.',
];

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}

/** One commentary line for `kind`, with `{placeholders}` filled from `vars`. */
export function commentLine(rng, kind, vars) {
  const pools = {
    kickoff: KICKOFF, goal: GOAL, owngoal: OWNGOAL, save: SAVE,
    fulltimeWin: FULLTIME_WIN, fulltimeDraw: FULLTIME_DRAW, fulltimeLose: FULLTIME_LOSE,
  };
  if (kind === 'skill') {
    const line = SKILL_LINES[vars.skill] || '{player} pulls off a skill!';
    return fill(line, vars);
  }
  if (kind === 'weather') {
    return fill(WEATHER_LINES[vars.weather] || WEATHER_LINES.clear, vars);
  }
  const pool = pools[kind] || KICKOFF;
  return fill(pick(rng, pool), vars);
}
