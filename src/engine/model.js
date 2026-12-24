// The basketball world model: attributes, ratings, players, recruits, leagues.

import { teamsByDivision } from '../data/teams.js';

export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'];
export const ATTRS = ['shooting', 'finishing', 'passing', 'defense', 'speed', 'rebounding'];
export const ATTR_LABELS = {
  shooting: 'SHOOTING',
  finishing: 'FINISHING',
  passing: 'PASSING',
  defense: 'DEFENSE',
  speed: 'SPEED',
  rebounding: 'REBOUNDING'
};
export const YEARS = ['FR', 'SO', 'JR', 'SR'];
export const YEAR_LABELS = { FR: 'FRESHMAN', SO: 'SOPHOMORE', JR: 'JUNIOR', SR: 'SENIOR' };

export const DIVISION_INFO = {
  1: {
    name: 'DIVISION I',
    short: 'D-I',
    desc: 'Blue-blood programs, elite 5-star recruits and the biggest NIL battles.',
    budget: 300000,
    winBonus: 12000,
    seasonBonus: 70000,
    champBonus: 100000,
    base: 54
  },
  2: {
    name: 'DIVISION II',
    short: 'D-II',
    desc: 'Talented rosters and tough regional recruiting. A proving ground.',
    budget: 120000,
    winBonus: 6000,
    seasonBonus: 35000,
    champBonus: 50000,
    base: 48
  },
  3: {
    name: 'DIVISION III',
    short: 'D-III',
    desc: 'Underdog programs, small budgets and hidden gems. Build from scratch.',
    budget: 45000,
    winBonus: 3000,
    seasonBonus: 15000,
    champBonus: 25000,
    base: 42
  }
};

export const SKINS = ['#f4d0a0', '#e1ad78', '#c68642', '#a96c3b', '#8d5524', '#5c3a21'];
export const HAIR_STYLES = ['SHORT', 'FLAT TOP', 'CURLY', 'BALD', 'LONG'];

export const POS_START = {
  PG: { shooting: 52, finishing: 46, passing: 58, defense: 44, speed: 60, rebounding: 38 },
  SG: { shooting: 58, finishing: 52, passing: 44, defense: 46, speed: 54, rebounding: 40 },
  SF: { shooting: 50, finishing: 54, passing: 46, defense: 50, speed: 50, rebounding: 46 },
  PF: { shooting: 42, finishing: 54, passing: 42, defense: 54, speed: 44, rebounding: 58 },
  C: { shooting: 38, finishing: 54, passing: 40, defense: 58, speed: 38, rebounding: 62 }
};

const POS_WEIGHTS = {
  PG: { shooting: 0.22, finishing: 0.14, passing: 0.24, defense: 0.12, speed: 0.18, rebounding: 0.1 },
  SG: { shooting: 0.28, finishing: 0.18, passing: 0.1, defense: 0.14, speed: 0.16, rebounding: 0.14 },
  SF: { shooting: 0.2, finishing: 0.22, passing: 0.1, defense: 0.18, speed: 0.14, rebounding: 0.16 },
  PF: { shooting: 0.12, finishing: 0.24, passing: 0.08, defense: 0.2, speed: 0.1, rebounding: 0.26 },
  C: { shooting: 0.08, finishing: 0.24, passing: 0.08, defense: 0.24, speed: 0.08, rebounding: 0.28 }
};

const POS_EMPHASIS = {
  PG: { shooting: 4, finishing: -2, passing: 12, defense: -2, speed: 10, rebounding: -10 },
  SG: { shooting: 10, finishing: 5, passing: -3, defense: 0, speed: 6, rebounding: -6 },
  SF: { shooting: 4, finishing: 7, passing: 0, defense: 4, speed: 4, rebounding: 0 },
  PF: { shooting: -4, finishing: 8, passing: -4, defense: 7, speed: -4, rebounding: 10 },
  C: { shooting: -8, finishing: 8, passing: -5, defense: 10, speed: -8, rebounding: 13 }
};

const POS_HEIGHT = { PG: [72, 76], SG: [74, 79], SF: [77, 81], PF: [79, 83], C: [81, 85] };

const FIRST_NAMES = [
  'Marcus', 'Jalen', 'Trey', 'Devin', 'Cameron', 'Andre', 'Malik', 'Ethan', 'Noah', 'Isaiah',
  'Jordan', 'Tyrese', 'Darius', 'Cole', 'Bryce', 'Xavier', 'Lucas', 'Miles', 'Kendrick', 'Elijah',
  'Grant', 'Owen', 'Terrance', 'Deshawn', 'Landon', 'Micah', 'Rashad', 'Spencer', 'Donovan', 'Zion',
  'Caleb', 'Nolan', 'Jamar', 'Trevor', 'Quentin', 'Amari', 'Dante', 'Reggie', 'Cody', 'Julian',
  'Mason', 'Damon', 'Tobias', 'Kofi', 'Mateo', 'Hiro', 'Aiden', 'Riley', 'Tariq', 'Corey'
];

