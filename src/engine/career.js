// Career flow: creating careers, playing games, training, recruiting,
// seasons, tournaments, awards and progression.

import { TEAM_BY_ID, TEAMS, teamsByDivision } from '../data/teams.js';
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
  teamOverall,
  emptyStats,
  resetLeagueForNewSeason,
  collectNames,
  clamp
} from './model.js';
import { makeRng, randomSeed } from './rng.js';
import { archiveChampion, recordGames } from './records.js';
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

export const FACILITY_LEVEL_CAP = 3;

export const FACILITIES = [
  {
    key: 'assistants',
    label: 'ASSISTANT COACHES',
    focus: 'NIL-funded recruiting staff',
    bonusUnit: 'RECRUIT INTEREST / WEEK',
    bonusPerLevel: 2,
    costs: [12000, 22000, 36000]
  },
  {
    key: 'shootingGym',
    label: 'SHOOTING GYM',
    focus: 'Guard and wing shooting drills',
    bonusUnit: 'SHOOTING POINT / PLAYER',
    bonusPerLevel: 1,
    costs: [10000, 18000, 30000]
  },
  {
    key: 'weightRoom',
    label: 'WEIGHT ROOM',
    focus: 'Big man and conditioning sessions',
    bonusUnit: 'TRAINING POINT / PLAYER',
    bonusPerLevel: 1,
    costs: [12000, 22000, 36000]
  },
  {
    key: 'filmRoom',
    label: 'FILM ROOM',
    focus: 'Defense and film-study sessions',
    bonusUnit: 'TRAINING POINT / PLAYER',
    bonusPerLevel: 1,
    costs: [8000, 16000, 26000]
  }
];

export function ensureCoachFacilities(cc) {
  if (!cc) return false;
  const current = cc.facilities && typeof cc.facilities === 'object' ? cc.facilities : {};
  const facilities = {};
  let changed = !cc.facilities || typeof cc.facilities !== 'object';
  for (const facility of FACILITIES) {
    const raw = Number(current[facility.key]);
    const level = Number.isFinite(raw) ? clamp(Math.floor(raw), 0, FACILITY_LEVEL_CAP) : 0;
    facilities[facility.key] = level;
    if (current[facility.key] !== level) changed = true;
  }
  if (Object.keys(current).length !== FACILITIES.length) changed = true;
  if (changed) {
    cc.facilities = facilities;
    cc.updatedAt = Date.now();
  }
  return changed;
}

export function facilityUpgradeCost(key, level) {
  const facility = FACILITIES.find((entry) => entry.key === key);
  return facility && level >= 0 && level < FACILITY_LEVEL_CAP ? facility.costs[level] : 0;
}

export function coachUpgradeFacility(cc, key) {
  const facility = FACILITIES.find((entry) => entry.key === key);
  if (!facility) return { ok: false, msg: 'Facility not found' };
  ensureCoachFacilities(cc);
  const level = cc.facilities[key];
  if (level >= FACILITY_LEVEL_CAP) return { ok: false, msg: `${facility.label} is already at max level` };
  const cost = facility.costs[level];
  if (cc.nilBudget < cost) return { ok: false, msg: 'Not enough NIL budget for this upgrade' };
  cc.nilBudget -= cost;
  cc.facilities[key] = level + 1;
  cc.updatedAt = Date.now();
  return { ok: true, msg: `${facility.label} upgraded to level ${level + 1}.`, cost, level: level + 1 };
}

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

