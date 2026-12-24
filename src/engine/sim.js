// Basketball simulation: team ratings, game scores, box scores, standings
// and the single-elimination division championship.

import { POSITIONS } from './model.js';

export const DEFAULT_STRATEGY = { tempo: 'balanced', defense: 'man', shot: 'balanced' };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const POS_REB = { PG: 0.55, SG: 0.65, SF: 0.95, PF: 1.35, C: 1.5 };
const POS_AST = { PG: 1.8, SG: 1.1, SF: 1.0, PF: 0.65, C: 0.55 };
const POS_STL = { PG: 1.4, SG: 1.3, SF: 1.1, PF: 0.8, C: 0.6 };
const POS_BLK = { PG: 0.25, SG: 0.35, SF: 0.8, PF: 1.5, C: 2.0 };
const POS_THREE = { PG: 1.5, SG: 1.6, SF: 1.15, PF: 0.55, C: 0.2 };

export function bestLineup(team) {
  return [...team.roster].sort((a, b) => b.ovr - a.ovr).slice(0, 5);
}

function offOf(p) {
  const a = p.attrs;
  return a.shooting * 0.38 + a.finishing * 0.3 + a.passing * 0.2 + a.speed * 0.12;
}

function defOf(p) {
  const a = p.attrs;
  return a.defense * 0.55 + a.rebounding * 0.3 + a.speed * 0.15;
}

function teamRatings(team, starters) {
  const n = Math.max(1, starters.length);
  let sOff = 0;
  let sDef = 0;
  for (const p of starters) {
    sOff += offOf(p);
    sDef += defOf(p);
  }
  sOff /= n;
  sDef /= n;

  const ids = new Set(starters.map((p) => p.id));
  const bench = team.roster
    .filter((p) => !ids.has(p.id))
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 3);
  const pool = bench.length ? bench : starters;
  let bOff = 0;
  let bDef = 0;
  for (const p of pool) {
    bOff += offOf(p);
    bDef += defOf(p);
  }
  bOff /= pool.length;
  bDef /= pool.length;

  return { off: sOff * 0.78 + bOff * 0.22, def: sDef * 0.78 + bDef * 0.22 };
}

export function strategyMods(s) {
  const mods = { own: 0, opp: 0, variance: 0, pace: 0, threeRate: 0.32, stealBonus: 0 };
  if (!s) return mods;
  if (s.tempo === 'fast') {
    mods.pace += 5;
    mods.variance += 2;
  } else if (s.tempo === 'slow') {
    mods.pace -= 5;
    mods.variance -= 1;
  }
  if (s.defense === 'zone') {
    mods.opp -= 2;
  } else if (s.defense === 'press') {
    mods.opp += 2;
    mods.stealBonus = 2.5;
    mods.variance += 3;
  }
  if (s.shot === 'inside') {
    mods.own += 1;
    mods.threeRate = 0.2;
  } else if (s.shot === 'perimeter') {
    mods.own += 2;
    mods.threeRate = 0.46;
    mods.variance += 3;
  }
  return mods;
}

function distribute(total, weights, rng) {
  const n = weights.length;
  const out = new Array(n).fill(0);
  if (total <= 0 || n === 0) return out;
  const w = weights.map((x) => Math.max(0.001, x * (0.85 + rng() * 0.3)));
  const sum = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (x / sum) * total);
  let used = 0;
  raw.forEach((v, i) => {
    out[i] = Math.floor(v);
    used += out[i];
  });
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (used < total) {
    out[order[k % n].i] += 1;
    used += 1;
    k += 1;
  }
  return out;
}

