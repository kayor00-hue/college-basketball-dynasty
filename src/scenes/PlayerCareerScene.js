// Player career hub: profile, training, season games and career history.

import { buildTextures, ensurePortrait, addBadge } from '../art.js';
import { haptic } from '../haptics.js';
import { unlockAudio, sfx } from '../audio.js';
import { drawArena, TOURNAMENT_COLORS, TOURNAMENT_PALETTE } from '../court.js';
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
  num,
  IS_TOUCH,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';
import { buildRecordBook } from '../recordBookView.js';
import {
  playPlayerGame,
  playPlayerTournamentRound,
  simulatePlayerTournamentRound,
  trainPlayerAttr,
  buyPlayerCamp,
  playerOvr,
  playerAverages,
  playerTournamentPressure
} from '../engine/career.js';
import { ATTRS, ATTR_LABELS, DIVISION_INFO, fmtHeight, teamOverall } from '../engine/model.js';
import { standings } from '../engine/sim.js';

const TABS = [
  { key: 'profile', label: 'PROFILE' },
  { key: 'train', label: 'TRAIN' },
  { key: 'season', label: 'SEASON' },
  { key: 'history', label: 'HISTORY' },
  { key: 'records', label: 'RECORD BOOK' }
];

export class PlayerCareerScene extends Phaser.Scene {
  constructor() {
    super('Player');
  }