export function playerTournamentPressure(pc) {
  const team = pc.league.teams.find((candidate) => candidate.id === pc.teamId);
  const experience = (pc.history || []).length;
  if (!team) return { pressure: 0, reliance: 0, experience, penalty: 0 };
  const reliance = clamp(Math.round(52 + (playerOvr(pc) - teamOverall(team)) * 2.4), 18, 100);
  const pressure = clamp(Math.round(reliance * Math.pow(0.46, experience)), 0, 100);
  return { pressure, reliance, experience, penalty: Math.round(pressure / 50) };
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
    phase: 'regular',
    tournament: null,
    tournamentIntroShown: false,
    record: { w: 0, l: 0 },
    totals: { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0 },
    gameLog: [],
    history: [],
    awards: [],
    awardsCeremony: null,
    awardsCeremonyPending: false,
    decisionPending: false,
    transferOffers: [],
    draftResult: null,
    draftResultPending: false,
    careerExit: null,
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

function playerLineup(pc, pressure = 0) {
  const team = pc.league.teams.find((t) => t.id === pc.teamId);
  const penalty = Math.round(pressure / 50);
  const attrs = { ...pc.player.attrs };
  for (const attr of ['shooting', 'finishing', 'passing']) attrs[attr] = Math.max(25, attrs[attr] - penalty);
  const virtual = {
    id: 'user',
    name: pc.player.name,
    pos: pc.player.pos,
    year: pc.year,
    attrs,
    ovr: overall({ pos: pc.player.pos, attrs }),
    isVirtual: true
  };
  const lineup = [...team.roster].sort((a, b) => b.ovr - a.ovr).slice(0, 5);
  lineup.sort((a, b) => a.ovr - b.ovr);
  lineup[0] = virtual;
  return lineup;
}

function addPlayerLineToTotals(pc, line) {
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
}

function rewardPlayerGame(pc, line, win) {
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
  return { rating, earnings };
}

export function playPlayerGame(save, pc) {
  if (pc.phase === 'tournament' || pc.phase === 'complete') return null;
  const rng = makeRng(randomSeed());
  const league = pc.league;
  const week = league.week;
  if (week >= league.schedule.length) return null;

  const team = league.teams.find((t) => t.id === pc.teamId);
  const round = playLeagueRound(league, week, rng, {
    userId: pc.teamId,
    userLineup: playerLineup(pc),
    userStrategy: null
  });
  const g = round.featured;
  recordGames(save, round.games, pc, 'player');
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
  addPlayerLineToTotals(pc, line);
  const { rating, earnings } = rewardPlayerGame(pc, line, win);

  pc.gameLog.push({
    week: week + 1,
    oppId,
    win,
    teamScore,
    oppScore,
    line: { pts: line.pts, reb: line.reb, ast: line.ast, stl: line.stl, blk: line.blk },
    rating
  });

  let note = '';
  if (league.week >= league.schedule.length) {
    pc.phase = 'tournament';
    pc.tournament = buildTournament(league);
    pc.tournamentIntroShown = false;
    const seed = pc.tournament.seeds.indexOf(pc.teamId) + 1;
    note = seed > 0
      ? `REGULAR SEASON COMPLETE · TOURNAMENT SEED #${seed}`
      : 'REGULAR SEASON COMPLETE · MISSED THE TOP EIGHT';
  }
  pc.updatedAt = Date.now();

  return {
    mode: 'player',
    back: 'Player',
    teamName: team.name,
    oppName: opp.name,
    teamShort: team.short,
    oppShort: opp.short,
    teamColors: team.colors,
    oppColors: opp.colors,
    arenaColors: userIsHome ? team.colors : opp.colors,
    teamScore,
    oppScore,
    win,
    box,
    oppBox: userIsHome ? g.awayBox : g.homeBox,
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
    note,
    awards: [],
    careerOver: false,
    seasonEnd: null
  };
}

function playerTournamentFinish(pc) {
  const t = pc.tournament;
  if (!t || !t.seeds.includes(pc.teamId)) return 'MISSED TOURNAMENT';
  if (t.champion === pc.teamId) return 'DIVISION CHAMPION';
  for (const round of t.rounds) {
    for (const m of round.matchups) {
      if ((m.a === pc.teamId || m.b === pc.teamId) && m.winner && m.winner !== pc.teamId) {
        return `ELIMINATED IN ${round.name}`;
      }
    }
  }
  return 'TOURNAMENT COMPLETE';
}

export function playPlayerTournamentRound(save, pc) {
  if (pc.phase !== 'tournament' || !pc.tournament || pc.tournament.champion) return null;
  const t = pc.tournament;
  const round = t.rounds[t.round];
  if (!round || !round.matchups.some((m) => m.a === pc.teamId || m.b === pc.teamId)) return null;

  const rng = makeRng(randomSeed());
  const team = pc.league.teams.find((candidate) => candidate.id === pc.teamId);
  const pressure = playerTournamentPressure(pc);
  const played = playTournamentRound(pc.league, t, pc.teamId, rng, {
    userLineup: playerLineup(pc, pressure.pressure),
    userStrategy: null
  });
  recordGames(save, played.games, pc, 'player');
  const g = played.featured;
  if (!g) return null;

  const userIsHome = g.userIsHome;
  const teamScore = userIsHome ? g.homeScore : g.awayScore;
  const oppScore = userIsHome ? g.awayScore : g.homeScore;
  const oppId = userIsHome ? g.awayId : g.homeId;
  const opp = pc.league.teams.find((candidate) => candidate.id === oppId);
  const box = userIsHome ? g.homeBox : g.awayBox;
  const line = box.find((entry) => entry.id === 'user') || {
    pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, min: 0
  };
  const win = teamScore > oppScore;
  addPlayerLineToTotals(pc, line);
  const { rating, earnings } = rewardPlayerGame(pc, line, win);
  pc.gameLog.push({
    week: pc.league.schedule.length + t.round,
    phase: 'tournament',
    tournamentRound: played.roundName,
    oppId,
    win,
    teamScore,
    oppScore,
    line: { pts: line.pts, reb: line.reb, ast: line.ast, stl: line.stl, blk: line.blk },
    rating
  });

  let seasonEnd = null;
  if (played.champion) seasonEnd = finishPlayerSeason(pc, rng, save);
  pc.updatedAt = Date.now();

  let note = '';
  if (seasonEnd) note = buildPlayerSeasonNote(seasonEnd);
  else note = win ? `${played.roundName} WIN · ADVANCING` : `ELIMINATED IN ${played.roundName}`;
  note += `\nNIL EARNINGS +$${Math.round(earnings / 100) / 10}K`;

  return {
    mode: 'player',
    back: 'Player',
    tournamentRound: true,
    pressure: pressure.pressure,
    pressurePenalty: pressure.penalty,
    championship: !!(seasonEnd && seasonEnd.champion),
    championshipBonus: seasonEnd ? seasonEnd.championBonus : 0,
    teamName: team.name,
    oppName: opp.name,
    teamShort: team.short,
    oppShort: opp.short,
    teamColors: team.colors,
    oppColors: opp.colors,
    arenaColors: userIsHome ? team.colors : opp.colors,
    teamScore,
    oppScore,
    win,
    box,
    oppBox: userIsHome ? g.awayBox : g.homeBox,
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
    weekLabel: played.roundName,
    note,
    awards: seasonEnd ? seasonEnd.awards : [],
    careerOver: seasonEnd ? seasonEnd.careerOver : false,
    seasonEnd
  };
}

export function simulatePlayerTournamentRound(save, pc) {
  if (pc.phase !== 'tournament' || !pc.tournament || pc.tournament.champion) return null;
  const t = pc.tournament;
  const round = t.rounds[t.round];
  if (!round || round.matchups.some((m) => m.a === pc.teamId || m.b === pc.teamId)) return null;

  const rng = makeRng(randomSeed());
  const played = playTournamentRound(pc.league, t, null, rng, {});
  recordGames(save, played.games, pc, 'player');
  const seasonEnd = played.champion ? finishPlayerSeason(pc, rng, save) : null;
  pc.updatedAt = Date.now();
  return { roundName: played.roundName, champion: played.champion, seasonEnd };
}

function buildPlayerSeasonNote(seasonEnd) {
  const bits = [`SEASON ${seasonEnd.seasonNumber} COMPLETE · ${seasonEnd.entry.record} · ${seasonEnd.entry.finish}`];
  bits.push(`TOURNAMENT: ${seasonEnd.entry.tournament}`);
  if (seasonEnd.champion) bits.push(`CHAMPIONSHIP NIL BONUS +$${Math.round(seasonEnd.championBonus / 1000)}K`);
  if (seasonEnd.awards.length) bits.push(`AWARDS: ${seasonEnd.awards.join(' · ')}`);
  if (seasonEnd.finalYear) bits.push('FINAL COLLEGE SEASON · OFFSEASON DECISION NEXT');
  return bits.join('\n');
}

function generatePlayerTransferOffers(pc, rng, averages, awards = []) {
  const ovr = playerOvr(pc);
  const reputation = clamp(Number(pc.player.reputation) || 0, 0, 100);
  const performance =
    averages.ppg * 0.9 +
    averages.rpg * 0.35 +
    averages.apg * 0.5 +
    averages.spg * 0.4 +
    averages.bpg * 0.4 +
    awards.length * 2.5;
  const marketScore = ovr * 0.72 + reputation * 0.18 + performance;
  const targetDivision = marketScore >= 81 ? 1 : marketScore >= 65 ? 2 : 3;
  const targetPrestige = clamp(Math.round((ovr - 40) / 14 + reputation / 45 + performance / 20), 1, 5);
  const divisionOrder = [targetDivision, Math.min(3, targetDivision + 1), Math.max(1, targetDivision - 1)];
  const selected = new Set([pc.teamId]);
  const offers = [];

  for (const division of divisionOrder) {
    const candidates = TEAMS.filter((team) => team.division === division && !selected.has(team.id));
    const ranked = candidates
      .map((team) => ({
        team,
        score: -Math.abs(team.prestige - targetPrestige) * 3 + rng.range(-2, 2)
      }))
      .sort((a, b) => b.score - a.score);
    const program = ranked.length ? ranked[0].team : null;
    if (!program) continue;
    selected.add(program.id);

    const depthEstimate = DIVISION_INFO[program.division].base + (program.prestige - 3) * 3 + 12;
    const roleGap = ovr - depthEstimate;
    const projectedRole = roleGap >= 9
      ? 'PROJECTED STARTER'
      : roleGap >= 3
        ? 'STARTING BATTLE'
        : roleGap >= -5
          ? 'ROTATION ROLE'
          : 'DEVELOPMENT ROLE';
    const basePackage =
      ovr * 450 +
      reputation * 220 +
      averages.ppg * 900 +
      averages.rpg * 450 +
      averages.apg * 600 +
      awards.length * 4500 +
      program.prestige * 3500;
    const divisionMultiplier = program.division === 1 ? 1.55 : program.division === 2 ? 1 : 0.65;
    const prestigeMultiplier = 0.8 + program.prestige * 0.08;
    const nilPackage = clamp(Math.round((basePackage * divisionMultiplier * prestigeMultiplier) / 1000) * 1000, 5000, 200000);

    offers.push({
      teamId: program.id,
      teamName: program.name,
      teamShort: program.short,
      division: program.division,
      projectedRole,
      nilPackage,
      prestige: program.prestige
    });
  }

  return offers;
}

export function ensurePlayerTransferOffers(pc) {
  if (!pc) return false;
  const yearIdx = YEARS.indexOf(pc.year);
  if (!pc.decisionPending || yearIdx < 0 || yearIdx >= YEARS.length - 1) {
    if (Array.isArray(pc.transferOffers) && pc.transferOffers.length) {
      pc.transferOffers = [];
      return true;
    }
    return false;
  }

  if (Array.isArray(pc.transferOffers) && pc.transferOffers.length === 3) return false;
  const entry = pc.history && pc.history[pc.history.length - 1];
  if (!entry) return false;
  const savedOffers = Array.isArray(entry.transferOffers) && entry.transferOffers.length === 3
    ? entry.transferOffers
    : null;
  const averages = entry.averages || playerAverages(entry.totals || pc.totals || {});
  const awards = Array.isArray(entry.awards) ? entry.awards : [];
  const seed = ((Number(pc.createdAt) || 1) + (Number(entry.season || pc.seasonNumber) || 1) * 7919) >>> 0;
  pc.transferOffers = savedOffers
    ? savedOffers.map((offer) => ({ ...offer }))
    : generatePlayerTransferOffers(pc, makeRng(seed), averages, awards);
  entry.transferOffers = pc.transferOffers.map((offer) => ({ ...offer }));
  pc.updatedAt = Date.now();
  return true;
}

export function finishPlayerSeason(pc, rng, save) {
  if (!pc.tournament || !pc.tournament.champion) return null;
  const t = pc.totals;
  const avg = playerAverages(t);
  const rows = standings(pc.league);
  const rank = rows.findIndex((r) => r.team.id === pc.teamId) + 1;
  const team = pc.league.teams.find((x) => x.id === pc.teamId);
  const championId = pc.tournament.champion;
  const champion = championId === pc.teamId;
  const championTeam = pc.league.teams.find((entry) => entry.id === championId);
  const championBonus = champion ? DIVISION_INFO[pc.division].champBonus : 0;
  const seasonNumber = pc.seasonNumber;
  const honors = computeLeagueAwards(pc.league, pc.teamId, {
    id: 'user',
    name: pc.player.name,
    pos: pc.player.pos,
    year: pc.year,
    stars: pc.player.stars,
    ovr: playerOvr(pc),
    team: team.short,
    teamName: team.name,
    teamId: team.id,
    gp: avg.gp,
    ppg: avg.ppg,
    rpg: avg.rpg,
    apg: avg.apg
  });

  const awards = [];
  if (honors.freshman && honors.freshman.id === 'user') awards.push('FRESHMAN OF THE YEAR');
  if (honors.allDivisionFirst.some((player) => player.id === 'user')) awards.push('ALL-DIVISION FIRST TEAM');
  else if (honors.allDivisionSecond.some((player) => player.id === 'user')) awards.push('ALL-DIVISION SECOND TEAM');
  if (honors.poty && honors.poty.id === 'user') awards.push('PLAYER OF THE YEAR');
  if (rank === 1) awards.push('REGULAR SEASON CHAMPION');
  if (champion) awards.push('DIVISION TOURNAMENT CHAMPION');

  if (awards.length) {
    pc.player.reputation = clamp(pc.player.reputation + 6 + awards.length * 3, 0, 100);
    pc.player.nil += 15000 + awards.length * 10000;
  }
  pc.player.nil += championBonus;

  const tournament = playerTournamentFinish(pc);
  const entry = {
    season: seasonNumber,
    year: pc.year,
    teamId: pc.teamId,
    teamName: team.name,
    division: pc.division,
    record: `${pc.record.w}-${pc.record.l}`,
    finish: `#${rank} OF 12`,
    tournament,
    champion,
    championTeam: championTeam ? championTeam.name : '',
    gp: t.gp,
    totals: { ...t },
    averages: avg,
    awards,
    honors,
    ovr: playerOvr(pc)
  };
  const ceremony = {
    mode: 'player',
    season: seasonNumber,
    division: pc.division,
    teamName: team.name,
    playerName: pc.player.name,
    record: entry.record,
    awards: honors,
    champion: championTeam
      ? { id: championTeam.id, name: championTeam.name, short: championTeam.short, colors: [...championTeam.colors] }
      : null
  };
  entry.ceremony = ceremony;
  pc.history.push(entry);
  for (const a of awards) pc.awards.push(`YEAR ${seasonNumber} · ${a}`);
  if (championTeam) {
    archiveChampion(save, {
      mode: 'player',
      career: pc,
      champion: championTeam,
      record: `${championTeam.record.w}-${championTeam.record.l}`,
      awards: honors
    });
  }
  pc.awardsCeremony = ceremony;
  pc.awardsCeremonyPending = true;
  pc.decisionPending = true;
  pc.draftResult = null;
  pc.draftResultPending = false;
  pc.careerOver = false;
  pc.phase = 'offseason';

  pc.player.stars = clamp(Math.floor((playerOvr(pc) - 40) / 9) + 1, 1, 5);

  const yearIdx = YEARS.indexOf(pc.year);
  const finalYear = yearIdx >= YEARS.length - 1;
  pc.transferOffers = finalYear ? [] : generatePlayerTransferOffers(pc, rng, avg, awards);
  entry.transferOffers = pc.transferOffers.map((offer) => ({ ...offer }));
  pc.updatedAt = Date.now();

  return { awards, honors, avg, rank, entry, ceremony, careerOver: false, finalYear, seasonNumber, champion, championBonus };
}

export const PLAYER_DRAFT_REQUIREMENTS = { overall: 82, reputation: 55 };

export function playerDraftReport(pc) {
  const latestSeason = pc.history && pc.history[pc.history.length - 1];
  const averages = latestSeason && latestSeason.averages ? latestSeason.averages : playerAverages(pc.totals || {});
  const seasonAwards = latestSeason && Array.isArray(latestSeason.awards) ? latestSeason.awards : [];
  const ovr = playerOvr(pc);
  const reputation = Math.round(pc.player.reputation || 0);
  const eligible = ovr >= PLAYER_DRAFT_REQUIREMENTS.overall && reputation >= PLAYER_DRAFT_REQUIREMENTS.reputation;
  const standout = Object.entries(pc.player.attrs || {}).sort((a, b) => b[1] - a[1])[0] || ['versatility', ovr];
  const ppg = Number(averages.ppg || 0);
  const projection = !eligible
    ? 'NOT YET ELIGIBLE'
    : ovr >= 92 && reputation >= 80
      ? 'LOTTERY PICK'
      : ovr >= 87 && reputation >= 68
        ? 'FIRST ROUND'
        : 'SECOND ROUND';
  const feedback = eligible
    ? `${standout[0].toUpperCase()} ${standout[1]} · ${ppg.toFixed(1)} PPG · ${seasonAwards.length ? `${seasonAwards.length} SEASON HONOR${seasonAwards.length === 1 ? '' : 'S'}` : 'SCOUTS LIKE YOUR TWO-WAY UPSIDE'}.`
    : `SCOUTS REQUIRE OVR ${PLAYER_DRAFT_REQUIREMENTS.overall}+ AND REP ${PLAYER_DRAFT_REQUIREMENTS.reputation}+. CURRENT OVR ${ovr} · REP ${reputation}.`;
  return {
    eligible,
    overall: ovr,
    reputation,
    requiredOverall: PLAYER_DRAFT_REQUIREMENTS.overall,
    requiredReputation: PLAYER_DRAFT_REQUIREMENTS.reputation,
    projection,
    ppg,
    rpg: Number(averages.rpg || 0),
    apg: Number(averages.apg || 0),
    feedback
  };
}

function completePlayerCareer(pc, exit) {
  pc.careerExit = exit;
  pc.careerOver = true;
  pc.phase = 'complete';
  pc.decisionPending = false;
  pc.updatedAt = Date.now();
}

function startNextPlayerSeason(pc, rng, leagueReady = false) {
  const yearIdx = YEARS.indexOf(pc.year);
  if (yearIdx < 0 || yearIdx >= YEARS.length - 1) return false;
  if (!leagueReady) resetLeagueForNewSeason(pc.league, rng);
  pc.year = YEARS[yearIdx + 1];
  pc.seasonNumber += 1;
  pc.week = 0;
  pc.phase = 'regular';
  pc.tournament = null;
  pc.tournamentIntroShown = false;
  pc.record = { w: 0, l: 0 };
  pc.totals = { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0 };
  pc.gameLog = [];
  pc.decisionPending = false;
  pc.transferOffers = [];
  pc.draftResult = null;
  pc.draftResultPending = false;
  pc.careerExit = null;
  pc.careerOver = false;
  pc.updatedAt = Date.now();
  return true;
}

export function resolvePlayerDecision(pc, choice, teamId = null) {
  if (!pc || pc.phase !== 'offseason' || !pc.decisionPending) return { ok: false, msg: 'No offseason decision is pending.' };
  const entry = pc.history && pc.history[pc.history.length - 1];
  const currentTeam = pc.league.teams.find((team) => team.id === pc.teamId);
  if (!entry || !currentTeam) return { ok: false, msg: 'Player season data is unavailable.' };
  const yearIdx = YEARS.indexOf(pc.year);
  const rng = makeRng(randomSeed());

  if (choice === 'stay') {
    if (yearIdx >= YEARS.length - 1) {
      entry.decision = `COMPLETED COLLEGE CAREER AT ${currentTeam.name}`;
      completePlayerCareer(pc, 'graduated');
      return { ok: true, action: 'graduate', teamName: currentTeam.name };
    }
    entry.decision = `RETURNED TO ${currentTeam.name}`;
    startNextPlayerSeason(pc, rng);
    return { ok: true, action: 'stay', teamName: currentTeam.name };
  }

  if (choice === 'offer') {
    if (yearIdx < 0 || yearIdx >= YEARS.length - 1) return { ok: false, msg: 'No college eligibility remains for a transfer.' };
    const offer = (pc.transferOffers || []).find((candidate) => candidate.teamId === teamId);
    const destination = offer ? TEAM_BY_ID[offer.teamId] : null;
    if (!offer || !destination || destination.id === pc.teamId) return { ok: false, msg: 'That transfer offer is no longer available.' };

    const nilPackage = Math.max(0, Math.round(Number(offer.nilPackage) || 0));
    pc.player.nil += nilPackage;
    pc.league = makeLeague(rng, destination.division);
    pc.league.year = pc.seasonNumber + 1;
    pc.teamId = destination.id;
    pc.division = destination.division;
    entry.decision = `ACCEPTED TRANSFER OFFER FROM ${destination.name} · ${offer.projectedRole} · $${Math.round(nilPackage / 1000)}K NIL`;
    entry.transferOfferAccepted = {
      ...offer,
      fromTeamId: currentTeam.id,
      fromTeamName: currentTeam.name,
      acceptedSeason: pc.seasonNumber
    };
    startNextPlayerSeason(pc, rng, true);
    return { ok: true, action: 'offer', teamName: destination.name, nilPackage };
  }

  if (choice === 'draft') {
    const report = playerDraftReport(pc);
    if (!report.eligible) return { ok: false, msg: 'Draft eligibility requires the scout thresholds.' };
    const range = report.projection === 'LOTTERY PICK'
      ? [1, 14]
      : report.projection === 'FIRST ROUND'
        ? [15, 30]
        : [31, 60];
    const pick = rng.int(range[0], range[1]);
    const round = pick <= 30 ? 1 : 2;
    entry.decision = `DECLARED FOR PRO DRAFT · ROUND ${round} · PICK ${pick}`;
    entry.draftPick = pick;
    entry.draftRound = round;
    pc.draftResult = {
      playerName: pc.player.name,
      season: entry.season,
      college: currentTeam.name,
      pick,
      round,
      projection: report.projection,
      overall: report.overall,
      reputation: report.reputation,
      ppg: report.ppg,
      feedback: report.feedback
    };
    pc.draftResultPending = true;
    completePlayerCareer(pc, 'drafted');
    return { ok: true, action: 'draft', draftResult: pc.draftResult };
  }

  return { ok: false, msg: 'Choose a valid offseason decision.' };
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
    facilities: { assistants: 0, shootingGym: 0, weightRoom: 0, filmRoom: 0 },
    seasonNumber: 1,
    history: [],
    awards: null,
    awardsCeremony: null,
    awardsCeremonyPending: false,
    recap: null
  };
  ensureRecruitBattles(cc);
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
  ensureRecruitBattles(cc);
  while (cc.recruits.length > 8) cc.recruits.shift();
}

