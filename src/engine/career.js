// Career flow: creating careers, playing games, training, recruiting,
// seasons, tournaments, awards and progression.

import { TEAM_BY_ID, teamsByDivision } from '../data/teams.js';
import {
  POSITIONS,
  ATTRS,
  YEARS,
  DIVISION_INFO,
  HOMETOWNS,
  makeLeague,
  makePlayer,
  makeRecruits,
  overall,
  emptyStats,
  resetLeagueForNewSeason,
  collectNames,
  clamp
} from './model.js';
import { makeRng, randomSeed } from './rng.js';
import {
  DEFAULT_STRATEGY,
  playLeagueRound,
  standings,
  buildTournament,
  playTournamentRound,
  simulateTournamentToEnd,
  bestLineup
} from './sim.js';

const HEIGHT_BY_POS = { PG: [72, 76], SG: [74, 79], SF: [77, 81], PF: [79, 83], C: [81, 85] };

export const TRAINING_LABELS = {
  shooting: 'SHOOTING DRILLS',
  bigs: 'BIG MAN WORKOUT',
  defense: 'DEFENSIVE SHELL',
  conditioning: 'CONDITIONING',
  film: 'FILM STUDY'
};

export const TRAINING_DESC = {
  shooting: 'Guards and wings +1 shooting',
  bigs: 'Posts +1 finishing and rebounding',
  defense: 'Whole roster +1 defense',
  conditioning: 'Whole roster +1 speed',
  film: 'Whole roster +1 passing'
};

// ---------------------------------------------------------------- helpers

export function userTeam(cc) {
  return cc.league.teams.find((t) => t.id === cc.teamId);
}

export function autoLineup(team) {
  const pool = [...team.roster].sort((a, b) => b.ovr - a.ovr);
  const picked = [];
  for (const pos of POSITIONS) {
    const p = pool.find((x) => x.pos === pos && !picked.includes(x.id));
    if (p) picked.push(p.id);
  }
  for (const p of pool) {
    if (picked.length >= 5) break;
    if (!picked.includes(p.id)) picked.push(p.id);
  }
  return picked.slice(0, 5);
}

export function getStarters(cc) {
  const team = userTeam(cc);
  let starters = (cc.lineup || [])
    .map((id) => team.roster.find((p) => p.id === id))
    .filter(Boolean);
  if (starters.length !== 5) {
    cc.lineup = autoLineup(team);
    starters = cc.lineup.map((id) => team.roster.find((p) => p.id === id)).filter(Boolean);
  }
  return starters;
}

function teamName(cc, id) {
  const t = cc.league.teams.find((x) => x.id === id);
  return t ? t.name : '—';
}

// ---------------------------------------------------------------- player career

export function playerOvr(pc) {
  return overall({ pos: pc.player.pos, attrs: pc.player.attrs });
}

export function playerSchoolOffers(seed) {
  const rng = makeRng(seed);
  const pick = (division, lo, hi) => {
    const pool = teamsByDivision(division).filter((t) => t.prestige >= lo && t.prestige <= hi);
    return rng.pick(pool.length ? pool : teamsByDivision(division)).id;
  };
  return [pick(2, 2, 3), pick(3, 3, 3), pick(1, 1, 2)];
}

export function createPlayerCareer(save, { name, pos, look, teamId, seed }) {
  const rng = makeRng(seed || randomSeed());
  const team = TEAM_BY_ID[teamId];
  const league = makeLeague(rng, team.division);

  const start = {
    PG: { shooting: 52, finishing: 46, passing: 58, defense: 44, speed: 60, rebounding: 38 },
    SG: { shooting: 58, finishing: 52, passing: 44, defense: 46, speed: 54, rebounding: 40 },
    SF: { shooting: 50, finishing: 54, passing: 46, defense: 50, speed: 50, rebounding: 46 },
    PF: { shooting: 42, finishing: 54, passing: 42, defense: 54, speed: 44, rebounding: 58 },
    C: { shooting: 38, finishing: 54, passing: 40, defense: 58, speed: 38, rebounding: 62 }
  }[pos];

  const attrs = {};
  for (const a of ATTRS) attrs[a] = clamp(Math.round(start[a] + rng.range(-3, 3)), 25, 80);

  const h = HEIGHT_BY_POS[pos];
  const player = {
    name,
    pos,
    look,
    attrs,
    stars: 1,
    nil: 0,
    reputation: 5,
    tp: 8,
    hometown: rng.pick(HOMETOWNS),
    height: rng.int(h[0], h[1]),
    archetype: ''
  };
  player.archetype = topArchetype(attrs);

  const pc = {
    mode: 'player',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    player,
    teamId,
    division: team.division,
    league,
    seasonNumber: 1,
    year: 'FR',
    week: 0,
    record: { w: 0, l: 0 },
    totals: { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0 },
    gameLog: [],
    history: [],
    awards: [],
    careerOver: false
  };
  save.player = pc;
  return pc;
}