function makeBox(team, starters, teamScore, rng, threeRate, stealBonus = 0) {
  const starterIds = new Set(starters.map((p) => p.id));
  const all = [...team.roster];
  for (const s of starters) {
    if (!all.some((p) => p.id === s.id)) all.push(s);
  }
  if (!all.length) return [];
  const n = all.length;
  const isStarter = (p) => starterIds.has(p.id);

  const usage = all.map(
    (p) =>
      (0.55 + Math.max(0, p.ovr - 40) / 60) *
      (p.isVirtual ? 2.0 : isStarter(p) ? 1.25 : 0.7) *
      (1 + rng.range(-0.12, 0.12))
  );

  const fgm = distribute(Math.max(0, Math.round(teamScore / 2.26)), usage, rng);
  const tpm = fgm.map((m, i) => Math.min(m, Math.round(m * threeRate * POS_THREE[all[i].pos])));
  const pts = fgm.map((m, i) => 2 * m + tpm[i]);

  let topIdx = 0;
  for (let i = 1; i < n; i++) {
    if (usage[i] > usage[topIdx]) topIdx = i;
  }
  const diff = teamScore - pts.reduce((a, b) => a + b, 0);
  if (diff !== 0) pts[topIdx] = Math.max(0, pts[topIdx] + diff);

  const rebTotal = Math.max(0, Math.round(teamScore * 0.42 + 11 + rng.range(-3, 3)));
  const astTotal = Math.max(0, Math.round(teamScore * 0.2 + rng.range(-2, 2)));
  const stlTotal = Math.max(0, Math.round(5 + rng.range(-2, 2) + stealBonus));
  const blkTotal = Math.max(0, Math.round(3 + rng.range(-1.5, 1.5)));

  const reb = distribute(rebTotal, all.map((p) => (p.attrs.rebounding + 10) * POS_REB[p.pos]), rng);
  const ast = distribute(astTotal, all.map((p) => (p.attrs.passing + 10) * POS_AST[p.pos]), rng);
  const stl = distribute(stlTotal, all.map((p) => ((p.attrs.defense + p.attrs.speed) / 2 + 5) * POS_STL[p.pos]), rng);
  const blk = distribute(blkTotal, all.map((p) => (p.attrs.defense + 5) * POS_BLK[p.pos]), rng);

  const rawMin = all.map((p) => (isStarter(p) ? rng.range(26, 34) : rng.range(8, 17)));
  const minSum = rawMin.reduce((a, b) => a + b, 0) || 1;
  const mins = rawMin.map((m) => Math.max(1, Math.round((m / minSum) * 200)));

  const box = [];
  for (let i = 0; i < n; i++) {
    const p = all[i];
    const pct = clamp(0.39 + p.attrs.shooting / 380, 0.36, 0.66);
    const fga = Math.max(fgm[i], fgm[i] + Math.round(fgm[i] * (1 / pct - 1)));
    const entry = {
      id: p.id,
      name: p.name,
      pos: p.pos,
      year: p.year,
      starter: isStarter(p),
      min: mins[i],
      pts: pts[i],
      reb: reb[i],
      ast: ast[i],
      stl: stl[i],
      blk: blk[i],
      fgm: fgm[i],
      fga,
      tpm: tpm[i],
      ovr: p.ovr
    };
    box.push(entry);
    if (!p.isVirtual && p.stats) {
      const st = p.stats;
      st.gp += 1;
      st.pts += entry.pts;
      st.reb += entry.reb;
      st.ast += entry.ast;
      st.stl += entry.stl;
      st.blk += entry.blk;
      st.fgm += entry.fgm;
      st.fga += entry.fga;
      st.tpm += entry.tpm;
      st.min += entry.min;
    }
  }
  box.sort((a, b) => b.min - a.min);
  return box;
}

export function simulateGame(league, homeId, awayId, rng, opts = {}) {
  const home = league.teams.find((t) => t.id === homeId);
  const away = league.teams.find((t) => t.id === awayId);
  if (!home || !away) return null;

  const homeStarters = opts.homeLineup && opts.homeLineup.length ? opts.homeLineup : bestLineup(home);
  const awayStarters = opts.awayLineup && opts.awayLineup.length ? opts.awayLineup : bestLineup(away);

  const hr = teamRatings(home, homeStarters);
  const ar = teamRatings(away, awayStarters);
  const hm = strategyMods(opts.homeStrategy);
  const am = strategyMods(opts.awayStrategy);
  const pace = (hm.pace + am.pace) / 2;

  const homeBase = 63 + (hr.off - ar.def) * 0.62 + pace + hm.own - am.opp;
  const awayBase = 63 + (ar.off - hr.def) * 0.62 + pace + am.own - hm.opp;
  const sd = Math.max(4, 7 + (hm.variance + am.variance) * 0.4);

  let homeScore = clamp(Math.round(homeBase + rng.gauss(0, sd)), 30, 130);
  let awayScore = clamp(Math.round(awayBase + rng.gauss(0, sd)), 30, 130);
  if (homeScore === awayScore) {
    if (rng.chance(0.5)) homeScore += 1;
    else awayScore += 1;
  }

  const homeBox = makeBox(home, homeStarters, homeScore, rng, hm.threeRate, hm.stealBonus);
  const awayBox = makeBox(away, awayStarters, awayScore, rng, am.threeRate, am.stealBonus);

  if (!opts.noRecord) {
    home.record.pf += homeScore;
    home.record.pa += awayScore;
    away.record.pf += awayScore;
    away.record.pa += homeScore;
    if (homeScore > awayScore) {
      home.record.w += 1;
      away.record.l += 1;
    } else {
      away.record.w += 1;
      home.record.l += 1;
    }
  }

  return { homeId, awayId, homeScore, awayScore, homeBox, awayBox };
}