const LAST_NAMES = [
  'Cole', 'Bennett', 'Washington', 'Hayes', 'Brooks', 'Carter', 'Rivera', 'Nguyen', 'Okafor', 'Sullivan',
  'Grant', 'Mercer', 'Dawson', 'Hollis', 'Barrett', 'Kim', 'Alvarez', 'Whitfield', 'Turner', 'Boyd',
  'Maddox', 'Foster', 'Reyes', 'Sloan', 'Pierce', 'Chambers', 'Vance', 'Holt', 'Banks', 'Doyle',
  'Walsh', 'Farrell', 'Osei', 'Patel', 'Kowalski', 'Romero', 'Price', 'Duncan', 'Langley', 'Sutton',
  'Briggs', 'Monroe', 'Cross', 'Fletcher', 'Nash', 'Porter', 'Gaines', 'Huff', 'Lowe', 'Mays'
];

export const HOMETOWNS = [
  'Dayton, OH', 'Fresno, CA', 'Austin, TX', 'Trenton, NJ', 'Omaha, NE', 'Tulsa, OK',
  'Boise, ID', 'Mobile, AL', 'Akron, OH', 'Reno, NV', 'Waco, TX', 'Peoria, IL',
  'Savannah, GA', 'Salem, OR', 'Duluth, MN', 'Mesa, AZ', 'Gary, IN', 'Provo, UT',
  'Roanoke, VA', 'Erie, PA', 'Modesto, CA', 'Lubbock, TX', 'Bangor, ME', 'Tacoma, WA'
];

const ARCHETYPES = {
  shooting: 'Sharpshooter',
  finishing: 'Slasher',
  passing: 'Floor General',
  defense: 'Lockdown Defender',
  speed: 'Speedster',
  rebounding: 'Glass Cleaner'
};

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function fmtHeight(inches) {
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

export function overall(p) {
  const w = POS_WEIGHTS[p.pos] || POS_WEIGHTS.SF;
  let sum = 0;
  for (const a of ATTRS) sum += (p.attrs[a] || 0) * w[a];
  return Math.round(sum);
}

export function archetypeFor(p) {
  let best = ATTRS[0];
  for (const a of ATTRS) {
    if ((p.attrs[a] || 0) > (p.attrs[best] || 0)) best = a;
  }
  return ARCHETYPES[best];
}

export function emptyStats() {
  return { gp: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, min: 0 };
}

export function weightedPick(rng, items, weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function rollStars(rng, division, prestige = 3, bonus = 0) {
  const table =
    {
      1: [[1, 0.02], [2, 0.1], [3, 0.28], [4, 0.36], [5, 0.24]],
      2: [[1, 0.08], [2, 0.26], [3, 0.38], [4, 0.23], [5, 0.05]],
      3: [[1, 0.22], [2, 0.38], [3, 0.29], [4, 0.1], [5, 0.01]]
    }[division] || [[1, 0.1], [2, 0.3], [3, 0.3], [4, 0.2], [5, 0.1]];

  let r = rng() + (prestige - 3) * 0.05 + bonus;
  r = Math.max(0, Math.min(0.9999, r));
  let acc = 0;
  for (const [star, prob] of table) {
    acc += prob;
    if (r <= acc) return star;
  }
  return 5;
}

function uniqueName(rng, used) {
  let name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
  for (let i = 0; i < 30 && used.has(name); i++) {
    name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
  }
  if (used.has(name)) {
    const base = name;
    let n = 2;
    while (used.has(`${base} ${n}`)) n++;
    name = `${base} ${n}`;
  }
  return name;
}

export function makePlayer(rng, opts = {}) {
  const { division = 1, prestige = 3, year = 'FR', teamId = null } = opts;
  const used = opts.usedNames || new Set();
  const pos = opts.pos || rng.pick(POSITIONS);
  const stars = opts.stars || rollStars(rng, division, prestige);

  const base = DIVISION_INFO[division].base + (stars - 2.5) * 4.4 + (prestige - 3) * 1.5 + rng.range(-3, 3);
  const emph = POS_EMPHASIS[pos];
  const attrs = {};
  for (const a of ATTRS) {
    attrs[a] = clamp(Math.round(base + emph[a] + rng.range(-5, 5)), 25, 96);
  }

  const name = uniqueName(rng, used);
  used.add(name);

  const h = POS_HEIGHT[pos];
  const height = rng.int(h[0], h[1]);
  const hometown = rng.pick(HOMETOWNS);
  const look = {
    skin: rng.int(0, SKINS.length - 1),
    hair: rng.int(0, HAIR_STYLES.length - 1),
    num: rng.int(1, 55)
  };

  const p = {
    id: opts.id || `p${Math.floor(rng() * 1e9).toString(36)}${Math.floor(rng() * 1e6).toString(36)}`,
    name,
    pos,
    year,
    height,
    hometown,
    stars,
    look,
    teamId,
    attrs,
    ovr: 0,
    archetype: '',
    stats: emptyStats(),
    awards: []
  };
  p.archetype = archetypeFor(p);
  p.ovr = overall(p);
  p.bio = `${stars}★ ${YEAR_LABELS[year]} · ${p.archetype} · ${fmtHeight(height)} · ${hometown}`;
  return p;
}

export function makeRecruit(rng, division, prestige, usedNames) {
  const stars = rollStars(rng, division, prestige, 0.08);
  const pos = rng.pick(POSITIONS);
  const p = makePlayer(rng, { division, prestige, stars, pos, year: 'FR', usedNames });

  const mult = division === 1 ? 1.25 : division === 2 ? 0.8 : 0.45;
  const ask =
    Math.round(
      ((stars * stars * 8500 + Math.max(0, p.ovr - 48) * 1600) * mult * (1 + Math.max(0, stars - prestige) * 0.1)) / 1000
    ) * 1000;
  p.ask = Math.max(2000, ask);
  p.recruit = true;
  p.bio = `${stars}★ RECRUIT · ${p.pos} · ${p.archetype} · ${fmtHeight(p.height)} · ${p.hometown}`;
  return p;
}

export function makeRecruits(rng, division, prestige, count, usedNames) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(makeRecruit(rng, division, prestige, usedNames));
  return out;
}

export function roundRobin(ids) {
  const arr = [...ids];
  const n = arr.length;
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    arr.splice(1, 0, arr.pop());
  }
  return rounds;
}