function topArchetype(attrs) {
  const map = {
    shooting: 'Sharpshooter',
    finishing: 'Slasher',
    passing: 'Floor General',
    defense: 'Lockdown Defender',
    speed: 'Speedster',
    rebounding: 'Glass Cleaner'
  };
  let best = ATTRS[0];
  for (const a of ATTRS) if (attrs[a] > attrs[best]) best = a;
  return map[best];
}

export function playerAverages(totals) {
  const gp = Math.max(1, totals.gp || 0);
  return {
    gp: totals.gp || 0,
    ppg: (totals.pts || 0) / gp,
    rpg: (totals.reb || 0) / gp,
    apg: (totals.ast || 0) / gp,
    spg: (totals.stl || 0) / gp,
    bpg: (totals.blk || 0) / gp
  };
}

export function trainPlayerAttr(pc, attr) {
  if (pc.player.tp <= 0 || pc.player.attrs[attr] >= 99) return false;
  pc.player.attrs[attr] += 1;
  pc.player.tp -= 1;
  pc.player.archetype = topArchetype(pc.player.attrs);
  pc.updatedAt = Date.now();
  return true;
}

export function buyPlayerCamp(pc, cost, gain) {
  if (pc.player.nil < cost) return false;
  pc.player.nil -= cost;
  pc.player.tp += gain;
  pc.updatedAt = Date.now();
  return true;
}

export function playPlayerGame(save, pc) {
  const rng = makeRng(randomSeed());
  const league = pc.league;
  const week = league.week;
  if (week >= league.schedule.length) return null;

  const team = league.teams.find((t) => t.id === pc.teamId);
  const virtual = {
    id: 'user',
    name: pc.player.name,
    pos: pc.player.pos,
    year: pc.year,
    attrs: pc.player.attrs,
    ovr: playerOvr(pc),
    isVirtual: true
  };

  const lineup = [...team.roster].sort((a, b) => b.ovr - a.ovr).slice(0, 5);
  lineup.sort((a, b) => a.ovr - b.ovr);
  lineup[0] = virtual;

  const round = playLeagueRound(league, week, rng, {
    userId: pc.teamId,
    userLineup: lineup,
    userStrategy: null
  });
  const g = round.featured;
  league.week = week + 1;
  pc.week = league.week;

  const userIsHome = g.homeId === pc.teamId;
  const teamScore = userIsHome ? g.homeScore : g.awayScore;
  const oppScore = userIsHome ? g.awayScore : g.homeScore;
  const oppId = userIsHome ? g.awayId : g.homeId;
  const opp = league.teams.find((t) => t.id === oppId);
  const box = userIsHome ? g.homeBox : g.awayBox;
  const line = box.find((e) => e.id === 'user') || {
    pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, min: 0
  };
  const win = teamScore > oppScore;

  if (win) pc.record.w += 1;
  else pc.record.l += 1;

  const t = pc.totals;
  t.gp += 1;
  t.pts += line.pts;
  t.reb += line.reb;
  t.ast += line.ast;
  t.stl += line.stl;
  t.blk += line.blk;
  t.fgm += line.fgm;
  t.fga += line.fga;
  t.tpm += line.tpm;

  const rating = clamp(
    6.0 +
      (line.pts - 10) * 0.14 +
      line.reb * 0.12 +
      line.ast * 0.14 +
      line.stl * 0.2 +
      line.blk * 0.2 +
      (win ? 1.0 : -0.5),
    3.5,
    10
  );

  const divMult = pc.division === 1 ? 1.6 : pc.division === 2 ? 1.0 : 0.6;
  const earnings =
    Math.round(
      ((line.pts * 110 + line.reb * 40 + line.ast * 45 + (win ? 700 : 150) + pc.player.reputation * 35) * divMult) / 100
    ) * 100;
  pc.player.nil += earnings;
  pc.player.reputation = clamp(
    pc.player.reputation + line.pts * 0.12 + (win ? 0.8 : 0.15) + (rating >= 8.5 ? 1 : 0),
    0,
    100
  );
  pc.player.tp += 3 + (win ? 1 : 0);
  pc.updatedAt = Date.now();

  pc.gameLog.push({
    week: week + 1,
    oppId,
    win,
    teamScore,
    oppScore,
    line: { pts: line.pts, reb: line.reb, ast: line.ast, stl: line.stl, blk: line.blk },
    rating
  });

  let seasonEnd = null;
  if (league.week >= league.schedule.length) {
    seasonEnd = finishPlayerSeason(pc, rng);
  }

  return {
    mode: 'player',
    back: 'Player',
    teamName: team.name,
    oppName: opp.name,
    teamShort: team.short,
    oppShort: opp.short,
    teamColors: team.colors,
    oppColors: opp.colors,
    teamScore,
    oppScore,
    win,
    line: {
      pts: line.pts,
      reb: line.reb,
      ast: line.ast,
      stl: line.stl,
      blk: line.blk,
      fgm: line.fgm,
      fga: line.fga,
      tpm: line.tpm,
      min: line.min
    },
    rating,
    earnings,
    weekLabel: `GAME ${week + 1} OF ${league.schedule.length}`,
    note: seasonEnd ? buildPlayerSeasonNote(seasonEnd) : '',
    awards: seasonEnd ? seasonEnd.awards : [],
    careerOver: seasonEnd ? seasonEnd.careerOver : false,
    seasonEnd
  };
}