export function playLeagueRound(league, week, rng, opts = {}) {
  const pairs = league.schedule[week] || [];
  const games = [];
  let featured = null;
  for (const [homeId, awayId] of pairs) {
    const involvesUser = opts.userId && (homeId === opts.userId || awayId === opts.userId);
    const gameOpts = {};
    if (involvesUser) {
      if (homeId === opts.userId) {
        gameOpts.homeLineup = opts.userLineup;
        gameOpts.homeStrategy = opts.userStrategy;
      } else {
        gameOpts.awayLineup = opts.userLineup;
        gameOpts.awayStrategy = opts.userStrategy;
      }
    }
    const g = simulateGame(league, homeId, awayId, rng, gameOpts);
    games.push(g);
    if (involvesUser) featured = g;
  }
  return { featured, games };
}

export function standings(league) {
  return league.teams
    .map((team) => {
      const { w, l, pf, pa } = team.record;
      const gp = w + l;
      return { team, w, l, gp, pf, pa, diff: pf - pa, pct: gp ? w / gp : 0 };
    })
    .sort((a, b) => b.pct - a.pct || b.diff - a.diff || b.w - a.w || b.pf - a.pf);
}

function matchup(a, b) {
  return { a, b, winner: null, scoreA: 0, scoreB: 0 };
}

export function buildTournament(league) {
  const seeds = standings(league)
    .slice(0, 8)
    .map((r) => r.team.id);
  while (seeds.length < 8) seeds.push(null);
  return {
    seeds,
    rounds: [
      { name: 'QUARTERFINALS', matchups: [matchup(seeds[0], seeds[7]), matchup(seeds[3], seeds[4]), matchup(seeds[1], seeds[6]), matchup(seeds[2], seeds[5])] },
      { name: 'SEMIFINALS', matchups: [matchup(null, null), matchup(null, null)] },
      { name: 'CHAMPIONSHIP', matchups: [matchup(null, null)] }
    ],
    round: 0,
    champion: null
  };
}

export function playTournamentRound(league, t, userId, rng, opts = {}) {
  if (!t || t.champion || t.round >= t.rounds.length) {
    return { featured: null, roundName: 'COMPLETE', champion: t ? t.champion : null, games: [] };
  }
  const round = t.rounds[t.round];
  let featured = null;
  const games = [];

  for (const m of round.matchups) {
    if (!m.a || !m.b) continue;
    const isUser = userId && (m.a === userId || m.b === userId);
    const gameOpts = { noRecord: true };
    if (isUser) {
      if (m.a === userId) {
        gameOpts.homeLineup = opts.userLineup;
        gameOpts.homeStrategy = opts.userStrategy;
      } else {
        gameOpts.awayLineup = opts.userLineup;
        gameOpts.awayStrategy = opts.userStrategy;
      }
    }
    const g = simulateGame(league, m.a, m.b, rng, gameOpts);
    if (!g) continue;
    games.push(g);
    m.scoreA = g.homeScore;
    m.scoreB = g.awayScore;
    m.winner = g.homeScore > g.awayScore ? m.a : m.b;
    if (isUser) {
      featured = { ...g, userIsHome: m.a === userId, userWon: m.winner === userId, roundName: round.name };
    }
  }

  const winners = round.matchups.map((m) => m.winner).filter(Boolean);
  if (t.round === 0) {
    t.rounds[1].matchups[0].a = winners[0] || null;
    t.rounds[1].matchups[0].b = winners[1] || null;
    t.rounds[1].matchups[1].a = winners[2] || null;
    t.rounds[1].matchups[1].b = winners[3] || null;
  } else if (t.round === 1) {
    t.rounds[2].matchups[0].a = winners[0] || null;
    t.rounds[2].matchups[0].b = winners[1] || null;
  } else if (t.round === 2) {
    t.champion = winners[0] || null;
  }

  const roundName = round.name;
  t.round += 1;
  return { featured, roundName, champion: t.champion, games };
}

export function simulateTournamentToEnd(league, t, rng) {
  let guard = 0;
  const games = [];
  while (t && !t.champion && t.round < t.rounds.length && guard < 6) {
    const result = playTournamentRound(league, t, null, rng, {});
    games.push(...result.games);
    guard += 1;
  }
  return games;
}

export { POSITIONS };
