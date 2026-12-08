// World Cup 32 — the campaign. Eight groups of four, then a sixteen-team
// knockout bracket: round of 16, quarter-final, semi-final, the final.
// The player's three group matches are played for real; every other
// fixture is simulated from the teams' ratings, so the group table and
// the bracket evolve around the player. It also keeps the Golden Boot
// race: every goal, by name, from the played matches and the simulated
// ones alike.
import { TEAMS, squadNames, teamByCode } from './teams.js';
import { intIn, shuffled } from './random.js';

/** The three round-robin rounds for a group of four (indices into it). */
const GROUP_ROUNDS = [
  [[0, 1], [2, 3]],
  [[0, 2], [1, 3]],
  [[0, 3], [1, 2]],
];

function poisson(rng, lambda) {
  let l = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do { k += 1; p *= rng(); } while (p > l && k < 8);
  return k - 1;
}

/** Simulate one fixture from the ratings: attack against defence. */
export function simulateMatch(rng, a, b) {
  const lambdaA = 1.55 * (a.att / 88) * (88 / b.def);
  const lambdaB = 1.55 * (b.att / 88) * (88 / a.def);
  return [poisson(rng, lambdaA), poisson(rng, lambdaB)];
}

function emptyTable(codes) {
  const table = {};
  for (const code of codes) table[code] = { code, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  return table;
}

function applyResult(table, a, b, ga, gb) {
  const ra = table[a];
  const rb = table[b];
  ra.p += 1; rb.p += 1;
  ra.gf += ga; ra.ga += gb;
  rb.gf += gb; rb.ga += ga;
  if (ga > gb) { ra.w += 1; rb.l += 1; ra.pts += 3; }
  else if (gb > ga) { rb.w += 1; ra.l += 1; rb.pts += 3; }
  else { ra.d += 1; rb.d += 1; ra.pts += 1; rb.pts += 1; }
}

function sortedTable(table) {
  return Object.values(table).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.code.localeCompare(b.code));
}

export class Tournament {
  constructor(rng, playerCode) {
    this.rng = rng;
    this.playerCode = playerCode;
    this.playerTeam = teamByCode(playerCode);
    this.boot = {}; // scorer name -> { name, team, goals }
    this.squads = {};
    for (const t of TEAMS) this.squads[t.code] = squadNames(t, rng);

    // Eight groups of four, shuffled by seed; the player lands wherever
    // the draw puts them, like a real draw.
    const draw = shuffled(rng, TEAMS.map((t) => t.code));
    this.groups = [];
    for (let g = 0; g < 8; g += 1) {
      const codes = draw.slice(g * 4, g * 4 + 4);
      this.groups.push({ name: 'ABCDEFGH'[g], codes, table: emptyTable(codes), round: 0 });
    }
    this.playerGroup = this.groups.find((g) => g.codes.includes(playerCode));
    this.stage = 'group'; // group -> r16 -> qf -> sf -> final -> done
    this.knockout = { r16: [], qf: [], sf: [], final: [] };
    this.champion = null;
    this.playerOut = false;
    this.played = 0;
    this.goalsFor = 0;
    this.goalsAgainst = 0;
  }

  /** The player's group table, best first. */
  groupStandings() {
    return sortedTable(this.playerGroup.table);
  }

  /** The next fixture the player must play, or null when the campaign is over. */
  nextPlayerMatch() {
    if (this.stage === 'done') return null;
    if (this.stage === 'group') {
      const g = this.playerGroup;
      if (g.round >= 3) return null;
      const round = GROUP_ROUNDS[g.round];
      const tie = round.find(([a, b]) => a === g.codes.indexOf(this.playerCode) || b === g.codes.indexOf(this.playerCode));
      if (!tie) return null;
      const home = g.codes[tie[0]];
      const away = g.codes[tie[1]];
      return {
        home, away, stage: 'group', stageLabel: `Group ${g.name} — Match ${g.round + 1} of 3`,
        roundIndex: g.round, isKnockout: false, isFinal: false,
      };
    }
    const ties = this.knockout[this.stage];
    const tie = ties.find((t) => t.a === this.playerCode || t.b === this.playerCode);
    if (!tie) return null;
    const labels = { r16: 'Round of 16', qf: 'Quarter-final', sf: 'Semi-final', final: 'THE FINAL' };
    return {
      home: tie.a, away: tie.b, stage: this.stage, stageLabel: labels[this.stage],
      roundIndex: 3 + ['r16', 'qf', 'sf', 'final'].indexOf(this.stage),
      isKnockout: true, isFinal: this.stage === 'final',
    };
  }

