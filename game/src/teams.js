// World Cup 32 — the 32 nations of the tournament. Every team carries a
// star rating (2–5) that sets its pace and shooting in the match engine,
// two shirt colours, and a captain whose name leads the Golden Boot race.
// Ratings are the campaign's difficulty curve: the groups mix giants and
// minnows, the knockouts only get harder.
export const TEAMS = [
  { code: 'BRA', name: 'Brazil', stars: 5, att: 96, def: 90, shirt: '#ffd21f', trim: '#0a7a3d', captain: 'R. Silva' },
  { code: 'ARG', name: 'Argentina', stars: 5, att: 95, def: 91, shirt: '#7ec8f2', trim: '#ffffff', captain: 'L. Messi' },
  { code: 'FRA', name: 'France', stars: 5, att: 94, def: 92, shirt: '#1c4fd6', trim: '#ffffff', captain: 'K. Mbappe' },
  { code: 'ENG', name: 'England', stars: 5, att: 93, def: 91, shirt: '#f5f5f5', trim: '#c8102e', captain: 'H. Kane' },
  { code: 'ESP', name: 'Spain', stars: 5, att: 92, def: 92, shirt: '#d42b2b', trim: '#ffd21f', captain: 'L. Yamal' },
  { code: 'GER', name: 'Germany', stars: 5, att: 91, def: 93, shirt: '#f5f5f5', trim: '#111111', captain: 'J. Musiala' },
  { code: 'POR', name: 'Portugal', stars: 5, att: 93, def: 89, shirt: '#c8102e', trim: '#0a7a3d', captain: 'C. Ronaldo' },
  { code: 'NED', name: 'Netherlands', stars: 5, att: 90, def: 90, shirt: '#ff7a00', trim: '#ffffff', captain: 'C. Gakpo' },
  { code: 'ITA', name: 'Italy', stars: 4, att: 88, def: 92, shirt: '#1f5fd6', trim: '#ffffff', captain: 'F. Chiesa' },
  { code: 'BEL', name: 'Belgium', stars: 4, att: 89, def: 88, shirt: '#e01e2b', trim: '#ffd21f', captain: 'K. De Bruyne' },
  { code: 'CRO', name: 'Croatia', stars: 4, att: 87, def: 89, shirt: '#e01e2b', trim: '#ffffff', captain: 'L. Modric' },
  { code: 'URU', name: 'Uruguay', stars: 4, att: 88, def: 87, shirt: '#7ec8f2', trim: '#111111', captain: 'D. Nunez' },
  { code: 'MEX', name: 'Mexico', stars: 4, att: 86, def: 86, shirt: '#0a7a3d', trim: '#ffffff', captain: 'H. Lozano' },
  { code: 'USA', name: 'USA', stars: 4, att: 86, def: 85, shirt: '#f5f5f5', trim: '#1c4fd6', captain: 'C. Pulisic' },
  { code: 'JPN', name: 'Japan', stars: 4, att: 87, def: 86, shirt: '#1c4fd6', trim: '#ffffff', captain: 'K. Mitoma' },
  { code: 'KOR', name: 'Korea', stars: 4, att: 86, def: 85, shirt: '#e01e2b', trim: '#ffffff', captain: 'H. Son' },
  { code: 'MAR', name: 'Morocco', stars: 4, att: 86, def: 87, shirt: '#c8102e', trim: '#0a7a3d', captain: 'A. Hakimi' },
  { code: 'SEN', name: 'Senegal', stars: 4, att: 85, def: 87, shirt: '#0a7a3d', trim: '#ffd21f', captain: 'S. Mane' },
  { code: 'COL', name: 'Colombia', stars: 4, att: 87, def: 84, shirt: '#ffd21f', trim: '#1c4fd6', captain: 'L. Diaz' },
  { code: 'CHI', name: 'Chile', stars: 3, att: 83, def: 84, shirt: '#e01e2b', trim: '#ffffff', captain: 'A. Sanchez' },
  { code: 'POL', name: 'Poland', stars: 3, att: 84, def: 83, shirt: '#f5f5f5', trim: '#e01e2b', captain: 'R. Lewandowski' },
  { code: 'DEN', name: 'Denmark', stars: 3, att: 84, def: 85, shirt: '#e01e2b', trim: '#ffffff', captain: 'C. Eriksen' },
  { code: 'SUI', name: 'Switzerland', stars: 3, att: 83, def: 86, shirt: '#e01e2b', trim: '#ffffff', captain: 'G. Xhaka' },
  { code: 'AUT', name: 'Austria', stars: 3, att: 83, def: 84, shirt: '#f5f5f5', trim: '#e01e2b', captain: 'D. Alaba' },
  { code: 'TUR', name: 'Turkey', stars: 3, att: 84, def: 82, shirt: '#e01e2b', trim: '#ffffff', captain: 'A. Guler' },
  { code: 'EGY', name: 'Egypt', stars: 3, att: 84, def: 82, shirt: '#e01e2b', trim: '#111111', captain: 'M. Salah' },
  { code: 'NGA', name: 'Nigeria', stars: 3, att: 83, def: 83, shirt: '#0a7a3d', trim: '#ffffff', captain: 'V. Osimhen' },
  { code: 'GHA', name: 'Ghana', stars: 3, att: 82, def: 82, shirt: '#f5f5f5', trim: '#e01e2b', captain: 'M. Kudus' },
  { code: 'AUS', name: 'Australia', stars: 3, att: 82, def: 83, shirt: '#ffd21f', trim: '#0a7a3d', captain: 'M. Duke' },
  { code: 'CAN', name: 'Canada', stars: 3, att: 82, def: 82, shirt: '#e01e2b', trim: '#ffffff', captain: 'A. Davies' },
  { code: 'WAL', name: 'Wales', stars: 2, att: 80, def: 81, shirt: '#e01e2b', trim: '#ffffff', captain: 'B. Johnson' },
  { code: 'SCO', name: 'Scotland', stars: 2, att: 79, def: 81, shirt: '#1c4fd6', trim: '#ffffff', captain: 'S. McTominay' },
];

export function teamByCode(code) {
  return TEAMS.find((t) => t.code === code) || TEAMS[0];
}

/** Five shirt numbers and names for a team: four squad players, then the
 *  captain as the striker (slot 4) — the shirt the goals come from. The
 *  surname pool is wide on purpose: two nations must not field the same
 *  man under the same name. */
export function squadNames(team, rng) {
  const surnames = ['Alves', 'Costa', 'Reyes', 'Khan', 'Okafor', 'Petrov', 'Larsen', 'Moreau', 'Silva', 'Tanaka', 'Novak', 'Garcia', 'Dubois', 'Kowalski', 'Nakamura', 'Ferrara', 'Bergstrom', 'Diallo', 'Mbeki', 'Santos', 'Ivanov', 'Kaur', 'Lindqvist', 'Marino', 'Osei', 'Popov', 'Quintero', 'Rossi', 'Sato', 'Toure', 'Vargas', 'Weber', 'Yilmaz', 'Zhang', 'Andersen', 'Barros', 'Costa', 'Dube', 'Eriksen', 'Fontaine'];
  const out = [];
  for (let i = 0; i < 4; i += 1) {
    const initial = String.fromCharCode(65 + Math.floor(rng() * 26));
    out.push(`${initial}. ${surnames[Math.floor(rng() * surnames.length)]}`);
  }
  out.push(team.captain);
  return out;
}

/** A row of five stars as text, for the team-select grid. */
export function starRow(stars) {
  return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}