function buildPlayerSeasonNote(seasonEnd) {
  const bits = [`SEASON ${seasonEnd.seasonNumber} COMPLETE · ${seasonEnd.entry.record} · ${seasonEnd.entry.finish}`];
  if (seasonEnd.awards.length) bits.push(`AWARDS: ${seasonEnd.awards.join(' · ')}`);
  if (seasonEnd.careerOver) bits.push('COLLEGE CAREER COMPLETE');
  return bits.join('\n');
}

export function finishPlayerSeason(pc, rng) {
  const t = pc.totals;
  const avg = playerAverages(t);
  const rows = standings(pc.league);
  const rank = rows.findIndex((r) => r.team.id === pc.teamId) + 1;
  const team = pc.league.teams.find((x) => x.id === pc.teamId);

  const awards = [];
  if (pc.year === 'FR' && avg.ppg >= 9) awards.push('FRESHMAN OF THE YEAR');
  if (avg.ppg >= 13.5 || avg.ppg + avg.rpg + avg.apg >= 23) awards.push('ALL-CONFERENCE FIRST TEAM');
  if (avg.ppg >= 19 && rank <= 4) awards.push('PLAYER OF THE YEAR');
  if (rank === 1) awards.push('REGULAR SEASON CHAMPION');

  if (awards.length) {
    pc.player.reputation = clamp(pc.player.reputation + 6 + awards.length * 3, 0, 100);
    pc.player.nil += 15000 + awards.length * 10000;
  }

  const entry = {
    season: pc.seasonNumber,
    year: pc.year,
    teamId: pc.teamId,
    teamName: team.name,
    division: pc.division,
    record: `${pc.record.w}-${pc.record.l}`,
    finish: `#${rank} OF 12`,
    gp: t.gp,
    totals: { ...t },
    averages: avg,
    awards,
    ovr: playerOvr(pc)
  };
  pc.history.push(entry);
  for (const a of awards) pc.awards.push(`YEAR ${pc.seasonNumber} · ${a}`);

  pc.player.stars = clamp(Math.floor((playerOvr(pc) - 40) / 9) + 1, 1, 5);

  const seasonNumber = pc.seasonNumber;
  const yearIdx = YEARS.indexOf(pc.year);
  let careerOver = false;

  if (yearIdx >= YEARS.length - 1) {
    pc.careerOver = true;
    careerOver = true;
  } else {
    pc.year = YEARS[yearIdx + 1];
    pc.seasonNumber += 1;
    resetLeagueForNewSeason(pc.league, rng);
    pc.week = 0;
    pc.record = { w: 0, l: 0 };
    pc.totals = { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0 };
    pc.gameLog = [];
  }
  pc.updatedAt = Date.now();

  return { awards, avg, rank, entry, careerOver, seasonNumber };
}

// ---------------------------------------------------------------- coach career

