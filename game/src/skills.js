// World Cup 32 — the twelve skills. Every skill is a real mechanic with
// a key, a cooldown and an effect in the match engine, not a label: a chip
// lifts the ball over the keeper, a rainbow flick beats the nearest man,
// a slide tackle wins the ball or concedes a foul. The skill bar at the
// bottom of the screen shows all twelve, so the depth is visible in the
// first minute of play.
export const SKILLS = [
  { key: 'Shift', label: 'SPRINT', blurb: 'Burst of pace, drains stamina' },
  { key: 'Space', label: 'POWER SHOT', blurb: 'Hold to charge, release to fire' },
  { key: 'C', label: 'CHIP SHOT', blurb: 'Lob it over the keeper' },
  { key: 'R', label: 'RAINBOW FLICK', blurb: 'Flick the ball over a defender' },
  { key: 'N', label: 'NUTMEG', blurb: 'Through the legs, run past' },
  { key: 'T', label: 'SLIDE TACKLE', blurb: 'Lunge in, win it or foul' },
  { key: 'B', label: 'BICYCLE KICK', blurb: 'Overhead on a loose ball' },
  { key: 'X', label: 'THROUGH BALL', blurb: 'Into space ahead of a runner' },
  { key: 'L', label: 'LONG BALL', blurb: 'High ball to the striker' },
  { key: 'G', label: 'KEEPER RUSH', blurb: 'Your keeper charges out' },
  { key: 'V', label: 'FIRST-TIME VOLLEY', blurb: 'Strike a loose ball instantly' },
  { key: 'A/D', label: 'CURVE SHOT', blurb: 'Steer a shot in flight' },
];

/** Cooldown in seconds after a skill is used. */
export const SKILL_COOLDOWN = 2.5;

/** The skill whose key matches a pressed code, or null. */
export function skillForKey(code) {
  return SKILLS.find((s) => s.key === code) || null;
}
