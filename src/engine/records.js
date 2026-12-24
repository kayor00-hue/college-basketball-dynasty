// Persistent record book data shared by player and coach careers.

const STATS = ['pts', 'reb', 'ast', 'stl', 'blk'];

function emptyRecordBook() {
  return {
    singleGame: { pts: null, reb: null, ast: null, stl: null, blk: null },
    careerTotals: {},
    champions: []
  };
}

export function ensureRecordBook(save) {
  if (!save.recordBook || typeof save.recordBook !== 'object') save.recordBook = emptyRecordBook();
  const defaults = emptyRecordBook();
  save.recordBook = {
    ...defaults,
    ...save.recordBook,
    singleGame: { ...defaults.singleGame, ...(save.recordBook.singleGame || {}) },
    careerTotals: save.recordBook.careerTotals && typeof save.recordBook.careerTotals === 'object'
      ? save.recordBook.careerTotals
      : {},
    champions: Array.isArray(save.recordBook.champions) ? save.recordBook.champions : []
  };
  return save.recordBook;
}

export function recordGames(save, games, career, mode) {
  if (!save || !career || !Array.isArray(games)) return;
  const book = ensureRecordBook(save);
  const teams = new Map((career.league && career.league.teams || []).map((team) => [team.id, team]));
  const careerId = career.createdAt || `${mode}:${career.teamId}`;
  const stage = career.phase === 'tournament' ? 'TOURNAMENT' : 'REGULAR SEASON';

  for (const game of games) {
    if (!game) continue;
    for (const side of ['home', 'away']) {
      const team = teams.get(game[`${side}Id`]);
      const teamShort = team ? team.short : '—';
      const rows = game[`${side}Box`] || [];
      for (const player of rows) {
        const createdPlayer = mode === 'player' && player.id === 'user';
        const name = createdPlayer ? career.player.name : player.name || 'PLAYER';
        const playerTeam = createdPlayer ? teams.get(career.teamId) : team;
        const playerTeamShort = playerTeam ? playerTeam.short : teamShort;
        const playerTeamName = playerTeam ? playerTeam.name : 'Unknown program';
        const identity = `${mode}:${careerId}:${createdPlayer ? 'created-player' : player.id || name}`;
        let total = book.careerTotals[identity];
        if (!total) {
          total = book.careerTotals[identity] = {
            id: identity,
            name,
            team: playerTeamShort,
            teamName: playerTeamName,
            division: career.division,
            mode,
            stats: { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 }
          };
        }
        total.name = name;
        total.team = playerTeamShort;
        total.teamName = playerTeamName;
        total.division = career.division;
        total.mode = mode;
        total.lastSeason = career.seasonNumber || 1;
        total.stats.gp += 1;

        for (const stat of STATS) {
          const value = Math.max(0, Math.round(Number(player[stat]) || 0));
          total.stats[stat] += value;
          const existing = book.singleGame[stat];
          if (value > 0 && (!existing || value > existing.value)) {
            book.singleGame[stat] = {
              value,
              name,
              team: playerTeamShort,
              teamName: playerTeamName,
              division: career.division,
              season: career.seasonNumber || 1,
              stage,
              mode
            };
          }
        }
      }
    }
  }
}

export function archiveChampion(save, { mode, career, champion, record, awards }) {
  if (!save || !career || !champion) return null;
  const book = ensureRecordBook(save);
  const careerId = career.createdAt || `${mode}:${career.teamId}`;
  const key = `${mode}:${careerId}:${career.seasonNumber || 1}`;
  const existing = book.champions.find((entry) => entry.key === key);
  if (existing) return existing;

  const entry = {
    key,
    mode,
    season: career.seasonNumber || 1,
    division: career.division,
    championId: champion.id,
    champion: champion.name,
    short: champion.short,
    colors: Array.isArray(champion.colors) ? [...champion.colors] : ['#d95f18', '#f3e3c8'],
    record: record || '',
    retiredBanner: true,
    userTeamId: career.teamId,
    userTeamName: (career.league.teams.find((team) => team.id === career.teamId) || {}).name || '',
    awards: awards || null
  };
  book.champions.push(entry);
  return entry;
}

export function careerRecordLeaders(save, stat) {
  const book = ensureRecordBook(save);
  return Object.values(book.careerTotals)
    .filter((entry) => entry && entry.stats && Number(entry.stats[stat]) > 0)
    .sort((a, b) => b.stats[stat] - a.stats[stat]);
}