export function createCoachCareer(save, { teamId, seed }) {
  const rng = makeRng(seed || randomSeed());
  const baseTeam = TEAM_BY_ID[teamId];
  const division = baseTeam.division;
  const league = makeLeague(rng, division);
  const team = league.teams.find((t) => t.id === teamId);
  const info = DIVISION_INFO[division];

  const cc = {
    mode: 'coach',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    teamId,
    division,
    league,
    lineup: autoLineup(team),
    strategy: { ...DEFAULT_STRATEGY },
    nilBudget: info.budget,
    recruits: makeRecruits(rng, division, baseTeam.prestige, 8, collectNames(league)),
    week: 0,
    phase: 'regular',
    tournament: null,
    record: { w: 0, l: 0 },
    trainedWeek: -1,
    seasonNumber: 1,
    history: [],
    awards: null,
    recap: null
  };
  save.coach = cc;
  return cc;
}

function recruitNames(cc) {
  const names = collectNames(cc.league);
  for (const r of cc.recruits || []) names.add(r.name);
  return names;
}

function refreshRecruits(cc, rng, count) {
  const team = userTeam(cc);
  const fresh = makeRecruits(rng, cc.division, team.prestige, count, recruitNames(cc));
  cc.recruits.push(...fresh);
  while (cc.recruits.length > 8) cc.recruits.shift();
}