function hashSeed(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0 || 1;
}

function initializeRecruitBattle(cc, recruit) {
  const team = userTeam(cc);
  const rng = makeRng(hashSeed(`${cc.teamId}:${cc.seasonNumber}:${recruit.id}`));
  const rivals = rng
    .shuffle(cc.league.teams.filter((candidate) => candidate.id !== cc.teamId))
    .slice(0, 2)
    .map((candidate) => ({ teamId: candidate.id, interest: rng.int(30, 58) }));
  recruit.battle = {
    interest: clamp(34 + (team.prestige - 3) * 7 + rng.int(-5, 5), 15, 65),
    rivals,
    extraOffer: 0,
    startingPromise: false
  };
}

export function ensureRecruitBattles(cc) {
  let changed = false;
  for (const recruit of cc.recruits || []) {
    if (!recruit.battle || !Array.isArray(recruit.battle.rivals)) {
      initializeRecruitBattle(cc, recruit);
      changed = true;
    }
  }
  return changed;
}

export function recruitBidCost(recruit) {
  return Math.max(3000, Math.round((recruit.ask * 0.12) / 1000) * 1000);
}

export function canCommitRecruit(cc, recruit) {
  if (!recruit || !recruit.battle) return false;
  const team = userTeam(cc);
  if (!team || team.roster.length >= 12 || cc.nilBudget < recruit.ask) return false;
  const rivalLead = Math.max(0, ...recruit.battle.rivals.map((rival) => rival.interest));
  return recruit.battle.interest >= 68 && recruit.battle.interest >= rivalLead;
}

