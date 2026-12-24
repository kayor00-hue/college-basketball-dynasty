// Save data on the device: settings plus the player career and coach career.

const KEY = 'cbd_save_v2';

export function defaultSave() {
  return {
    player: null,
    coach: null,
    settings: { muted: false, matchHighlights: true, quickTimeEvents: false },
    recordBook: {
      singleGame: { pts: null, reb: null, ast: null, stl: null, blk: null },
      careerTotals: {},
      champions: []
    },
    lastMode: null
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return defaultSave();
    return {
      ...defaultSave(),
      ...data,
      settings: { ...defaultSave().settings, ...(data.settings || {}) },
      recordBook: {
        ...defaultSave().recordBook,
        ...(data.recordBook || {}),
        singleGame: { ...defaultSave().recordBook.singleGame, ...((data.recordBook && data.recordBook.singleGame) || {}) },
        careerTotals: data.recordBook && data.recordBook.careerTotals && typeof data.recordBook.careerTotals === 'object'
          ? data.recordBook.careerTotals
          : {},
        champions: data.recordBook && Array.isArray(data.recordBook.champions) ? data.recordBook.champions : []
      }
    };
  } catch (e) {
    return defaultSave();
  }
}

export function saveState(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    // Private browsing or full storage: the game still plays for this session.
  }
}

export function updateSave(mutator) {
  const save = loadSave();
  const result = mutator(save);
  saveState(save);
  return result;
}

export function clearCareers() {
  const save = loadSave();
  save.player = null;
  save.coach = null;
  save.lastMode = null;
  saveState(save);
  return save;
}

export function touchCareer(save, mode) {
  save.lastMode = mode;
  if (save[mode]) save[mode].updatedAt = Date.now();
}

export function continueTarget(save) {
  const p = save && save.player;
  const c = save && save.coach;
  if (!p && !c) return null;
  if (save.lastMode === 'player' && p) return 'player';
  if (save.lastMode === 'coach' && c) return 'coach';
  if (p && c) return (p.updatedAt || 0) >= (c.updatedAt || 0) ? 'player' : 'coach';
  return p ? 'player' : 'coach';
}

export function careerSummary(save, mode) {
  const career = save && (mode === 'player' || mode === 'coach') ? save[mode] : null;
  if (!career) return mode === 'player' ? 'EMPTY PLAYER SLOT' : 'EMPTY COACH SLOT';
  const teams = career.league && Array.isArray(career.league.teams) ? career.league.teams : [];
  const team = teams.find((t) => t.id === career.teamId);
  const record = career.record || { w: 0, l: 0 };
  if (mode === 'player') {
    const name = career.player && career.player.name ? career.player.name : 'PLAYER CAREER';
    return `${name} · ${team ? team.short : 'COLLEGE'} · YEAR ${career.seasonNumber || 1} · ${record.w || 0}-${record.l || 0}`;
  }
  return `COACH ${team ? team.short : 'DYNASTY'} · YEAR ${career.seasonNumber || 1} · ${record.w || 0}-${record.l || 0}`;
}

export function continueSummary(save) {
  const mode = continueTarget(save);
  return mode ? careerSummary(save, mode) : 'NO SAVED CAREER';
}
