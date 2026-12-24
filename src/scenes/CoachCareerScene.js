// Coach dynasty hub: roster, lineup, NIL recruiting, weekly training, tactics,
// season games / championship tournament and league standings.

import { buildTextures, ensurePortrait, addBadge, ensureCoachPortrait } from '../art.js';
import { haptic } from '../haptics.js';
import { unlockAudio, sfx } from '../audio.js';
import { drawArena } from '../court.js';
import {
  COLORS,
  C,
  makeText,
  makeButton,
  makeChip,
  addPanel,
  addTopBar,
  buildTabs,
  drawBar,
  contentFrame,
  starString,
  fmtMoney,
  fmt1,
  bindResizeRestart,
  addModal,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';
import {
  userTeam,
  autoLineup,
  coachPlayWeek,
  coachPlayTournament,
  coachSimTournamentRound,
  coachFinishSeason,
  coachSignRecruit,
  coachReleasePlayer,
  coachSwapStarter,
  coachTrain,
  coachSetStrategy,
  TRAINING_LABELS,
  TRAINING_DESC
} from '../engine/career.js';
import { ATTRS, ATTR_LABELS, DIVISION_INFO, fmtHeight, teamOverall, POSITIONS } from '../engine/model.js';
import { standings } from '../engine/sim.js';

const TABS = [
  { key: 'roster', label: 'ROSTER' },
  { key: 'lineup', label: 'LINEUP' },
  { key: 'recruit', label: 'RECRUIT' },
  { key: 'train', label: 'TRAIN' },
  { key: 'tactics', label: 'TACTICS' },
  { key: 'season', label: 'SEASON' },
  { key: 'league', label: 'LEAGUE' }
];

export class CoachCareerScene extends Phaser.Scene {
  constructor() {
    super('Coach');
  }

  init(data) {
    const d = data || {};
    this.tab = d.tab || 'roster';
    this.page = d.page || 0;
    this.slot = d.slot !== undefined ? d.slot : 0;
    this.playerId = d.playerId || null;
    this.msg = d.msg || '';
    this.fresh = !!d.fresh;
  }

  create() {
    buildTextures(this);
    unlockAudio();
    const save = loadSave();
    const cc = save.coach;
    if (!cc) {
      this.scene.start('Menu');
      return;
    }
    this.save = save;
    this.cc = cc;
    const team = userTeam(cc);

    const { w, h } = setupViewport(this);
    this.gfx = this.add.graphics().setDepth(0);
    drawArena(this.gfx, w, h, { floorTop: 0.12 });

    addTopBar(this, w, 'COACH DYNASTY', {
      onBack: () => this.scene.start('Menu'),
      right: `${fmtMoney(cc.nilBudget)} NIL`
    });

    const tabsH = buildTabs(this, TABS, this.tab, 58, w, (key) => this.switchTab(key));
    let contentTop = 58 + tabsH + 4;

    let phaseLabel = '';
    if (cc.phase === 'regular') {
      phaseLabel = `REGULAR SEASON · GAME ${Math.min(cc.week + 1, cc.league.schedule.length)}/${cc.league.schedule.length}`;
    } else if (cc.tournament) {
      phaseLabel = cc.tournament.champion
        ? 'DIVISION CHAMPIONS'
        : `DIVISION TOURNAMENT · ${cc.tournament.rounds[Math.min(cc.tournament.round, 2)].name}`;
    }
    makeText(this, w / 2, contentTop, `YEAR ${cc.seasonNumber} · ${team.name} · ${cc.record.w}-${cc.record.l} · ${phaseLabel}`, 8, COLORS.gold, {
      origin: 0.5,
      depth: 4
    });
    this.contentTop = contentTop + 16;

    if (this.tab === 'lineup') this.buildLineup(w, h);
    else if (this.tab === 'recruit') this.buildRecruit(w, h);
    else if (this.tab === 'train') this.buildTrain(w, h);
    else if (this.tab === 'tactics') this.buildTactics(w, h);
    else if (this.tab === 'season') this.buildSeason(w, h);
    else if (this.tab === 'league') this.buildLeague(w, h);
    else this.buildRoster(w, h);

    if (this.msg) this.showToast(w, h, this.msg);

    if (cc.recap) this.showRecapModal(w, h);
    else if (this.playerId) this.buildPlayerModal(w, h);
    else if (this.fresh) this.showFreshModal(w, h);

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      if (this.cc.recap) {
        if (k === 'enter' || k === ' ' || k === 'escape') this.dismissRecap();
        return;
      }
      if (this.playerId) {
        if (k === 'escape' || k === 'enter') this.closeModal();
        return;
      }
      if (this.fresh) {
        if (k === 'enter' || k === ' ' || k === 'escape') this.dismissFresh();
        return;
      }
      const map = { '1': 'roster', '2': 'lineup', '3': 'recruit', '4': 'train', '5': 'tactics', '6': 'season', '7': 'league' };
      if (map[k]) this.switchTab(map[k]);
      else if (k === 'escape') {
        sfx('click');
        this.scene.start('Menu');
      } else if (k === 'enter' || k === ' ') {
        if (this.tab === 'season') this.seasonAction();
      }
    });

    bindResizeRestart(this, () => ({
      tab: this.tab,
      page: this.page,
      slot: this.slot,
      playerId: this.playerId,
      msg: this.msg,
      fresh: this.fresh
    }));
  }

  switchTab(key) {
    if (key === this.tab) return;
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: key });
  }

  showToast(w, h, msg) {
    const toast = this.add
      .text(w / 2, h - 28, msg, {
        fontFamily: '"Courier New", Courier, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: COLORS.cream,
        backgroundColor: '#243356',
        padding: { x: 12, y: 7 },
        align: 'center',
        wordWrap: { width: Math.min(w - 40, 520) }
      })
      .setOrigin(0.5)
      .setDepth(45);
    this.time.delayedCall(2400, () => {
      if (toast && toast.active) toast.destroy();
    });
  }

  // ------------------------------------------------------------ roster

  buildRoster(w, h) {
    const cc = this.cc;
    const team = userTeam(cc);
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    const perPage = 6;
    const roster = [...team.roster].sort((a, b) => b.ovr - a.ovr);
    const pages = Math.max(1, Math.ceil(roster.length / perPage));
    const page = Math.max(0, Math.min(this.page, pages - 1));
    const slice = roster.slice(page * perPage, page * perPage + perPage);
    let y = this.contentTop;

    makeText(this, ix, y, `ROSTER ${roster.length}/12 · TEAM OVR ${teamOverall(team)}`, 9, COLORS.muted, { depth: 4 });
    if (roster.length >= 12) makeText(this, right, y, 'FULL — RELEASE TO SIGN', 9, COLORS.orange, { origin: 1, depth: 4 });
    y += 18;

    slice.forEach((p) => {
      const rowH = 58;
      const row = addPanel(this, ix, y, innerW, rowH, { depth: 2, fill: C.panel2 });
      row.setInteractive({ useHandCursor: true });
      row.on('pointerdown', () => this.openPlayer(p.id));
      const pKey = ensurePortrait(this, p.look, team.colors, team.id);
      this.add.image(ix + 26, y + rowH / 2, pKey).setScale(0.42).setDepth(4);
      makeText(this, ix + 52, y + 7, p.name, 12, COLORS.cream, { depth: 4 });
      makeText(this, ix + 52, y + 24, `#${p.look.num} · ${p.pos} · ${p.year} · ${starString(p.stars)}`, 9, COLORS.gold, { depth: 4 });
      const gp = p.stats.gp;
      const line =
        gp > 0
          ? `${fmt1(p.stats.pts / gp)} PPG · ${fmt1(p.stats.reb / gp)} RPG · ${fmt1(p.stats.ast / gp)} APG`
          : `${p.archetype} · ${fmtHeight(p.height)}`;
      makeText(this, ix + 52, y + 40, line, 8, COLORS.muted, { depth: 4 });
      makeText(this, right - 8, y + 8, String(p.ovr), 15, COLORS.orange, { origin: 1, depth: 4 });
      makeText(this, right - 8, y + 28, 'OVR', 8, COLORS.muted, { origin: 1, depth: 4 });
      makeText(this, right - 8, y + 42, 'TAP FOR DETAILS', 7, COLORS.sky, { origin: 1, depth: 4 });
      y += rowH + 6;
    });

    if (pages > 1) {
      const navY = Math.min(y + 16, h - 28);
      makeButton(this, ix + 48, navY, '‹ PREV', () => this.setPage(page - 1, pages), 'ghost', {
        size: 11,
        padX: 10,
        padY: 7,
        depth: 5,
        disabled: page <= 0
      });
      makeText(this, w / 2, navY, `PAGE ${page + 1} OF ${pages}`, 10, COLORS.cream, { origin: 0.5, depth: 5 });
      makeButton(this, right - 48, navY, 'NEXT ›', () => this.setPage(page + 1, pages), 'ghost', {
        size: 11,
        padX: 10,
        padY: 7,
        depth: 5,
        disabled: page >= pages - 1
      });
    }
  }

  setPage(p, pages) {
    const next = Math.max(0, Math.min(p, pages - 1));
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'roster', page: next });
  }

  openPlayer(id) {
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'roster', page: this.page, playerId: id });
  }

  closeModal() {
    sfx('click');
    this.scene.restart({ tab: this.tab, page: this.page, slot: this.slot });
  }

  buildPlayerModal(w, h) {
    const cc = this.cc;
    const team = userTeam(cc);
    const p = team.roster.find((x) => x.id === this.playerId);
    if (!p) return;
    const depth = 60;
    this.add.rectangle(0, 0, w, h, 0x050a16, 0.86).setOrigin(0, 0).setDepth(depth).setInteractive();
    const pw = Math.min(w - 24, 460);
    const ph = Math.min(h - 50, 470);
    const px = (w - pw) / 2;
    const py = (h - ph) / 2;
    addPanel(this, px, py, pw, ph, { depth: depth + 1, strokeColor: C.gold, alpha: 0.98 });
    this.add.image(px + 54, py + 62, ensurePortrait(this, p.look, team.colors, team.id)).setScale(0.92).setDepth(depth + 2);
    makeText(this, px + 104, py + 16, p.name, 16, COLORS.cream, { depth: depth + 2 });
    makeText(this, px + 104, py + 40, `#${p.look.num} · ${p.pos} · ${p.year} · OVR ${p.ovr}`, 10, COLORS.gold, { depth: depth + 2 });
    makeText(this, px + 104, py + 58, starString(p.stars), 12, COLORS.gold, { depth: depth + 2 });
    makeText(this, px + 104, py + 78, `${p.archetype} · ${fmtHeight(p.height)}`, 9, COLORS.cream, { depth: depth + 2 });
    makeText(this, px + 104, py + 94, p.hometown, 9, COLORS.muted, { depth: depth + 2 });

    let ay = py + 126;
    ATTRS.forEach((a) => {
      makeText(this, px + 16, ay, ATTR_LABELS[a], 9, COLORS.cream, { depth: depth + 2 });
      makeText(this, px + 100, ay, String(p.attrs[a]), 10, COLORS.gold, { depth: depth + 2 });
      drawBar(this, px + 126, ay + 3, pw - 126 - 20, 8, p.attrs[a] / 100, C.orange, { depth: depth + 2 });
      ay += 20;
    });
    const gp = p.stats.gp;
    const statLine =
      gp > 0
        ? `${gp} GP · ${fmt1(p.stats.pts / gp)} PPG · ${fmt1(p.stats.reb / gp)} RPG · ${fmt1(p.stats.ast / gp)} APG`
        : 'NO GAMES PLAYED THIS SEASON';
    makeText(this, px + 16, ay + 6, `SEASON: ${statLine}`, 9, COLORS.gold, { depth: depth + 2 });

    const canRelease = team.roster.length > 8;
    makeButton(this, px + pw / 2 - 70, py + ph - 30, 'RELEASE', () => this.releasePlayer(p.id), canRelease ? 'red' : 'dark', {
      size: 11,
      padX: 10,
      padY: 7,
      depth: depth + 3,
      disabled: !canRelease
    });
    makeButton(this, px + pw / 2 + 60, py + ph - 30, 'CLOSE', () => this.closeModal(), 'ghost', {
      size: 11,
      padX: 12,
      padY: 7,
      depth: depth + 3
    });
  }

  releasePlayer(id) {
    const save = loadSave();
    const cc = save.coach;
    const res = coachReleasePlayer(save, cc, id);
    saveState(save);
    if (res.ok) {
      haptic('tick');
      sfx('coin');
    } else {
      sfx('miss');
    }
    this.scene.restart({ tab: 'roster', msg: res.msg });
  }

  // ------------------------------------------------------------ lineup

  buildLineup(w, h) {
    const cc = this.cc;
    const team = userTeam(cc);
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const starters = cc.lineup.map((id) => team.roster.find((p) => p.id === id)).filter(Boolean);
    while (starters.length < 5) starters.push(null);
    const bench = team.roster.filter((p) => !cc.lineup.includes(p.id)).sort((a, b) => b.ovr - a.ovr);
    let y = this.contentTop;

    makeText(this, ix, y, 'STARTERS · TAP A SLOT TO SELECT', 9, COLORS.muted, { depth: 4 });
    makeButton(this, right, y + 4, 'AUTO LINEUP', () => this.autoLineupAction(), 'ghost', {
      size: 9,
      padX: 8,
      padY: 5,
      depth: 5,
      originX: 1
    });
    y += 20;

    starters.forEach((p, i) => {
      const selected = this.slot === i;
      const rowH = 38;
      const row = addPanel(this, ix, y, innerW, rowH, {
        depth: 2,
        fill: selected ? C.panel3 : C.panel2,
        strokeColor: selected ? C.gold : C.line,
        strokeWidth: selected ? 3 : 1.5
      });
      row.setInteractive({ useHandCursor: true });
      row.on('pointerdown', () => this.selectSlot(i));
      makeText(this, ix + 10, y + 12, POSITIONS[i] || 'FLEX', 12, COLORS.gold, { depth: 4 });
      if (p) {
        makeText(this, ix + 52, y + 11, p.name, 11, COLORS.cream, { depth: 4 });
        makeText(this, right - 10, y + 11, `${p.pos} · OVR ${p.ovr}`, 10, selected ? COLORS.gold : COLORS.muted, { origin: 1, depth: 4 });
      } else {
        makeText(this, ix + 52, y + 11, 'EMPTY', 11, COLORS.muted, { depth: 4 });
      }
      y += rowH + 4;
    });

    y += 4;
    makeText(this, ix, y, `BENCH · TAP A PLAYER TO SWAP INTO SLOT ${this.slot + 1} (${POSITIONS[this.slot] || 'FLEX'})`, 8, COLORS.sky, {
      depth: 4
    });
    y += 16;

    const rowH = 26;
    bench.slice(0, 7).forEach((p) => {
      const row = addPanel(this, ix, y, innerW, rowH, { depth: 2, fill: C.panel, strokeColor: C.line, strokeWidth: 1 });
      row.setInteractive({ useHandCursor: true });
      row.on('pointerdown', () => this.swapIn(p.id));
      makeText(this, ix + 10, y + 6, `${p.pos} · ${p.name}`, 10, COLORS.cream, { depth: 4 });
      makeText(this, right - 10, y + 6, `${p.year} · OVR ${p.ovr} · ${starString(p.stars)}`, 9, COLORS.gold, { origin: 1, depth: 4 });
      y += rowH + 3;
    });
  }

  selectSlot(i) {
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'lineup', slot: i });
  }

  swapIn(playerId) {
    const save = loadSave();
    const cc = save.coach;
    coachSwapStarter(cc, this.slot, playerId);
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'lineup', slot: this.slot });
  }

  autoLineupAction() {
    const save = loadSave();
    const cc = save.coach;
    cc.lineup = autoLineup(userTeam(cc));
    cc.updatedAt = Date.now();
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'lineup', slot: 0, msg: 'Lineup set to your best five.' });
  }

  // ------------------------------------------------------------ recruit

  buildRecruit(w, h) {
    const cc = this.cc;
    const team = userTeam(cc);
    const { cx, x: ix, right, innerW } = contentFrame(w);
    let y = this.contentTop;

    makeText(this, ix, y, `NIL BUDGET ${fmtMoney(cc.nilBudget)} · ROSTER ${team.roster.length}/12`, 10, COLORS.gold, { depth: 4 });
    y += 18;

    if (!cc.recruits.length) {
      makeText(this, w / 2, y + 30, 'No recruits available. Play a game to refresh the board.', 10, COLORS.muted, {
        origin: 0.5,
        depth: 4
      });
      return;
    }

    const rowH = 50;
    cc.recruits.forEach((r) => {
      addPanel(this, ix, y, innerW, rowH, { depth: 2, fill: C.panel2 });
      makeText(this, ix + 8, y + 6, r.name, 11, COLORS.cream, { depth: 4 });
      makeText(this, ix + 8, y + 22, `${r.pos} · ${starString(r.stars)} · OVR ${r.ovr}`, 9, COLORS.gold, { depth: 4 });
      makeText(this, ix + 8, y + 36, `${r.archetype} · ${r.hometown}`, 8, COLORS.muted, { depth: 4 });
      makeText(this, right - 68, y + 8, fmtMoney(r.ask), 10, COLORS.gold, { origin: 1, depth: 4 });
      const can = cc.nilBudget >= r.ask && team.roster.length < 12;
      makeButton(this, right - 34, y + 25, 'SIGN', () => this.signRecruit(r.id), can ? 'green' : 'dark', {
        size: 10,
        padX: 9,
        padY: 6,
        depth: 5,
        disabled: !can
      });
      y += rowH + 4;
    });
  }

  signRecruit(id) {
    const save = loadSave();
    const cc = save.coach;
    const res = coachSignRecruit(save, cc, id);
    saveState(save);
    if (res.ok) {
      unlockAudio();
      haptic('swish');
      sfx('coin');
    } else {
      sfx('miss');
    }
    this.scene.restart({ tab: 'recruit', msg: res.msg });
  }

  // ------------------------------------------------------------ train

  buildTrain(w, h) {
    const cc = this.cc;
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;
    const done = cc.trainedWeek === cc.week;
    const available = cc.phase === 'regular' && !done && cc.week < cc.league.schedule.length;

    addPanel(this, cx, y, panelW, 62, { depth: 2 });
    makeText(this, ix, y + 10, `WEEKLY TRAINING · WEEK ${Math.min(cc.week + 1, cc.league.schedule.length)}`, 12, COLORS.gold, {
      depth: 4
    });
    makeText(
      this,
      ix,
      y + 32,
      available
        ? 'Choose one session this week.'
        : done
          ? 'Session complete — play a game to unlock next week.'
          : 'Training is only available during the regular season.',
      9,
      COLORS.muted,
      { depth: 4 }
    );
    y += 72;

    Object.keys(TRAINING_LABELS).forEach((focus) => {
      const rowH = 52;
      const row = addPanel(this, ix, y, innerW, rowH, {
        depth: 2,
        fill: available ? C.panel2 : C.panel,
        strokeColor: available ? C.line : 0x1b2f52
      });
      if (available) {
        row.setInteractive({ useHandCursor: true });
        row.on('pointerdown', () => this.train(focus));
      }
      makeText(this, ix + 10, y + 9, TRAINING_LABELS[focus], 12, available ? COLORS.cream : COLORS.muted, { depth: 4 });
      makeText(this, ix + 10, y + 28, TRAINING_DESC[focus], 9, COLORS.muted, { depth: 4 });
      makeText(this, right - 10, y + 18, available ? 'START ›' : done ? 'DONE' : '—', 9, available ? COLORS.gold : COLORS.muted, {
        origin: 1,
        depth: 4
      });
      y += rowH + 5;
    });
  }

  train(focus) {
    const save = loadSave();
    const cc = save.coach;
    const res = coachTrain(cc, focus);
    saveState(save);
    if (res.ok) {
      unlockAudio();
      haptic('tick');
      sfx('train');
    } else {
      sfx('miss');
    }
    this.scene.restart({ tab: 'train', msg: res.msg });
  }

  // ------------------------------------------------------------ tactics

  buildTactics(w, h) {
    const cc = this.cc;
    const { cx, x: ix, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;

    addPanel(this, cx, y, panelW, 40, { depth: 2, fill: C.panel2 });
    makeText(this, ix, y + 12, 'Tactics change how your team plays in every simulated game.', 9, COLORS.cream, {
      depth: 4,
      wrap: innerW
    });
    y += 50;

    const groups = [
      {
        key: 'tempo',
        title: 'TEMPO',
        opts: [['fast', 'FAST'], ['balanced', 'BALANCED'], ['slow', 'SLOW']],
        desc: { fast: 'More possessions, more variance.', balanced: 'Standard pace.', slow: 'Fewer possessions, lower scores.' }
      },
      {
        key: 'defense',
        title: 'DEFENSE',
        opts: [['man', 'MAN'], ['zone', 'ZONE'], ['press', 'PRESS']],
        desc: { man: 'Solid all-around defense.', zone: 'Protects the paint, allows fewer points.', press: 'Forces steals but risks easy baskets.' }
      },
      {
        key: 'shot',
        title: 'SHOT SELECTION',
        opts: [['inside', 'INSIDE'], ['balanced', 'BALANCED'], ['perimeter', 'PERIMETER']],
        desc: { inside: 'Attack the rim, fewer threes.', balanced: 'Take what the defense gives.', perimeter: 'Fire away from three, higher variance.' }
      }
    ];

    groups.forEach((g) => {
      makeText(this, ix, y, g.title, 10, COLORS.gold, { depth: 4 });
      y += 16;
      const gap = 6;
      const chipW = (innerW - gap * 2) / 3;
      const cur = cc.strategy[g.key];
      g.opts.forEach(([val, label], i) => {
        makeChip(this, ix + i * (chipW + gap), y, chipW, 36, label, cur === val, () => this.setStrategy(g.key, val), {
          size: 12,
          depth: 4
        });
      });
      y += 44;
      makeText(this, ix, y, g.desc[cur], 9, COLORS.muted, { depth: 4 });
      y += 22;
    });
  }

  setStrategy(key, value) {
    if (this.cc.strategy[key] === value) return;
    const save = loadSave();
    const cc = save.coach;
    coachSetStrategy(cc, key, value);
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'tactics' });
  }

  // ------------------------------------------------------------ season

  buildSeason(w, h) {
    const cc = this.cc;
    const team = userTeam(cc);
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;

    if (cc.phase === 'regular') {
      const rows = standings(cc.league);
      const rank = rows.findIndex((r) => r.team.id === cc.teamId) + 1;
      addPanel(this, cx, y, panelW, 76, { depth: 2 });
      this.add.image(ix + 24, y + 38, ensureCoachPortrait(this, team)).setScale(0.36).setDepth(4);
      makeText(this, ix + 56, y + 8, team.name, 13, COLORS.cream, { depth: 4 });
      makeText(this, ix + 56, y + 27, `${DIVISION_INFO[cc.division].short} · YEAR ${cc.seasonNumber} · ${starString(team.prestige)}`, 9, COLORS.gold, {
        depth: 4
      });
      makeText(this, ix + 56, y + 44, `RECORD ${cc.record.w}-${cc.record.l} · #${rank} OF 12`, 11, COLORS.cream, { depth: 4 });
      makeText(this, right - 8, y + 14, `GAME ${Math.min(cc.week + 1, cc.league.schedule.length)}/${cc.league.schedule.length}`, 9, COLORS.muted, {
        origin: 1,
        depth: 4
      });
      y += 86;

      const week = cc.week;
      const pairs = cc.league.schedule[week] || [];
      const pair = pairs.find(([a, b]) => a === cc.teamId || b === cc.teamId);
      if (pair) {
        const oppId = pair[0] === cc.teamId ? pair[1] : pair[0];
        const opp = cc.league.teams.find((t) => t.id === oppId);
        const isHome = pair[1] === cc.teamId;
        addPanel(this, cx, y, panelW, 100, { depth: 2 });
        makeText(this, ix, y + 10, isHome ? 'NEXT GAME · HOME' : 'NEXT GAME · AWAY', 10, COLORS.gold, { depth: 4 });
        addBadge(this, ix + 24, y + 58, opp, 42, 4);
        makeText(this, ix + 56, y + 30, opp.name, 13, COLORS.cream, { depth: 4 });
        makeText(this, ix + 56, y + 50, `${DIVISION_INFO[opp.division].short} · TEAM OVR ${teamOverall(opp)} · RECORD ${opp.record.w}-${opp.record.l}`, 9, COLORS.gold, {
          depth: 4
        });
        makeText(this, ix + 56, y + 68, opp.arena, 9, COLORS.muted, { depth: 4 });
        y += 110;
      }

      makeButton(this, w / 2, Math.min(y + 36, h - 74), 'PLAY NEXT GAME ›', () => this.seasonAction(), 'green', {
        size: 18,
        padX: 24,
        padY: 12,
        depth: 6
      });
      makeText(this, w / 2, h - 22, 'ENTER / SPACE = PLAY NEXT GAME', 9, COLORS.muted, { origin: 0.5, depth: 4 });
      return;
    }

    // Tournament phase
    const t = cc.tournament;
    if (!t) return;
    const champ = t.champion;
    addPanel(this, cx, y, panelW, 84, { depth: 2 });

    let userAlive = false;
    let round = null;
    let seeded = false;
    if (!champ) {
      round = t.rounds[Math.min(t.round, t.rounds.length - 1)];
      userAlive = round.matchups.some((m) => m.a === cc.teamId || m.b === cc.teamId);
      seeded = t.seeds.includes(cc.teamId);
    }

    if (champ) {
      makeText(this, w / 2, y + 12, 'DIVISION CHAMPIONS', 17, COLORS.gold, { origin: 0.5, depth: 4 });
      makeText(this, w / 2, y + 38, `${team.name} CUT DOWN THE NETS!`, 11, COLORS.cream, { origin: 0.5, depth: 4 });
      makeText(this, w / 2, y + 58, `FINAL RECORD ${cc.record.w}-${cc.record.l} · NIL +${fmtMoney(DIVISION_INFO[cc.division].champBonus)}`, 9, COLORS.gold, {
        origin: 0.5,
        depth: 4
      });
    } else if (userAlive) {
      const m = round.matchups.find((x) => x.a === cc.teamId || x.b === cc.teamId);
      const oppId = m.a === cc.teamId ? m.b : m.a;
      const opp = cc.league.teams.find((x) => x.id === oppId);
      makeText(this, ix, y + 10, round.name, 11, COLORS.gold, { depth: 4 });
      makeText(this, ix, y + 28, `${team.short} vs ${opp ? opp.name : 'TBD'}`, 13, COLORS.cream, { depth: 4 });
      makeText(
        this,
        ix,
        y + 48,
        opp ? `${DIVISION_INFO[opp.division].short} · TEAM OVR ${teamOverall(opp)} · RECORD ${opp.record.w}-${opp.record.l}` : '',
        9,
        COLORS.muted,
        { depth: 4 }
      );
      makeText(this, ix, y + 64, 'WIN OR GO HOME', 8, COLORS.sky, { depth: 4 });
    } else {
      makeText(this, ix, y + 10, `${round.name} · ${seeded ? 'ELIMINATED' : 'MISSED TOURNAMENT'}`, 12, COLORS.gold, { depth: 4 });
      makeText(
        this,
        ix,
        y + 30,
        seeded
          ? 'Your team is out. Simulate the rest of the tournament to crown a champion.'
          : 'Your team did not qualify for the top-eight tournament. Simulate the rounds to crown a champion.',
        9,
        COLORS.cream,
        { depth: 4, wrap: innerW }
      );
      makeText(this, ix, y + 58, `${team.short} finished ${cc.record.w}-${cc.record.l} in the regular season.`, 9, COLORS.muted, {
        depth: 4
      });
    }
    y += 94;

    // Bracket
    const bracketH = 196;
    addPanel(this, cx, y, panelW, bracketH, { depth: 2 });
    makeText(this, ix, y + 8, 'DIVISION CHAMPIONSHIP BRACKET', 10, COLORS.gold, { depth: 4 });
    let by = y + 26;
    const shortOf = (id) => {
      const x = cc.league.teams.find((z) => z.id === id);
      return x ? x.short : 'TBD';
    };
    t.rounds.forEach((rd) => {
      makeText(this, ix, by, rd.name, 8, COLORS.sky, { depth: 4 });
      by += 12;
      rd.matchups.forEach((m) => {
        if (by > y + bracketH - 12) return;
        const a = m.a ? shortOf(m.a) : 'TBD';
        const b = m.b ? shortOf(m.b) : 'TBD';
        const scoreA = m.a && m.winner ? String(m.scoreA) : '-';
        const scoreB = m.b && m.winner ? String(m.scoreB) : '-';
        const line = `${m.a && m.winner === m.a ? '>' : ' '} ${a} ${scoreA}   ${b} ${scoreB} ${m.b && m.winner === m.b ? '<' : ''}`;
        const involves = m.a === cc.teamId || m.b === cc.teamId;
        makeText(this, ix + 8, by, line, 9, involves ? COLORS.gold : COLORS.cream, { depth: 4 });
        by += 13;
      });
      by += 4;
    });

    const btnY = h - 58;
    if (champ) {
      makeButton(this, w / 2, btnY, 'FINISH SEASON ›', () => this.seasonAction(), 'green', {
        size: 17,
        padX: 22,
        padY: 11,
        depth: 6
      });
    } else if (userAlive) {
      makeButton(this, w / 2, btnY, `PLAY ${round.name} ›`, () => this.seasonAction(), 'green', {
        size: 16,
        padX: 20,
        padY: 11,
        depth: 6
      });
    } else {
      makeButton(this, w / 2, btnY, 'SIMULATE NEXT ROUND ›', () => this.seasonAction(), 'orange', {
        size: 16,
        padX: 20,
        padY: 11,
        depth: 6
      });
    }
    makeText(this, w / 2, h - 22, 'ENTER / SPACE = CONTINUE', 9, COLORS.muted, { origin: 0.5, depth: 4 });
  }

  seasonAction() {
    const cc = this.cc;
    if (cc.phase === 'regular') {
      this.playWeek();
      return;
    }
    if (!cc.tournament) return;
    if (cc.tournament.champion) {
      this.finishSeason();
      return;
    }
    const round = cc.tournament.rounds[Math.min(cc.tournament.round, cc.tournament.rounds.length - 1)];
    const alive = round.matchups.some((m) => m.a === cc.teamId || m.b === cc.teamId);
    if (alive) this.playTournament();
    else this.simRound();
  }

  playWeek() {
    const save = loadSave();
    const cc = save.coach;
    if (!cc || cc.phase !== 'regular') return;
    const res = coachPlayWeek(save, cc);
    if (!res) return;
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('whistle');
    this.scene.start('Result', res);
  }

  playTournament() {
    const save = loadSave();
    const cc = save.coach;
    const res = coachPlayTournament(save, cc);
    saveState(save);
    if (res) {
      unlockAudio();
      haptic('tick');
      sfx('whistle');
      this.scene.start('Result', res);
    } else {
      this.scene.restart({ tab: 'season' });
    }
  }

  simRound() {
    const save = loadSave();
    const cc = save.coach;
    coachSimTournamentRound(cc);
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'season' });
  }

  finishSeason() {
    const save = loadSave();
    const cc = save.coach;
    coachFinishSeason(save, cc);
    saveState(save);
    unlockAudio();
    haptic('swish');
    sfx('whistle');
    this.scene.restart({ tab: 'season' });
  }

  dismissRecap() {
    const save = loadSave();
    if (save.coach) {
      save.coach.recap = null;
      save.coach.updatedAt = Date.now();
    }
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: 'season' });
  }

  dismissFresh() {
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: this.tab });
  }

  // ------------------------------------------------------------ league

  buildLeague(w, h) {
    const cc = this.cc;
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;
    const rows = standings(cc.league);
    const tableH = 26 + rows.length * 22 + 6;

    addPanel(this, cx, y, panelW, tableH, { depth: 2 });
    makeText(this, ix, y + 8, 'DIVISION STANDINGS', 10, COLORS.gold, { depth: 4 });
    makeText(this, right, y + 8, 'W    L    DIFF', 9, COLORS.gold, { origin: 1, depth: 4 });
    rows.forEach((r, i) => {
      const ry = y + 26 + i * 22;
      const mine = r.team.id === cc.teamId;
      makeText(this, ix, ry, `${String(i + 1).padStart(2, ' ')}. ${r.team.short}`, 10, mine ? COLORS.gold : COLORS.cream, { depth: 4 });
      makeText(this, ix + 84, ry, r.team.name, 8, mine ? COLORS.gold : COLORS.muted, { depth: 4 });
      makeText(
        this,
        right,
        ry,
        `${String(r.w).padStart(2, ' ')}   ${String(r.l).padStart(2, ' ')}   ${r.diff >= 0 ? '+' : ''}${r.diff}`,
        10,
        mine ? COLORS.gold : COLORS.cream,
        { origin: 1, depth: 4 }
      );
    });
    y += tableH + 10;

    const leaders = this.leaders(cc);
    addPanel(this, cx, y, panelW, 94, { depth: 2 });
    makeText(this, ix, y + 8, 'STAT LEADERS', 10, COLORS.gold, { depth: 4 });
    if (!leaders.length) makeText(this, ix, y + 32, 'No games played yet.', 10, COLORS.muted, { depth: 4 });
    leaders.forEach((l, i) => {
      makeText(this, ix, y + 28 + i * 20, `${l.label}: ${l.name} (${l.team}) — ${l.value}`, 10, COLORS.cream, { depth: 4 });
    });
  }

  leaders(cc) {
    const all = [];
    for (const t of cc.league.teams) {
      for (const p of t.roster) {
        if (p.stats.gp > 0) all.push({ p, t });
      }
    }
    if (!all.length) return [];
    const top = (key) =>
      [...all].sort((a, b) => b.p.stats[key] / b.p.stats.gp - a.p.stats[key] / a.p.stats.gp)[0];
    const out = [];
    const ppg = top('pts');
    if (ppg) out.push({ label: 'PPG', name: ppg.p.name, team: ppg.t.short, value: fmt1(ppg.p.stats.pts / ppg.p.stats.gp) });
    const rpg = top('reb');
    if (rpg) out.push({ label: 'RPG', name: rpg.p.name, team: rpg.t.short, value: fmt1(rpg.p.stats.reb / rpg.p.stats.gp) });
    const apg = top('ast');
    if (apg) out.push({ label: 'APG', name: apg.p.name, team: apg.t.short, value: fmt1(apg.p.stats.ast / apg.p.stats.gp) });
    return out;
  }

  // ------------------------------------------------------------ modals

  showRecapModal(w, h) {
    const r = this.cc.recap;
    const lines = [];
    lines.push(`YEAR ${r.season} RECAP · ${r.teamName}`);
    lines.push(`RECORD ${r.record} · REGULAR SEASON ${r.regFinish}`);
    lines.push(`TOURNAMENT: ${r.tournament}${r.champion && r.champion !== r.teamName ? ' · CHAMPION: ' + r.champion : ''}`);
    lines.push('');
    if (r.poty) {
      lines.push(`PLAYER OF THE YEAR: ${r.poty.name} (${r.poty.team}) — ${fmt1(r.poty.ppg)} PPG, ${fmt1(r.poty.rpg)} RPG`);
    }
    lines.push(`COACH OF THE YEAR: ${r.userCoty ? 'YOU' : r.coty}`);
    if (r.allDivision && r.allDivision.length) {
      lines.push(`ALL-DIVISION: ${r.allDivision.map((a) => a.name).join(', ')}`);
    }
    lines.push('');
    lines.push(`NEW NIL BUDGET: ${fmtMoney(r.nilBudget)}`);
    addModal(this, {
      title: 'SEASON COMPLETE',
      body: lines.join('\n'),
      buttonLabel: 'START NEXT SEASON ›',
      onButton: () => this.dismissRecap(),
      w,
      h
    });
  }

  showFreshModal(w, h) {
    const team = userTeam(this.cc);
    addModal(this, {
      title: 'WELCOME, COACH!',
      body:
        `You are the new head coach of ${team.name} (${DIVISION_INFO[this.cc.division].short}).\n\n` +
        `Set your lineup, sign recruits with NIL money, train weekly, pick tactics and simulate games.\n\n` +
        `Win the division championship and build a dynasty.`,
      buttonLabel: "LET'S GO ›",
      onButton: () => this.dismissFresh(),
      w,
      h
    });
  }
}