function advanceRecruitBattles(cc, rng) {
  ensureRecruitBattles(cc);
  ensureCoachFacilities(cc);
  const recruitingBonus = cc.facilities.assistants * 2;
  const lost = [];
  const lostIds = new Set();
  for (const recruit of cc.recruits) {
    const battle = recruit.battle;
    battle.interest = clamp(battle.interest + rng.int(1, 4) + recruitingBonus, 0, 100);
    for (const rival of battle.rivals) rival.interest = clamp(rival.interest + rng.int(3, 6), 0, 100);
    const leader = battle.rivals.reduce((best, rival) => (rival.interest > (best ? best.interest : 0) ? rival : best), null);
    if (leader && leader.interest >= 100 && leader.interest > battle.interest) {
      const program = cc.league.teams.find((candidate) => candidate.id === leader.teamId);
      lost.push(`${recruit.name} committed to ${program ? program.name : 'a rival program'}.`);
      lostIds.add(recruit.id);
    }
  }
  if (lostIds.size) cc.recruits = cc.recruits.filter((recruit) => !lostIds.has(recruit.id));
  return lost;
}

export function computeLeagueAwards(league, userTeamId, extraCandidate = null) {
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
  if (extraCandidate && extraCandidate.gp >= 5) {
    const team = league.teams.find((candidate) => candidate.id === extraCandidate.teamId);
    candidates.push({
      p: extraCandidate,
      team: team || { id: extraCandidate.teamId, short: extraCandidate.team, name: extraCandidate.teamName },
      ppg: extraCandidate.ppg,
      rpg: extraCandidate.rpg,
      apg: extraCandidate.apg,
      score: extraCandidate.ppg + extraCandidate.rpg * 0.6 + extraCandidate.apg * 0.7
    });
  }
  candidates.sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
  const fmt = (c) => ({
    id: c.p.id,
    name: c.p.name,
    pos: c.p.pos,
    year: c.p.year,
    team: c.team.short,
    teamName: c.team.name,
    teamId: c.team.id,
    ppg: c.ppg,
    rpg: c.rpg,
    apg: c.apg,
    stars: c.p.stars,
    ovr: c.p.ovr
  });
  const firstTeam = candidates.slice(0, 5).map(fmt);
  const secondTeam = candidates.slice(5, 10).map(fmt);
  const topFreshman = candidates.find((candidate) => candidate.p.year === 'FR');
  return {
    poty: candidates.length ? fmt(candidates[0]) : null,
    freshman: topFreshman ? fmt(topFreshman) : null,
    allDivisionFirst: firstTeam,
    allDivisionSecond: secondTeam,
    allDivision: [...firstTeam, ...secondTeam],
    coty: rows[0] ? rows[0].team.name : '',
    cotyTeamId: rows[0] ? rows[0].team.id : null,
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
  recordGames(save, round.games, cc, 'coach');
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
  const recruitingNews = advanceRecruitBattles(cc, rng);

  let note = '';
  let phaseNote = '';
  if (cc.week >= cc.league.schedule.length) {
    cc.phase = 'tournament';
    cc.tournament = buildTournament(cc.league);
    cc.awards = computeLeagueAwards(cc.league, cc.teamId);
    const seed = cc.tournament.seeds.indexOf(cc.teamId) + 1;
    phaseNote = seed > 0 ? `REGULAR SEASON COMPLETE — TOURNAMENT SEED #${seed}` : 'REGULAR SEASON COMPLETE — MISSED THE TOURNAMENT';
  }
  note = [phaseNote, ...recruitingNews].filter(Boolean).join('\n');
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
    arenaColors: userIsHome ? team.colors : opp.colors,
    teamScore,
    oppScore,
    win,
    box: userIsHome ? g.homeBox : g.awayBox,
    oppBox: userIsHome ? g.awayBox : g.homeBox,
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
  recordGames(save, res.games, cc, 'coach');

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
      tournamentRound: true,
      teamName: team.name,
      oppName: opp.name,
      teamShort: team.short,
      oppShort: opp.short,
      teamColors: team.colors,
      oppColors: opp.colors,
      arenaColors: userIsHome ? team.colors : opp.colors,
      teamScore,
      oppScore,
      win,
      box: userIsHome ? g.homeBox : g.awayBox,
      oppBox: userIsHome ? g.awayBox : g.homeBox,
      note,
      weekLabel: res.roundName
    };
  }
  cc.updatedAt = Date.now();
  return result;
}