  init(data) {
    const d = data || {};
    this.tab = d.tab || 'profile';
    this.recordSection = d.recordSection || 'records';
    this.recordPage = Math.max(0, d.recordPage || 0);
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
    if (pc.awardsCeremonyPending && pc.awardsCeremony) {
      this.scene.start('Awards', { mode: 'player' });
      return;
    }
    if (pc.draftResultPending && pc.draftResult) {
      this.scene.start('CareerDecision', { view: 'draft' });
      return;
    }
    if (pc.decisionPending) {
      this.scene.start('CareerDecision', { view: 'decision' });
      return;
    }
    this.save = save;
    this.pc = pc;
    this.postseason = pc.phase === 'tournament' && !!pc.tournament;
    this.tournamentIntroPending = this.postseason && !pc.tournamentIntroShown;
    this.tournamentIntroOpen = false;
    const { w, h } = setupViewport(this);
    const homeTeam = this.teamOf(pc);
    this.gfx = this.add.graphics().setDepth(0);
    drawArena(this.gfx, w, h, {
      floorTop: 0.14,
      teamColors: this.postseason ? TOURNAMENT_COLORS : homeTeam.colors,
      teamShort: homeTeam.short,
      palette: this.postseason ? TOURNAMENT_PALETTE : undefined
    });

    addTopBar(this, w, 'PLAYER CAREER', {
      onBack: () => this.scene.start('Menu'),
      right: `${fmtMoney(pc.player.nil)} NIL`
    });

    const tabsH = buildTabs(this, TABS, this.tab, 58, w, (key) => this.switchTab(key), 12, num(homeTeam.colors[0]));
    this.contentTop = 58 + tabsH + 8;

    if (this.tab === 'train') this.buildTrain(w, h);
    else if (this.tab === 'season') this.buildSeason(w, h);
    else if (this.tab === 'history') this.buildHistory(w, h);
    else if (this.tab === 'records') {
      buildRecordBook(this, w, h, this.contentTop, this.save, this.recordSection, this.recordPage, (section, page) => this.setRecordBook(section, page));
    } else this.buildProfile(w, h);

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      if (this.tournamentIntroOpen) {
        if (k === 'enter' || k === ' ' || k === 'escape') this.dismissTournamentIntro();
        return;
      }
      if (this.tab === 'records' && this.recordSection === 'banners') {
        if (k === 'arrowleft') {
          this.setRecordBook('banners', this.recordPage + 1);
          return;
        }
        if (k === 'arrowright' && this.recordPage > 0) {
          this.setRecordBook('banners', this.recordPage - 1);
          return;
        }
      }
      const map = { '1': 'profile', '2': 'train', '3': 'season', '4': 'history', '5': 'records' };
      if (map[k]) this.switchTab(map[k]);
      else if (k === 'escape') {
        sfx('click');
        this.scene.start('Menu');
      } else if (k === 'enter' || k === ' ') {
        if (this.tab === 'season') this.playNext();
      }
    });

    bindResizeRestart(this, () => ({ tab: this.tab, recordSection: this.recordSection, recordPage: this.recordPage }));
    if (this.tournamentIntroPending) this.showTournamentIntro(w, h);
  }

  showTournamentIntro(w, h) {
    const tournament = this.pc.tournament;
    if (!tournament || !this.tournamentIntroPending) return;
    this.tournamentIntroOpen = true;

    const team = this.teamOf(this.pc);
    const seed = tournament.seeds.indexOf(this.pc.teamId) + 1;
    const panelW = Math.min(420, w - 32);
    const panelH = 252;
    const cx = w / 2;
    const cy = h / 2;
    const top = cy - panelH / 2;
    const objects = [];
    const track = (object) => {
      objects.push(object);
      return object;
    };
    const shade = track(this.add.rectangle(0, 0, w, h, 0x03020a, 0.88).setOrigin(0, 0).setDepth(80).setAlpha(0));
    shade.setInteractive({ useHandCursor: true });
    shade.on('pointerdown', () => this.dismissTournamentIntro());

    const shadow = track(this.add.rectangle(cx, cy + 5, panelW, panelH, 0x02030a, 1).setDepth(81).setAlpha(0).setY(cy + 22));
    const panel = track(
      this.add
        .rectangle(cx, cy, panelW, panelH, 0x17132b, 0.99)
        .setDepth(82)
        .setStrokeStyle(2, TOURNAMENT_PALETTE.gold, 1)
        .setAlpha(0)
        .setY(cy + 16)
    );
    const rail = track(
      this.add.rectangle(cx, top + 3, panelW - 4, 4, TOURNAMENT_PALETTE.orange, 1).setDepth(83).setAlpha(0)
    );
    const addIntroText = (y, text, size, color, opts = {}) =>
      track(makeText(this, cx, y, text, size, color, { origin: 0.5, depth: 85, ...opts }).setAlpha(0));
    const reveal = (object, delay = 0, rise = 8) => {
      const y = object.y;
      if (rise) object.setY(y + rise);
      this.tweens.add({ targets: object, y, alpha: 1, duration: 300, delay, ease: 'Cubic.easeOut' });
    };

    const label = addIntroText(top + 25, 'REGULAR SEASON COMPLETE', 9, TOURNAMENT_COLORS[1]);
    const title = addIntroText(top + 53, 'TOURNAMENT TIME', 22, COLORS.cream);
    const detail = addIntroText(
      top + 91,
      seed > 0 ? `SEED #${seed} · WIN OR GO HOME` : `${team.name.toUpperCase()} MISSED THE TOP EIGHT`,
      10,
      COLORS.muted,
      { align: 'center', wrap: panelW - 36, lineSpacing: 2 }
    );

    const stageY = top + 155;
    const chipGap = 8;
    const chipW = Math.min(94, (panelW - 40 - chipGap * 2) / 3);
    const totalW = chipW * 3 + chipGap * 2;
    const startX = cx - totalW / 2;
    const route = track(this.add.graphics().setDepth(83.5).setAlpha(0));
    route.lineStyle(2, TOURNAMENT_PALETTE.orange, 0.9);
    route.lineBetween(startX + chipW, stageY + 16, startX + chipW + chipGap, stageY + 16);
    route.lineBetween(startX + chipW * 2 + chipGap, stageY + 16, startX + chipW * 2 + chipGap * 2, stageY + 16);

    ['ROUND OF 8', 'SEMIFINAL', 'TITLE GAME'].forEach((stage, index) => {
      const x = startX + index * (chipW + chipGap);
      const isFinal = index === 2;
      const chip = track(
        this.add
          .rectangle(x + chipW / 2, stageY + 16, chipW, 32, isFinal ? TOURNAMENT_PALETTE.gold : 0x302052, 1)
          .setDepth(84)
          .setStrokeStyle(1, isFinal ? TOURNAMENT_PALETTE.gold : TOURNAMENT_PALETTE.wallLight, 1)
          .setAlpha(0)
          .setY(stageY + 26)
      );
      const chipText = addIntroText(stageY + 16, stage, 8, isFinal ? '#17132b' : COLORS.cream, { depth: 85 });
      reveal(chip, 350 + index * 110);
      reveal(chipText, 370 + index * 110);
    });

    const prompt = addIntroText(
      top + 225,
      IS_TOUCH ? 'TAP ANYWHERE TO CONTINUE' : 'PRESS ENTER / SPACE TO CONTINUE',
      8,
      TOURNAMENT_COLORS[1]
    );
    this.tournamentIntroObjects = objects;

    this.tweens.add({ targets: shade, alpha: 0.88, duration: 240, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: shadow, alpha: 0.85, y: cy + 6, duration: 360, ease: 'Back.easeOut' });
    this.tweens.add({ targets: panel, alpha: 1, y: cy, duration: 360, ease: 'Back.easeOut' });
    reveal(rail, 100, 0);
    reveal(label, 130);
    reveal(title, 190, 12);
    reveal(detail, 250, 8);
    reveal(route, 320, 0);
    reveal(prompt, 650, 4);
  }

  dismissTournamentIntro() {
    if (!this.tournamentIntroOpen) return;
    this.tournamentIntroOpen = false;
    this.tournamentIntroPending = false;
    this.pc.tournamentIntroShown = true;
    this.pc.updatedAt = Date.now();
    saveState(this.save);
    haptic('tick');
    sfx('click');

    const objects = this.tournamentIntroObjects || [];
    this.tweens.add({
      targets: objects,
      alpha: 0,
      duration: 160,
      ease: 'Quad.easeIn',
      onComplete: () => {
        objects.forEach((object) => object.destroy());
        this.tournamentIntroObjects = [];
      }
    });
  }

  switchTab(key) {
    if (key === this.tab) return;
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({
      tab: key,
      recordSection: this.recordSection,
      recordPage: this.recordPage
    });
  }

  setRecordBook(section, page = 0) {
    this.scene.restart({ tab: 'records', recordSection: section, recordPage: Math.max(0, page) });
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
    const accent = num(team.colors[0]);
    let y = this.contentTop;

    // A compact media-day player card: team-color frame, portrait, identity and rating.
    const cardH = 174;
    addPanel(this, cx, y, panelW, cardH, { depth: 2, accentColor: accent });
    const portraitFrame = this.add.graphics().setDepth(3);
    portraitFrame.fillStyle(C.deep, 1);
    portraitFrame.fillRect(ix + 8, y + 11, 100, 151);
    portraitFrame.fillStyle(accent, 1);
    portraitFrame.fillRect(ix + 8, y + 11, 100, 4);
    portraitFrame.fillStyle(0xffffff, 0.12);
    portraitFrame.fillRect(ix + 12, y + 18, 92, 1);
    portraitFrame.lineStyle(2, C.line, 1);
    portraitFrame.strokeRect(ix + 8, y + 11, 100, 151);
    const pKey = ensurePortrait(this, pc.player.look, team.colors, team.id);
    this.add.image(ix + 58, y + 88, pKey).setDisplaySize(96, 136).setDepth(4);

    makeText(this, ix + 120, y + 14, pc.player.name, pc.player.name.length > 13 ? 16 : 19, COLORS.cream, { depth: 4 });
    makeText(this, ix + 120, y + 41, `${team.name.toUpperCase()}  ·  ${DIVISION_INFO[pc.division].short}`, 9, COLORS.gold, {
      depth: 4,
      wrap: innerW - 128
    });
    makeText(this, ix + 120, y + 60, `#${pc.player.look.num}  ·  ${pc.player.pos}  ·  ${pc.year}  ·  ${fmtHeight(pc.player.height)}`, 9, COLORS.muted, {
      depth: 4
    });

    const rating = this.add.graphics().setDepth(3);
    rating.fillStyle(C.panel2, 1);
    rating.fillRect(ix + 118, y + 82, 72, 75);
    rating.fillStyle(accent, 1);
    rating.fillRect(ix + 118, y + 82, 72, 3);
    rating.lineStyle(1, C.line, 1);
    rating.strokeRect(ix + 118, y + 82, 72, 75);
    makeText(this, ix + 154, y + 91, 'OVERALL', 8, COLORS.muted, { origin: 0.5, depth: 4 });
    makeText(this, ix + 154, y + 119, String(ovr), 31, COLORS.gold, { origin: 0.5, depth: 4 });
    makeText(this, ix + 154, y + 143, 'RATING', 8, COLORS.cream, { origin: 0.5, depth: 4 });

    const infoX = ix + 202;
    const infoW = Math.max(78, innerW - 210);
    makeText(this, infoX, y + 88, `${starString(pc.player.stars)}  ·  ${pc.player.archetype.toUpperCase()}`, 9, COLORS.gold, {
      depth: 4,
      wrap: infoW
    });
    makeText(this, infoX, y + 114, `NIL  ${fmtMoney(pc.player.nil)}`, 11, COLORS.cream, { depth: 4 });
    makeText(this, infoX, y + 137, `REPUTATION  ${Math.round(pc.player.reputation)}/100`, 9, COLORS.muted, { depth: 4 });
    y += cardH + 10;

    const attrH = 34 + ATTRS.length * 23;
    addPanel(this, cx, y, panelW, attrH, { depth: 2, accentColor: accent });
    makeText(this, ix + 2, y + 10, 'PLAYER SKILL PROFILE', 11, COLORS.gold, { depth: 4 });
    makeText(this, cx + panelW - 16, y + 10, 'CURRENT RATINGS', 8, COLORS.muted, { origin: 1, depth: 4 });
    ATTRS.forEach((a, i) => {
      const ry = y + 31 + i * 23;
      makeText(this, ix + 2, ry, ATTR_LABELS[a], 9, COLORS.cream, { depth: 4 });
      makeText(this, ix + 96, ry - 1, String(pc.player.attrs[a]), 12, COLORS.gold, { depth: 4 });
      drawBar(this, ix + 128, ry + 3, Math.max(72, innerW - 134), 9, pc.player.attrs[a] / 100, accent, { depth: 4 });
    });
    y += attrH + 10;

    const avg = playerAverages(pc.totals);
    const bioH = 88;
    addPanel(this, cx, y, panelW, bioH, { depth: 2, accentColor: accent });
    makeText(this, ix + 2, y + 8, `${pc.player.hometown}  ·  ${fmtHeight(pc.player.height)}  ·  ${pc.player.archetype}`, 9, COLORS.cream, {
      depth: 4,
      wrap: innerW
    });
    makeText(this, cx + panelW - 16, y + 8, `SEASON ${pc.seasonNumber}  ·  ${avg.gp} GP`, 8, COLORS.muted, { origin: 1, depth: 4 });
    const cells = [
      ['PPG', avg.ppg],
      ['RPG', avg.rpg],
      ['APG', avg.apg],
      ['SPG', avg.spg],
      ['BPG', avg.bpg]
    ];
    const cellGap = 5;
    const cellW = (innerW - cellGap * (cells.length - 1)) / cells.length;
    cells.forEach(([label, value], i) => {
      const x = ix + i * (cellW + cellGap);
      const tile = this.add.rectangle(x + cellW / 2, y + 57, cellW, 43, C.panel2, 1)
        .setDepth(3)
        .setStrokeStyle(1, C.line, 1);
      tile.setOrigin(0.5);
      makeText(this, x + cellW / 2, y + 49, fmt1(value), 13, COLORS.cream, { origin: 0.5, depth: 4 });
      makeText(this, x + cellW / 2, y + 66, label, 8, COLORS.gold, { origin: 0.5, depth: 4 });
    });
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
    const tournament = pc.phase === 'tournament' ? pc.tournament : null;
    const round = tournament && tournament.rounds[Math.min(tournament.round, tournament.rounds.length - 1)];
    const phaseLabel = tournament ? `DIVISION TOURNAMENT · ${round ? round.name : 'COMPLETE'}` : 'REGULAR SEASON';
    const seed = tournament ? tournament.seeds.indexOf(pc.teamId) + 1 : 0;

    addPanel(this, cx, y, panelW, 90, {
      depth: 2,
      accentColor: tournament ? TOURNAMENT_PALETTE.gold : undefined,
      fill: tournament ? 0x15112b : undefined,
      strokeColor: tournament ? TOURNAMENT_PALETTE.wallLight : undefined
    });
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
      tournament
        ? `${phaseLabel} · ${seed > 0 ? `SEED #${seed}` : 'NOT SEEDED'} · TEAM OVR ${teamOverall(team)}`
        : `GAME ${Math.min(pc.league.week + 1, pc.league.schedule.length)} OF ${pc.league.schedule.length} · TEAM OVR ${teamOverall(team)}`,
      8,
      COLORS.muted,
      { depth: 4, wrap: innerW - 64 }
    );
    y += 100;

    if (tournament) {
      y = this.buildPlayerTournamentPanel(cx, ix, panelW, innerW, y, tournament, team, seed);
    } else {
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

    const currentRound = tournament && tournament.rounds[Math.min(tournament.round, tournament.rounds.length - 1)];
    const userAlive = currentRound && currentRound.matchups.some((m) => m.a === pc.teamId || m.b === pc.teamId);
    const actionLabel = tournament
      ? tournament.champion
        ? 'FINISH SEASON ›'
        : userAlive
          ? `PLAY ${currentRound.name} ›`
          : `SIMULATE ${currentRound ? currentRound.name : 'NEXT ROUND'} ›`
      : 'PLAY NEXT GAME ›';
    makeButton(this, w / 2, Math.min(y + 40, h - 64), actionLabel, () => this.playNext(), 'green', {
      size: 16,
      padX: 20,
      padY: 12,
      depth: 6
    });
    makeText(this, w / 2, h - 22, `ENTER / SPACE = ${actionLabel.replace(' ›', '')}`, 8, COLORS.muted, { origin: 0.5, depth: 4 });
  }

  buildPlayerTournamentPanel(cx, ix, panelW, innerW, y, tournament, team, seed) {
    const round = tournament.rounds[Math.min(tournament.round, tournament.rounds.length - 1)];
    const matchup = round && round.matchups.find((m) => m.a === team.id || m.b === team.id);
    const elimination = tournament.rounds.find((entry) =>
      entry.matchups.some((m) => (m.a === team.id || m.b === team.id) && m.winner && m.winner !== team.id)
    );
    const pressure = playerTournamentPressure(this.pc);
    addPanel(this, cx, y, panelW, 132, {
      depth: 2,
      fill: 0x15112b,
      accentColor: TOURNAMENT_PALETTE.gold,
      strokeColor: TOURNAMENT_PALETTE.wallLight
    });

    if (tournament.champion) {
      makeText(this, ix, y + 10, 'TOURNAMENT COMPLETE', 11, TOURNAMENT_COLORS[1], { depth: 4 });
      makeText(this, ix, y + 34, tournament.champion === team.id ? 'DIVISION CHAMPIONS!' : 'CHAMPIONSHIP BRACKET COMPLETE', 13, COLORS.cream, { depth: 4 });
      makeText(this, ix, y + 62, 'Season honors and history are ready.', 9, COLORS.muted, { depth: 4 });
    } else if (matchup) {
      const oppId = matchup.a === team.id ? matchup.b : matchup.a;
      const opp = this.pc.league.teams.find((entry) => entry.id === oppId);
      makeText(this, ix, y + 10, `${round.name} · SEED #${seed}`, 11, TOURNAMENT_COLORS[1], { depth: 4 });
      makeText(this, ix, y + 34, `${team.short} VS ${opp ? opp.name : 'TBD'}`, 13, COLORS.cream, { depth: 4, wrap: innerW });
      makeText(this, ix, y + 62, opp ? `${DIVISION_INFO[opp.division].short} · TEAM OVR ${teamOverall(opp)} · WIN OR GO HOME` : 'WIN OR GO HOME', 9, COLORS.muted, { depth: 4, wrap: innerW });
    } else {
      const status = seed ? `ELIMINATED IN ${elimination ? elimination.name : 'TOURNAMENT'}` : 'MISSED THE TOP EIGHT';
      makeText(this, ix, y + 10, `${round ? round.name : 'TOURNAMENT'} · ${status}`, 10, TOURNAMENT_COLORS[1], { depth: 4, wrap: innerW });
      makeText(this, ix, y + 36, 'The bracket advances one round with each simulation.', 9, COLORS.cream, { depth: 4, wrap: innerW });
      makeText(this, ix, y + 62, `${team.short} · REGULAR SEASON ${this.pc.record.w}-${this.pc.record.l}`, 9, COLORS.muted, { depth: 4 });
    }

    const pressureEffect = pressure.penalty ? `OFFENSE −${pressure.penalty} IN BRACKET GAMES` : 'NO OFFENSE PENALTY';
    makeText(this, ix, y + 94, `PRESSURE ${pressure.pressure} · ${pressureEffect}`, 8, TOURNAMENT_COLORS[1], {
      depth: 4,
      wrap: innerW
    });
    drawBar(this, ix, y + 114, innerW, 8, pressure.pressure / 100, TOURNAMENT_PALETTE.orange, {
      depth: 4,
      bg: 0x281d3d
    });
    return y + 142;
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
    const careerLine = pc.draftResult
      ? `${pc.player.name} · ${pc.player.pos} · DRAFT PICK #${pc.draftResult.pick}`
      : `${pc.player.name} · ${pc.player.pos} · ${pc.history.length} SEASONS`;
    makeText(this, w / 2, y + 50, careerLine, 11, COLORS.cream, {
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

    if (pc.phase === 'tournament' && pc.tournament) {
      const round = pc.tournament.rounds[Math.min(pc.tournament.round, pc.tournament.rounds.length - 1)];
      const userAlive = round && round.matchups.some((m) => m.a === pc.teamId || m.b === pc.teamId);
      if (userAlive) {
        const res = playPlayerTournamentRound(save, pc);
        if (!res) return;
        saveState(save);
        unlockAudio();
        haptic('tick');
        sfx('whistle');
        if (save.settings.matchHighlights) this.scene.start('Highlights', { result: res, playerName: this.pc.player.name });
        else this.scene.start('Result', res);
      } else {
        const advanced = simulatePlayerTournamentRound(save, pc);
        if (!advanced) return;
        saveState(save);
        unlockAudio();
        haptic('tick');
        sfx('click');
        if (advanced.seasonEnd) this.scene.start('Awards', { mode: 'player' });
        else this.scene.restart({ tab: 'season' });
      }
      return;
    }

    if (pc.league.week >= pc.league.schedule.length) return;
    const res = playPlayerGame(save, pc);
    if (!res) return;
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('whistle');
    if (save.settings.matchHighlights) this.scene.start('Highlights', { result: res, playerName: this.pc.player.name });
    else this.scene.start('Result', res);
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
      const historyLine = [hEntry.tournament, ...hEntry.awards, hEntry.decision].filter(Boolean).join(' · ') || 'NO AWARDS';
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
      makeText(this, ix, y + 50, historyLine, 9, hEntry.champion ? COLORS.gold : hEntry.awards.length ? COLORS.cream : COLORS.muted, {
        depth: 4,
        wrap: innerW,
        regular: true
      });
      y += 94;
    });
  }
}
