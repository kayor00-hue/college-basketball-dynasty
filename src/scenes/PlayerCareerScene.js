// Player career hub: profile, training, season games and career history.

import { buildTextures, ensurePortrait, addBadge } from '../art.js';
import { haptic } from '../haptics.js';
import { unlockAudio, sfx } from '../audio.js';
import { drawArena } from '../court.js';
import {
  COLORS,
  C,
  makeText,
  makeButton,
  addPanel,
  addTopBar,
  buildTabs,
  drawBar,
  contentFrame,
  starString,
  fmtMoney,
  fmt1,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';
import { playPlayerGame, trainPlayerAttr, buyPlayerCamp, playerOvr, playerAverages } from '../engine/career.js';
import { ATTRS, ATTR_LABELS, DIVISION_INFO, fmtHeight, teamOverall } from '../engine/model.js';
import { standings } from '../engine/sim.js';

const TABS = [
  { key: 'profile', label: 'PROFILE' },
  { key: 'train', label: 'TRAIN' },
  { key: 'season', label: 'SEASON' },
  { key: 'history', label: 'HISTORY' }
];

export class PlayerCareerScene extends Phaser.Scene {
  constructor() {
    super('Player');
  }

  init(data) {
    const d = data || {};
    this.tab = d.tab || 'profile';
    this.fresh = !!d.fresh;
  }

  create() {
    buildTextures(this);
    unlockAudio();
    const save = loadSave();
    const pc = save.player;
    if (!pc) {
      this.scene.start('Menu');
      return;
    }
    this.save = save;
    this.pc = pc;

    const { w, h } = setupViewport(this);
    this.gfx = this.add.graphics().setDepth(0);
    drawArena(this.gfx, w, h, { floorTop: 0.14 });

    addTopBar(this, w, 'PLAYER CAREER', {
      onBack: () => this.scene.start('Menu'),
      right: `${fmtMoney(pc.player.nil)} NIL`
    });

    const tabsH = buildTabs(this, TABS, this.tab, 58, w, (key) => this.switchTab(key));
    this.contentTop = 58 + tabsH + 8;

    if (this.tab === 'train') this.buildTrain(w, h);
    else if (this.tab === 'season') this.buildSeason(w, h);
    else if (this.tab === 'history') this.buildHistory(w, h);
    else this.buildProfile(w, h);

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      const map = { '1': 'profile', '2': 'train', '3': 'season', '4': 'history' };
      if (map[k]) this.switchTab(map[k]);
      else if (k === 'escape') {
        sfx('click');
        this.scene.start('Menu');
      } else if (k === 'enter' || k === ' ') {
        if (this.tab === 'season') this.playNext();
      }
    });

    bindResizeRestart(this, () => ({ tab: this.tab }));
  }

  switchTab(key) {
    if (key === this.tab) return;
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({ tab: key });
  }

  teamOf(pc) {
    return pc.league.teams.find((t) => t.id === pc.teamId);
  }

  // ------------------------------------------------------------ profile

  buildProfile(w, h) {
    const pc = this.pc;
    const { cx, x: ix, innerW } = contentFrame(w);
    const team = this.teamOf(pc);
    const panelW = contentFrame(w).cw;
    const ovr = playerOvr(pc);
    let y = this.contentTop;

    const cardH = 150;
    addPanel(this, cx, y, panelW, cardH, { depth: 2 });
    const pKey = ensurePortrait(this, pc.player.look, team.colors, team.id);
    this.add.image(ix + 46, y + 72, pKey).setScale(1.08).setDepth(4);
    makeText(this, ix + 98, y + 12, pc.player.name, 18, COLORS.cream, { depth: 4 });
    makeText(this, ix + 98, y + 38, `#${pc.player.look.num} · ${pc.player.pos} · ${pc.year} · ${fmtHeight(pc.player.height)}`, 10, COLORS.gold, {
      depth: 4
    });
    makeText(this, ix + 98, y + 56, `${team.name} · ${DIVISION_INFO[pc.division].short}`, 10, COLORS.cream, { depth: 4 });
    makeText(this, ix + 98, y + 74, `${starString(pc.player.stars)} · ${pc.player.archetype}`, 10, COLORS.gold, { depth: 4 });
    makeText(this, ix + 98, y + 94, `OVERALL ${ovr}`, 15, COLORS.orange, { depth: 4 });
    makeText(this, ix + 98, y + 118, `NIL ${fmtMoney(pc.player.nil)} · REPUTATION ${Math.round(pc.player.reputation)}/100`, 9, COLORS.muted, {
      depth: 4
    });
    y += cardH + 10;

    const attrH = 26 + ATTRS.length * 22 + 6;
    addPanel(this, cx, y, panelW, attrH, { depth: 2 });
    makeText(this, ix, y + 8, 'ATTRIBUTES', 11, COLORS.gold, { depth: 4 });
    ATTRS.forEach((a, i) => {
      const ry = y + 26 + i * 22;
      makeText(this, ix, ry, ATTR_LABELS[a], 10, COLORS.cream, { depth: 4 });
      makeText(this, ix + 92, ry, String(pc.player.attrs[a]), 11, COLORS.gold, { depth: 4 });
      drawBar(this, ix + 120, ry + 3, innerW - 120, 9, pc.player.attrs[a] / 100, C.orange, { depth: 4 });
    });
    y += attrH + 10;

    const avg = playerAverages(pc.totals);
    const bioH = 76;
    addPanel(this, cx, y, panelW, bioH, { depth: 2 });
    makeText(this, ix, y + 8, `${pc.player.hometown} · ${fmtHeight(pc.player.height)} · ${pc.player.archetype}`, 9, COLORS.cream, { depth: 4 });
    makeText(this, ix, y + 26, `SEASON ${pc.seasonNumber} AVERAGES · ${avg.gp} GP`, 9, COLORS.muted, { depth: 4 });
    makeText(
      this,
      ix,
      y + 44,
      `${fmt1(avg.ppg)} PPG · ${fmt1(avg.rpg)} RPG · ${fmt1(avg.apg)} APG · ${fmt1(avg.spg)} SPG · ${fmt1(avg.bpg)} BPG`,
      11,
      COLORS.gold,
      { depth: 4 }
    );
    makeText(this, ix, y + 60, 'Tap TRAIN to spend training points and build your game.', 8, COLORS.muted, { depth: 4 });
  }

  // ------------------------------------------------------------ train

  buildTrain(w, h) {
    const pc = this.pc;
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;

    addPanel(this, cx, y, panelW, 64, { depth: 2 });
    makeText(this, ix, y + 10, `TRAINING POINTS: ${pc.player.tp}`, 16, COLORS.gold, { depth: 4 });
    makeText(this, ix, y + 36, 'Spend points to permanently raise an attribute (max 99).', 9, COLORS.muted, { depth: 4 });
    y += 72;

    ATTRS.forEach((a) => {
      const val = pc.player.attrs[a];
      addPanel(this, ix, y, innerW, 36, { depth: 2, fill: C.panel2 });
      makeText(this, ix + 10, y + 12, ATTR_LABELS[a], 10, COLORS.cream, { depth: 4 });
      makeText(this, ix + 94, y + 11, String(val), 11, COLORS.gold, { depth: 4 });
      drawBar(this, ix + 122, y + 14, innerW - 122 - 62, 8, val / 100, C.orange, { depth: 4 });
      const can = pc.player.tp > 0 && val < 99;
      makeButton(this, right - 28, y + 18, '+', () => this.addAttr(a), can ? 'green' : 'dark', {
        size: 15,
        padX: 11,
        padY: 5,
        depth: 5,
        disabled: !can
      });
      y += 40;
    });

    y += 8;
    addPanel(this, cx, y, panelW, 104, { depth: 2 });
    makeText(this, ix, y + 10, 'NIL CAMPS', 11, COLORS.gold, { depth: 4 });
    makeText(this, ix, y + 28, `NIL BALANCE ${fmtMoney(pc.player.nil)} · Extra training sessions bought with your NIL money.`, 9, COLORS.cream, {
      depth: 4
    });
    const canElite = pc.player.nil >= 25000;
    const canFilm = pc.player.nil >= 15000;
    makeButton(this, w / 2 - 76, y + 72, 'ELITE CAMP $25K +3 TP', () => this.buyCamp(25000, 3), canElite ? 'green' : 'dark', {
      size: 9,
      padX: 8,
      padY: 8,
      depth: 5,
      disabled: !canElite
    });
    makeButton(this, w / 2 + 76, y + 72, 'FILM STUDY $15K +2 TP', () => this.buyCamp(15000, 2), canFilm ? 'green' : 'dark', {
      size: 9,
      padX: 8,
      padY: 8,
      depth: 5,
      disabled: !canFilm
    });
  }

  addAttr(a) {
    if (!trainPlayerAttr(this.pc, a)) {
      sfx('miss');
      return;
    }
    saveState(this.save);
    unlockAudio();
    haptic('tick');
    sfx('train');
    this.scene.restart({ tab: 'train' });
  }

  buyCamp(cost, gain) {
    if (!buyPlayerCamp(this.pc, cost, gain)) {
      sfx('miss');
      return;
    }
    saveState(this.save);
    unlockAudio();
    haptic('swish');
    sfx('coin');
    this.scene.restart({ tab: 'train' });
  }

  // ------------------------------------------------------------ season

  buildSeason(w, h) {
    const pc = this.pc;
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;

    if (pc.careerOver) {
      this.buildCareerOver(w, h, y, cx, ix, panelW, innerW);
      return;
    }

    const team = this.teamOf(pc);
    const rows = standings(pc.league);
    const rank = rows.findIndex((r) => r.team.id === pc.teamId) + 1;

    addPanel(this, cx, y, panelW, 90, { depth: 2 });
    addBadge(this, ix + 26, y + 45, team, 46, 4);
    makeText(this, ix + 60, y + 10, team.name, 13, COLORS.cream, { depth: 4 });
    makeText(this, ix + 60, y + 30, `SEASON ${pc.seasonNumber} · ${pc.year} · ${DIVISION_INFO[pc.division].name}`, 9, COLORS.gold, {
      depth: 4
    });
    makeText(this, ix + 60, y + 47, `RECORD ${pc.record.w}-${pc.record.l} · #${rank} OF 12`, 12, COLORS.cream, { depth: 4 });
    makeText(
      this,
      ix + 60,
      y + 67,
      `GAME ${Math.min(pc.league.week + 1, pc.league.schedule.length)} OF ${pc.league.schedule.length} · TEAM OVR ${teamOverall(team)}`,
      9,
      COLORS.muted,
      { depth: 4 }
    );
    y += 100;

    const week = pc.league.week;
    const pairs = pc.league.schedule[week] || [];
    const pair = pairs.find(([a, b]) => a === pc.teamId || b === pc.teamId);
    if (pair) {
      const oppId = pair[0] === pc.teamId ? pair[1] : pair[0];
      const opp = pc.league.teams.find((t) => t.id === oppId);
      const oppRank = rows.findIndex((r) => r.team.id === oppId) + 1;
      const isHome = pair[1] === pc.teamId;
      addPanel(this, cx, y, panelW, 114, { depth: 2 });
      makeText(this, ix, y + 10, isHome ? 'NEXT GAME · HOME' : 'NEXT GAME · AWAY', 10, COLORS.gold, { depth: 4 });
      addBadge(this, ix + 26, y + 64, opp, 44, 4);
      makeText(this, ix + 60, y + 30, opp.name, 13, COLORS.cream, { depth: 4 });
      makeText(this, ix + 60, y + 50, `${DIVISION_INFO[opp.division].short} · ${starString(opp.prestige)} · TEAM OVR ${teamOverall(opp)}`, 10, COLORS.gold, {
        depth: 4
      });
      makeText(this, ix + 60, y + 68, `RECORD ${opp.record.w}-${opp.record.l} · #${oppRank} OF 12`, 10, COLORS.cream, { depth: 4 });
      makeText(this, ix + 60, y + 86, opp.arena, 9, COLORS.muted, { depth: 4 });
      y += 124;
    }

    const last = pc.gameLog[pc.gameLog.length - 1];
    if (last) {
      const lo = pc.league.teams.find((t) => t.id === last.oppId);
      addPanel(this, cx, y, panelW, 44, { depth: 2, fill: C.panel2 });
      makeText(
        this,
        ix,
        y + 8,
        `LAST: ${last.win ? 'W' : 'L'} ${last.teamScore}-${last.oppScore} vs ${lo ? lo.short : 'OPP'}`,
        10,
        COLORS.cream,
        { depth: 4 }
      );
      makeText(this, ix, y + 24, `${last.line.pts} PTS · ${last.line.reb} REB · ${last.line.ast} AST · ${last.line.stl} STL · ${last.line.blk} BLK`, 9, COLORS.gold, {
        depth: 4
      });
      y += 54;
    }

    makeButton(this, w / 2, Math.min(y + 40, h - 64), 'PLAY NEXT GAME ›', () => this.playNext(), 'green', {
      size: 18,
      padX: 24,
      padY: 12,
      depth: 6
    });
    makeText(this, w / 2, h - 22, 'ENTER / SPACE = PLAY NEXT GAME', 9, COLORS.muted, { origin: 0.5, depth: 4 });
  }

  buildCareerOver(w, h, y, cx, ix, panelW, innerW) {
    const pc = this.pc;
    addPanel(this, cx, y, panelW, 150, { depth: 2 });
    makeText(this, w / 2, y + 18, 'COLLEGE CAREER COMPLETE', 18, COLORS.gold, { origin: 0.5, depth: 4 });
    const tot = pc.history.reduce(
      (acc, s) => {
        acc.pts += s.totals.pts;
        acc.reb += s.totals.reb;
        acc.ast += s.totals.ast;
        return acc;
      },
      { pts: 0, reb: 0, ast: 0 }
    );
    makeText(this, w / 2, y + 50, `${pc.player.name} · ${pc.player.pos} · ${pc.history.length} SEASONS`, 11, COLORS.cream, {
      origin: 0.5,
      depth: 4
    });
    makeText(this, w / 2, y + 74, `CAREER: ${tot.pts} PTS · ${tot.reb} REB · ${tot.ast} AST`, 13, COLORS.gold, {
      origin: 0.5,
      depth: 4
    });
    makeText(
      this,
      w / 2,
      y + 100,
      pc.awards.length
        ? pc.awards.slice(-4).join(' · ') + (pc.awards.length > 4 ? ` (+${pc.awards.length - 4} MORE)` : '')
        : 'NO AWARDS — HEART OF A WALK-ON',
      10,
      COLORS.cream,
      { origin: 0.5, align: 'center', depth: 4, lineSpacing: 2, wrap: innerW }
    );
    y += 164;
    makeButton(this, w / 2, y + 28, 'START NEW CAREER', () => this.newCareer(), 'orange', {
      size: 16,
      padX: 20,
      padY: 11,
      depth: 6
    });
    makeButton(this, w / 2, y + 84, 'MAIN MENU', () => this.scene.start('Menu'), 'ghost', {
      size: 14,
      padX: 18,
      padY: 9,
      depth: 6
    });
  }

  playNext() {
    const save = loadSave();
    const pc = save.player;
    if (!pc || pc.careerOver) return;
    if (pc.league.week >= pc.league.schedule.length) return;
    const res = playPlayerGame(save, pc);
    if (!res) return;
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('whistle');
    this.scene.start('Result', res);
  }

  newCareer() {
    const save = loadSave();
    save.player = null;
    if (save.lastMode === 'player') save.lastMode = save.coach ? 'coach' : null;
    saveState(save);
    unlockAudio();
    sfx('click');
    this.scene.start('CreatePlayer', { step: 1 });
  }

  // ------------------------------------------------------------ history

  buildHistory(w, h) {
    const pc = this.pc;
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    let y = this.contentTop;

    const tot = pc.history.reduce(
      (acc, s) => {
        acc.pts += s.totals.pts;
        acc.reb += s.totals.reb;
        acc.ast += s.totals.ast;
        return acc;
      },
      { pts: 0, reb: 0, ast: 0 }
    );

    addPanel(this, cx, y, panelW, 56, { depth: 2 });
    makeText(this, ix, y + 10, `CAREER · ${pc.history.length} SEASON${pc.history.length === 1 ? '' : 'S'}`, 11, COLORS.gold, {
      depth: 4
    });
    makeText(this, ix, y + 30, `${tot.pts} PTS · ${tot.reb} REB · ${tot.ast} AST · ${pc.awards.length} AWARD${pc.awards.length === 1 ? '' : 'S'}`, 10, COLORS.cream, {
      depth: 4
    });
    y += 66;

    if (!pc.history.length) {
      makeText(this, w / 2, y + 34, 'No completed seasons yet. Play your first season!', 11, COLORS.muted, {
        origin: 0.5,
        depth: 4
      });
      return;
    }

    const entries = [...pc.history].reverse().slice(0, 4);
    entries.forEach((hEntry) => {
      addPanel(this, cx, y, panelW, 86, { depth: 2 });
      makeText(this, ix, y + 8, `YEAR ${hEntry.season} (${hEntry.year}) · ${hEntry.teamName}`, 11, COLORS.cream, { depth: 4 });
      makeText(this, right, y + 8, `${hEntry.record} · ${hEntry.finish}`, 10, COLORS.gold, { origin: 1, depth: 4 });
      makeText(
        this,
        ix,
        y + 28,
        `${fmt1(hEntry.averages.ppg)} PPG · ${fmt1(hEntry.averages.rpg)} RPG · ${fmt1(hEntry.averages.apg)} APG · OVR ${hEntry.ovr}`,
        10,
        COLORS.gold,
        { depth: 4 }
      );
      makeText(this, ix, y + 50, hEntry.awards.length ? hEntry.awards.join(' · ') : 'NO AWARDS', 9, hEntry.awards.length ? COLORS.cream : COLORS.muted, {
        depth: 4,
        wrap: innerW,
        regular: true
      });
      y += 94;
    });
  }
}