export function coachSimTournamentRound(save, cc) {
  if (cc.phase !== 'tournament' || !cc.tournament || cc.tournament.champion) return;
  const rng = makeRng(randomSeed());
  const res = playTournamentRound(cc.league, cc.tournament, null, rng, {});
  recordGames(save, res.games, cc, 'coach');
  cc.updatedAt = Date.now();
  return res;
}

export function coachSimToChampion(save, cc) {
  if (!cc.tournament || cc.tournament.champion) return;
  const games = simulateTournamentToEnd(cc.league, cc.tournament, makeRng(randomSeed()));
  recordGames(save, games, cc, 'coach');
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

function makeTransferPortal(cc, rng) {
  const usedNames = collectNames(cc.league);
  const rivals = cc.league.teams.filter((team) => team.id !== cc.teamId);
  const transfers = [];
  for (let i = 0; i < 4; i++) {
    const player = makePlayer(rng, {
      division: cc.division,
      prestige: rng.int(2, 4),
      year: rng.pick(['SO', 'JR']),
      usedNames
    });
    const multiplier = cc.division === 1 ? 1 : cc.division === 2 ? 0.72 : 0.5;
    player.ask = Math.max(3000, Math.round(((player.ovr * 150 + player.stars * 1000) * multiplier) / 1000) * 1000);
    player.transfer = true;
    player.transferFrom = rng.pick(rivals).short;
    player.bio = `TRANSFER · ${player.year} · ${player.archetype} · ${player.hometown}`;
    transfers.push(player);
  }
  return transfers;
}

export function coachFinishSeason(save, cc) {
  const rng = makeRng(randomSeed());
  const team = userTeam(cc);
  const info = DIVISION_INFO[cc.division];
  const t = cc.tournament;
  const champion = t ? t.champion : null;
  const champ = champion === cc.teamId;
  const championTeam = cc.league.teams.find((candidate) => candidate.id === champion);
  const rows = standings(cc.league);
  const regFinish = rows.findIndex((r) => r.team.id === cc.teamId) + 1;
  const awards = computeLeagueAwards(cc.league, cc.teamId);
  const finishText = tournamentFinish(t, cc.teamId);

  cc.nilBudget +=
    info.seasonBonus +
    cc.record.w * Math.round(info.winBonus * 0.5) +
    (champ ? info.champBonus : 0);
  if (champ && team.prestige < 5) team.prestige += 1;

  const startingPlayers = new Set(cc.lineup || []);
  const projectedRoster = team.roster.filter((player) => player.year !== 'SR');
  const departureLimit = Math.min(2, Math.max(0, projectedRoster.length - 8));
  const unhappyCandidates = projectedRoster
    .filter((player) => !startingPlayers.has(player.id))
    .sort((a, b) => b.ovr - a.ovr);
  const unhappyDepartures = [];
  for (const player of unhappyCandidates) {
    if (unhappyDepartures.length >= departureLimit) break;
    const chance = 0.2 + (player.ovr >= teamOverall(team) - 2 ? 0.22 : 0) + (cc.record.l > cc.record.w ? 0.2 : 0);
    if (rng.chance(chance)) unhappyDepartures.push(player);
  }
  if (!unhappyDepartures.length && departureLimit > 0 && cc.record.l > cc.record.w && unhappyCandidates.length) {
    unhappyDepartures.push(unhappyCandidates[0]);
  }
  const departureIds = new Set(unhappyDepartures.map((player) => player.id));
  team.roster = team.roster.filter((player) => !departureIds.has(player.id));
  const departures = unhappyDepartures.map((player) => ({ name: player.name, reason: 'LOW PLAYING TIME' }));
  const transfers = makeTransferPortal(cc, rng);

  const entry = {
    season: cc.seasonNumber,
    teamId: cc.teamId,
    teamName: team.name,
    division: cc.division,
    record: `${cc.record.w}-${cc.record.l}`,
    regFinish: `#${regFinish} OF 12`,
    tournament: finishText,
    champion: champion ? teamName(cc, champion) : null,
    championId: champion,
    poty: awards.poty,
    freshman: awards.freshman,
    coty: awards.coty,
    cotyTeamId: awards.cotyTeamId,
    userCoty: awards.userCoty,
    allDivision: awards.allDivision,
    allDivisionFirst: awards.allDivisionFirst,
    allDivisionSecond: awards.allDivisionSecond
  };
  cc.history.push(entry);

  cc.recap = {
    season: cc.seasonNumber,
    teamName: team.name,
    record: entry.record,
    regFinish: entry.regFinish,
    tournament: entry.tournament,
    champion: entry.champion,
    championId: entry.championId,
    poty: awards.poty,
    freshman: awards.freshman,
    coty: awards.coty,
    userCoty: awards.userCoty,
    allDivision: awards.allDivision,
    allDivisionFirst: awards.allDivisionFirst,
    allDivisionSecond: awards.allDivisionSecond,
    nilBudget: cc.nilBudget,
    departures,
    portalCount: transfers.length
  };
  cc.awardsCeremony = {
    mode: 'coach',
    season: cc.seasonNumber,
    division: cc.division,
    teamName: team.name,
    record: entry.record,
    awards,
    champion: championTeam
      ? { id: championTeam.id, name: championTeam.name, short: championTeam.short, colors: [...championTeam.colors] }
      : null
  };
  cc.awardsCeremonyPending = true;
  if (championTeam) {
    archiveChampion(save, {
      mode: 'coach',
      career: cc,
      champion: championTeam,
      record: `${championTeam.record.w}-${championTeam.record.l}`,
      awards
    });
  }

  resetLeagueForNewSeason(cc.league, rng, { deferFillTeamId: cc.teamId });
  const newTeam = userTeam(cc);
  const usedNames = collectNames(cc.league);
  while (newTeam.roster.length < 8) {
    newTeam.roster.push(makePlayer(rng, { division: cc.division, prestige: newTeam.prestige, year: 'FR', usedNames, teamId: cc.teamId }));
  }
  cc.week = 0;
  cc.phase = 'offseason';
  cc.tournament = null;
  cc.record = { w: 0, l: 0 };
  cc.trainedWeek = -1;
  cc.seasonNumber += 1;
  cc.lineup = autoLineup(newTeam);
  cc.recruits = makeRecruits(rng, cc.division, newTeam.prestige, 8, collectNames(cc.league));
  ensureRecruitBattles(cc);
  cc.offseason = { transfers, departures, targetRoster: 10 };
  cc.awards = null;
  cc.updatedAt = Date.now();
  return cc.recap;
}

export function coachBidRecruit(cc, recruitId) {
  ensureRecruitBattles(cc);
  const recruit = (cc.recruits || []).find((candidate) => candidate.id === recruitId);
  if (!recruit) return { ok: false, msg: 'Recruit not found' };
  if (userTeam(cc).roster.length >= 12) return { ok: false, msg: 'Roster full — release a player first' };
  if (recruit.battle.interest >= 100) return { ok: false, msg: 'Your interest is already maxed out for this recruit' };
  const cost = recruitBidCost(recruit);
  if (cc.nilBudget < cost) return { ok: false, msg: 'Not enough NIL budget for another offer' };
  cc.nilBudget -= cost;
  recruit.battle.extraOffer += cost;
  recruit.battle.interest = clamp(recruit.battle.interest + 20, 0, 100);
  cc.updatedAt = Date.now();
  return { ok: true, msg: `Added $${Math.round(cost / 1000)}K to your NIL offer.` };
}

export function coachPromiseRecruit(cc, recruitId) {
  ensureRecruitBattles(cc);
  const recruit = (cc.recruits || []).find((candidate) => candidate.id === recruitId);
  if (!recruit) return { ok: false, msg: 'Recruit not found' };
  if (userTeam(cc).roster.length >= 12) return { ok: false, msg: 'Roster full — release a player first' };
  if (recruit.battle.startingPromise) return { ok: false, msg: 'You already promised this recruit a starting role' };
  recruit.battle.startingPromise = true;
  recruit.battle.interest = clamp(recruit.battle.interest + 25, 0, 100);
  cc.updatedAt = Date.now();
  return { ok: true, msg: 'Starting role promised — honor it when the recruit signs.' };
}

export function coachSignRecruit(save, cc, recruitId) {
  ensureRecruitBattles(cc);
  const team = userTeam(cc);
  const idx = (cc.recruits || []).findIndex((recruit) => recruit.id === recruitId);
  if (idx < 0) return { ok: false, msg: 'Recruit not found' };
  const recruit = cc.recruits[idx];
  if (team.roster.length >= 12) return { ok: false, msg: 'Roster full — release a player first' };
  if (cc.nilBudget < recruit.ask) return { ok: false, msg: 'Not enough NIL budget' };
  if (!canCommitRecruit(cc, recruit)) return { ok: false, msg: 'Build more interest and pass the rival programs to win this recruit.' };

  const price = recruit.ask;
  const promisedStarter = recruit.battle.startingPromise;
  cc.nilBudget -= price;
  cc.recruits.splice(idx, 1);
  delete recruit.ask;
  delete recruit.recruit;
  delete recruit.battle;
  recruit.year = 'FR';
  recruit.stats = emptyStats();
  recruit.teamId = cc.teamId;
  recruit.signedSeason = cc.seasonNumber;
  recruit.bio = `Signed Year ${cc.seasonNumber} · ${recruit.stars}★ · ${recruit.archetype} · ${recruit.hometown}`;
  team.roster.push(recruit);

  if (promisedStarter) {
    const lineup = (cc.lineup || []).filter((id) => team.roster.some((player) => player.id === id)).slice(0, 5);
    while (lineup.length < 5) {
      const next = team.roster.find((player) => !lineup.includes(player.id));
      if (!next) break;
      lineup.push(next.id);
    }
    let weakest = 0;
    for (let i = 1; i < lineup.length; i++) {
      const player = team.roster.find((candidate) => candidate.id === lineup[i]);
      const weakPlayer = team.roster.find((candidate) => candidate.id === lineup[weakest]);
      if (player && weakPlayer && player.ovr < weakPlayer.ovr) weakest = i;
    }
    lineup[weakest] = recruit.id;
    cc.lineup = lineup;
  } else if (!cc.lineup || cc.lineup.length !== 5) {
    cc.lineup = autoLineup(team);
  }
  cc.updatedAt = Date.now();
  return { ok: true, msg: `${recruit.name} committed for $${Math.round(price / 1000)}K NIL${promisedStarter ? ' with a starting role' : ''}!` };
}

export function coachSignTransfer(cc, transferId) {
  if (cc.phase !== 'offseason' || !cc.offseason) return { ok: false, msg: 'The transfer portal is closed' };
  const team = userTeam(cc);
  const idx = cc.offseason.transfers.findIndex((player) => player.id === transferId);
  if (idx < 0) return { ok: false, msg: 'Transfer no longer available' };
  if (team.roster.length >= 12) return { ok: false, msg: 'Roster full — no more portal spots' };
  const transfer = cc.offseason.transfers[idx];
  if (cc.nilBudget < transfer.ask) return { ok: false, msg: 'Not enough NIL budget for this transfer' };
  cc.nilBudget -= transfer.ask;
  cc.offseason.transfers.splice(idx, 1);
  delete transfer.ask;
  delete transfer.transfer;
  delete transfer.transferFrom;
  transfer.teamId = cc.teamId;
  transfer.signedSeason = cc.seasonNumber;
  transfer.stats = emptyStats();
  transfer.bio = `TRANSFER · ${transfer.year} · ${transfer.archetype} · ${transfer.hometown}`;
  team.roster.push(transfer);
  if (!cc.lineup || cc.lineup.length !== 5) cc.lineup = autoLineup(team);
  cc.updatedAt = Date.now();
  return { ok: true, msg: `${transfer.name} signed from the transfer portal.` };
}

export function coachStartNextSeason(cc) {
  if (cc.phase !== 'offseason') return false;
  cc.phase = 'regular';
  cc.offseason = null;
  cc.week = 0;
  cc.league.week = 0;
  if (!cc.lineup || cc.lineup.length !== 5) cc.lineup = autoLineup(userTeam(cc));
  cc.updatedAt = Date.now();
  return true;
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
  ensureCoachFacilities(cc);
  const rng = makeRng(randomSeed());
  const team = userTeam(cc);
  const trainingBonus = {
    shooting: cc.facilities.shootingGym,
    bigs: cc.facilities.weightRoom,
    conditioning: cc.facilities.weightRoom,
    defense: cc.facilities.filmRoom,
    film: cc.facilities.filmRoom
  }[focus] || 0;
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
        const gain = 1 + (rng.chance(0.15) ? 1 : 0) + trainingBonus;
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