export function computeLeagueAwards(league, userTeamId) {
  const rows = standings(league);
  const candidates = [];
  for (const t of league.teams) {
    for (const p of t.roster) {
      if (p.stats.gp < 5) continue;
      const ppg = p.stats.pts / p.stats.gp;
      const rpg = p.stats.reb / p.stats.gp;
      const apg = p.stats.ast / p.stats.gp;
      candidates.push({ p, team: t, ppg, rpg, apg, score: ppg + rpg * 0.6 + apg * 0.7 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const fmt = (c) => ({
    name: c.p.name,
    pos: c.p.pos,
    team: c.team.short,
    teamName: c.team.name,
    ppg: c.ppg,
    rpg: c.rpg,
    apg: c.apg,
    stars: c.p.stars,
    ovr: c.p.ovr
  });
  return {
    poty: candidates.length ? fmt(candidates[0]) : null,
    allDivision: candidates.slice(0, 5).map(fmt),
    coty: rows[0] ? rows[0].team.name : '',
    userCoty: rows[0] ? rows[0].team.id === userTeamId : false,
    bestRecord: rows[0] ? `${rows[0].w}-${rows[0].l}` : ''
  };
}

export function coachPlayWeek(save, cc) {
  if (cc.phase !== 'regular' || cc.week >= cc.league.schedule.length) return null;
  const rng = makeRng(randomSeed());
  const team = userTeam(cc);
  const starters = getStarters(cc);

  const round = playLeagueRound(cc.league, cc.week, rng, {
    userId: cc.teamId,
    userLineup: starters,
    userStrategy: cc.strategy
  });
  const g = round.featured;
  cc.week += 1;
  cc.league.week = cc.week;
  cc.record.w = team.record.w;
  cc.record.l = team.record.l;

  const userIsHome = g.homeId === cc.teamId;
  const teamScore = userIsHome ? g.homeScore : g.awayScore;
  const oppScore = userIsHome ? g.awayScore : g.homeScore;
  const oppId = userIsHome ? g.awayId : g.homeId;
  const opp = cc.league.teams.find((t) => t.id === oppId);
  const win = teamScore > oppScore;

  const info = DIVISION_INFO[cc.division];
  if (win) cc.nilBudget += info.winBonus;

  refreshRecruits(cc, rng, 2);

  let note = '';
  let phaseNote = '';
  if (cc.week >= cc.league.schedule.length) {
    cc.phase = 'tournament';
    cc.tournament = buildTournament(cc.league);
    cc.awards = computeLeagueAwards(cc.league, cc.teamId);
    const seed = cc.tournament.seeds.indexOf(cc.teamId) + 1;
    phaseNote = seed > 0 ? `REGULAR SEASON COMPLETE — TOURNAMENT SEED #${seed}` : 'REGULAR SEASON COMPLETE — MISSED THE TOURNAMENT';
  }
  note = phaseNote;
  cc.updatedAt = Date.now();

  return {
    mode: 'coach',
    back: 'Coach',
    teamName: team.name,
    oppName: opp.name,
    teamShort: team.short,
    oppShort: opp.short,
    teamColors: team.colors,
    oppColors: opp.colors,
    teamScore,
    oppScore,
    win,
    box: userIsHome ? g.homeBox : g.awayBox,
    note,
    weekLabel: `GAME ${cc.week} OF ${cc.league.schedule.length}`
  };
}

export function coachPlayTournament(save, cc) {
  if (cc.phase !== 'tournament' || !cc.tournament || cc.tournament.champion) return null;
  const rng = makeRng(randomSeed());
  const team = userTeam(cc);
  const res = playTournamentRound(cc.league, cc.tournament, cc.teamId, rng, {
    userLineup: getStarters(cc),
    userStrategy: cc.strategy
  });

  let note = '';
  let result = null;
  if (res.featured) {
    const g = res.featured;
    const userIsHome = g.userIsHome;
    const teamScore = userIsHome ? g.homeScore : g.awayScore;
    const oppScore = userIsHome ? g.awayScore : g.homeScore;
    const oppId = userIsHome ? g.awayId : g.homeId;
    const opp = cc.league.teams.find((t) => t.id === oppId);
    const win = teamScore > oppScore;

    if (res.champion) {
      note = res.champion === cc.teamId ? 'DIVISION CHAMPIONS! CUT DOWN THE NETS!' : `TOURNAMENT COMPLETE — ${teamName(cc, res.champion)} WIN THE TITLE`;
      if (res.champion === cc.teamId) cc.nilBudget += DIVISION_INFO[cc.division].champBonus;
    } else if (!win) {
      note = `ELIMINATED IN THE ${res.roundName}`;
    } else {
      note = `${res.roundName} WIN — ADVANCING`;
    }

    result = {
      mode: 'coach',
      back: 'Coach',
      teamName: team.name,
      oppName: opp.name,
      teamShort: team.short,
      oppShort: opp.short,
      teamColors: team.colors,
      oppColors: opp.colors,
      teamScore,
      oppScore,
      win,
      box: userIsHome ? g.homeBox : g.awayBox,
      note,
      weekLabel: res.roundName
    };
  }
  cc.updatedAt = Date.now();
  return result;
}

export function coachSimTournamentRound(cc) {
  if (cc.phase !== 'tournament' || !cc.tournament || cc.tournament.champion) return;
  const rng = makeRng(randomSeed());
  const res = playTournamentRound(cc.league, cc.tournament, null, rng, {});
  cc.updatedAt = Date.now();
  return res;
}

export function coachSimToChampion(cc) {
  if (!cc.tournament || cc.tournament.champion) return;
  simulateTournamentToEnd(cc.league, cc.tournament, makeRng(randomSeed()));
  cc.updatedAt = Date.now();
}

function tournamentFinish(t, userId) {
  if (!t || !t.seeds.includes(userId)) return 'MISSED TOURNAMENT';
  if (t.champion === userId) return 'DIVISION CHAMPIONS';
  for (let i = 0; i < t.rounds.length; i++) {
    for (const m of t.rounds[i].matchups) {
      if ((m.a === userId || m.b === userId) && m.winner && m.winner !== userId) {
        return `ELIMINATED IN ${t.rounds[i].name}`;
      }
    }
  }
  return 'TOURNAMENT COMPLETE';
}

export function coachFinishSeason(save, cc) {
  const rng = makeRng(randomSeed());
  const team = userTeam(cc);
  const info = DIVISION_INFO[cc.division];
  const t = cc.tournament;
  const champion = t ? t.champion : null;
  const champ = champion === cc.teamId;
  const rows = standings(cc.league);
  const regFinish = rows.findIndex((r) => r.team.id === cc.teamId) + 1;
  const awards = cc.awards || computeLeagueAwards(cc.league, cc.teamId);
  const finishText = tournamentFinish(t, cc.teamId);

  cc.nilBudget +=
    info.seasonBonus +
    cc.record.w * Math.round(info.winBonus * 0.5) +
    (champ ? info.champBonus : 0);
  if (champ && team.prestige < 5) team.prestige += 1;

  const entry = {
    season: cc.seasonNumber,
    teamId: cc.teamId,
    teamName: team.name,
    division: cc.division,
    record: `${cc.record.w}-${cc.record.l}`,
    regFinish: `#${regFinish} OF 12`,
    tournament: finishText,
    champion: champion ? teamName(cc, champion) : null,
    poty: awards.poty,
    coty: awards.coty,
    userCoty: awards.userCoty,
    allDivision: awards.allDivision
  };
  cc.history.push(entry);

  cc.recap = {
    season: cc.seasonNumber,
    teamName: team.name,
    record: entry.record,
    regFinish: entry.regFinish,
    tournament: entry.tournament,
    champion: entry.champion,
    poty: awards.poty,
    coty: awards.coty,
    userCoty: awards.userCoty,
    allDivision: awards.allDivision,
    nilBudget: cc.nilBudget
  };

  resetLeagueForNewSeason(cc.league, rng);
  const newTeam = userTeam(cc);
  cc.week = 0;
  cc.phase = 'regular';
  cc.tournament = null;
  cc.record = { w: 0, l: 0 };
  cc.trainedWeek = -1;
  cc.seasonNumber += 1;
  cc.lineup = autoLineup(newTeam);
  cc.recruits = makeRecruits(rng, cc.division, newTeam.prestige, 8, collectNames(cc.league));
  cc.awards = null;
  cc.updatedAt = Date.now();
  return cc.recap;
}

export function coachSignRecruit(save, cc, recruitId) {
  const team = userTeam(cc);
  const idx = cc.recruits.findIndex((r) => r.id === recruitId);
  if (idx < 0) return { ok: false, msg: 'Recruit not found' };
  const r = cc.recruits[idx];
  if (team.roster.length >= 12) return { ok: false, msg: 'Roster full — release a player first' };
  if (cc.nilBudget < r.ask) return { ok: false, msg: 'Not enough NIL budget' };

  const price = r.ask;
  cc.nilBudget -= price;
  cc.recruits.splice(idx, 1);
  delete r.ask;
  delete r.recruit;
  r.year = 'FR';
  r.stats = emptyStats();
  r.teamId = cc.teamId;
  r.signedSeason = cc.seasonNumber;
  r.bio = `Signed Year ${cc.seasonNumber} · ${r.stars}★ · ${r.archetype} · ${r.hometown}`;
  team.roster.push(r);
  cc.updatedAt = Date.now();
  return { ok: true, msg: `${r.name} signed for $${Math.round(price / 1000)}K NIL!` };
}

export function coachReleasePlayer(save, cc, playerId) {
  const team = userTeam(cc);
  if (team.roster.length <= 8) return { ok: false, msg: 'Need at least 8 players on the roster' };
  const idx = team.roster.findIndex((p) => p.id === playerId);
  if (idx < 0) return { ok: false, msg: 'Player not found' };
  const [p] = team.roster.splice(idx, 1);
  if (cc.lineup.includes(playerId)) cc.lineup = autoLineup(team);
  cc.updatedAt = Date.now();
  return { ok: true, msg: `${p.name} released` };
}

export function coachSwapStarter(cc, slot, playerId) {
  const team = userTeam(cc);
  if (!team.roster.some((p) => p.id === playerId)) return;
  if (slot < 0 || slot >= 5) return;
  const lineup = [...cc.lineup];
  while (lineup.length < 5) lineup.push(team.roster[0].id);
  const existing = lineup.indexOf(playerId);
  const old = lineup[slot];
  if (existing === slot) return;
  if (existing >= 0) lineup[existing] = old;
  lineup[slot] = playerId;
  cc.lineup = lineup.slice(0, 5);
  cc.updatedAt = Date.now();
}

export function coachTrain(cc, focus) {
  if (cc.trainedWeek === cc.week) return { ok: false, msg: 'Already trained this week' };
  const rng = makeRng(randomSeed());
  const team = userTeam(cc);
  let boosted = 0;
  for (const p of team.roster) {
    let targets = [];
    if (focus === 'shooting') {
      if (['PG', 'SG', 'SF'].includes(p.pos)) targets = ['shooting'];
    } else if (focus === 'bigs') {
      if (['PF', 'C'].includes(p.pos)) targets = ['finishing', 'rebounding'];
    } else if (focus === 'defense') targets = ['defense'];
    else if (focus === 'conditioning') targets = ['speed'];
    else if (focus === 'film') targets = ['passing'];

    for (const a of targets) {
      if (p.attrs[a] < 95) {
        const gain = 1 + (rng.chance(0.15) ? 1 : 0);
        p.attrs[a] = Math.min(95, p.attrs[a] + gain);
        boosted += 1;
      }
    }
    p.ovr = overall(p);
  }
  cc.trainedWeek = cc.week;
  cc.updatedAt = Date.now();
  return { ok: true, msg: `${TRAINING_LABELS[focus]}: ${boosted} attribute boosts`, boosted };
}

export function coachSetStrategy(cc, key, value) {
  if (!cc.strategy) cc.strategy = { ...DEFAULT_STRATEGY };
  cc.strategy[key] = value;
  cc.updatedAt = Date.now();
}