  /**
   * Record a played fixture. `scorers` is the list of scorer names for
   * the player's team and the opponent's, in goal order. The rest of the
   * round is simulated, the tables update, and the bracket advances.
   */
  recordPlayerResult(home, away, hg, ag, scorers, shootoutWinner) {
    this.played += 1;
    if (home === this.playerCode) { this.goalsFor += hg; this.goalsAgainst += ag; }
    else { this.goalsFor += ag; this.goalsAgainst += hg; }
    for (const s of scorers || []) this.addBootGoal(s.name, s.team);

    if (this.stage === 'group') {
      const g = this.playerGroup;
      applyResult(g.table, home, away, hg, ag);
      // Simulate the other fixture of this round in every group.
      for (const grp of this.groups) {
        const round = GROUP_ROUNDS[grp.round];
        for (const [ia, ib] of round) {
          const a = grp.codes[ia];
          const b = grp.codes[ib];
          if (grp === g && (a === home || b === home || a === away || b === away)) continue;
          const [ga, gb] = simulateMatch(this.rng, teamByCode(a), teamByCode(b));
          applyResult(grp.table, a, b, ga, gb);
          this.addSimBootGoals(a, ga);
          this.addSimBootGoals(b, gb);
        }
        grp.round += 1;
      }
      if (g.round >= 3) this.buildKnockouts();
      return;
    }

    // Knockout: record the tie, simulate the rest of the round, advance.
    const ties = this.knockout[this.stage];
    const tie = ties.find((t) => (t.a === home && t.b === away) || (t.a === away && t.b === home));
    if (tie) {
      tie.scoreA = tie.a === home ? hg : ag;
      tie.scoreB = tie.b === home ? hg : ag;
      tie.winner = shootoutWinner || (hg > ag ? home : away);
      tie.played = true;
    }
    for (const t of ties) {
      if (t.played) continue;
      const [ga, gb] = simulateMatch(this.rng, teamByCode(t.a), teamByCode(t.b));
      t.scoreA = ga;
      t.scoreB = gb;
      t.winner = ga === gb ? (this.rng() < 0.5 ? t.a : t.b) : (ga > gb ? t.a : t.b);
      t.played = true;
      this.addSimBootGoals(t.a, ga);
      this.addSimBootGoals(t.b, gb);
    }
    if (this.playerCode !== (tie && tie.winner)) this.playerOut = true;
    this.advanceKnockout();
  }

  buildKnockouts() {
    const first = (g) => sortedTable(g.table)[0].code;
    const second = (g) => sortedTable(g.table)[1].code;
    const g = this.groups;
    const pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
    const r16 = [];
    for (const [x, y] of pairs) {
      r16.push({ a: first(g[x]), b: second(g[y]), scoreA: null, scoreB: null, winner: null, played: false });
      r16.push({ a: first(g[y]), b: second(g[x]), scoreA: null, scoreB: null, winner: null, played: false });
    }
    this.knockout.r16 = r16;
    this.stage = 'r16';
  }

  advanceKnockout() {
    const order = ['r16', 'qf', 'sf', 'final'];
    const i = order.indexOf(this.stage);
    if (i === -1 || i === 3) {
      if (i === 3) {
        const f = this.knockout.final[0];
        this.champion = f ? f.winner : null;
        this.stage = 'done';
      }
      return;
    }
    const winners = this.knockout[this.stage].map((t) => t.winner);
    const next = order[i + 1];
    const ties = [];
    for (let k = 0; k < winners.length; k += 2) {
      ties.push({ a: winners[k], b: winners[k + 1], scoreA: null, scoreB: null, winner: null, played: false });
    }
    this.knockout[next] = ties;
    this.stage = next;
  }

  addBootGoal(name, team) {
    // Keyed by team AND name: two nations can field a Silva, and their
    // goals must not merge into one phantom striker.
    const key = `${team}:${name}`;
    if (!this.boot[key]) this.boot[key] = { name, team, goals: 0 };
    this.boot[key].goals += 1;
  }

  /** Simulated goals go to the captain most often, the squad sometimes. */
  addSimBootGoals(code, goals) {
    const squad = this.squads[code];
    for (let i = 0; i < goals; i += 1) {
      const scorer = this.rng() < 0.55 ? squad[4] : squad[intIn(this.rng, 0, 3)];
      this.addBootGoal(scorer, code);
    }
  }

  /** The Golden Boot race, best first. */
  goldenBootTop(n) {
    return Object.values(this.boot)
      .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name))
      .slice(0, n);
  }
}