export function makeLeague(rng, division) {
  const used = new Set();
  const teams = teamsByDivision(division).map((t) => {
    const positions = rng.shuffle(['PG', 'PG', 'SG', 'SG', 'SF', 'SF', 'PF', 'PF', 'C', 'C']);
    const years = rng.shuffle(['FR', 'FR', 'SO', 'SO', 'JR', 'JR', 'SR', 'SR', 'JR', 'SO']);
    const roster = positions.map((pos, i) =>
      makePlayer(rng, { division, prestige: t.prestige, pos, year: years[i], usedNames: used, teamId: t.id })
    );
    return { ...t, roster, record: { w: 0, l: 0, pf: 0, pa: 0 } };
  });
  return {
    division,
    year: 1,
    teams,
    schedule: roundRobin(teams.map((t) => t.id)),
    week: 0
  };
}

export function teamOverall(team) {
  const top = [...team.roster].sort((a, b) => b.ovr - a.ovr).slice(0, 5);
  if (!top.length) return 0;
  return Math.round(top.reduce((s, p) => s + p.ovr, 0) / top.length);
}

export function collectNames(league) {
  const names = new Set();
  for (const t of league.teams) for (const p of t.roster) names.add(p.name);
  return names;
}

export function progressPlayer(p, rng) {
  const idx = YEARS.indexOf(p.year);
  if (idx >= YEARS.length - 1) return null;

  const growth = [4, 3, 2][idx];
  const points = Math.max(1, Math.round(growth + rng.range(-1, 1.5)));
  const w = POS_WEIGHTS[p.pos];
  for (let i = 0; i < points; i++) {
    const a = weightedPick(rng, ATTRS, ATTRS.map((attr) => 0.35 + w[attr] * 2.5));
    if (p.attrs[a] < 95) p.attrs[a] += 1;
  }
  p.year = YEARS[idx + 1];
  p.ovr = overall(p);
  p.archetype = archetypeFor(p);
  return p;
}

export function resetLeagueForNewSeason(league, rng, options = {}) {
  const used = collectNames(league);
  for (const t of league.teams) {
    const next = [];
    for (const p of t.roster) {
      const np = progressPlayer(p, rng);
      if (np) next.push(np);
    }
    while (next.length < 10 && t.id !== options.deferFillTeamId) {
      next.push(makePlayer(rng, { division: t.division, prestige: t.prestige, year: 'FR', usedNames: used, teamId: t.id }));
    }
    t.roster = next;
    for (const p of t.roster) p.stats = emptyStats();
    t.record = { w: 0, l: 0, pf: 0, pa: 0 };
  }
  league.schedule = roundRobin(league.teams.map((t) => t.id));
  league.week = 0;
  league.year = (league.year || 1) + 1;
}
