// Player offseason choices: return, accept a transfer offer or declare for the pro draft.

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
  contentFrame,
  fmt1,
  IS_TOUCH,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';
import { DIVISION_INFO, YEARS } from '../engine/model.js';
import { TEAM_BY_ID } from '../data/teams.js';
import { ensurePlayerTransferOffers, playerDraftReport, resolvePlayerDecision } from '../engine/career.js';

function teamColor(team) {
  return parseInt(String(team && team.colors && team.colors[0] || '#f27624').replace('#', ''), 16) || C.orange;
}

export class CareerDecisionScene extends Phaser.Scene {
  constructor() {
    super('CareerDecision');
  }

  init(data) {
    const incoming = data || {};
    this.view = incoming.view || 'decision';
  }

  create() {
    buildTextures(this);
    const save = loadSave();
    const pc = save.player;
    if (!pc) {
      this.scene.start('Menu');
      return;
    }
    if (this.view === 'draft' && (!pc.draftResult || !pc.draftResultPending)) {
      this.scene.start('Player', { tab: 'season' });
      return;
    }
    if (this.view !== 'draft' && !pc.decisionPending) {
      this.scene.start('Player', { tab: 'season' });
      return;
    }
    if (this.view !== 'draft' && ensurePlayerTransferOffers(pc)) saveState(save);

    this.save = save;
    this.pc = pc;
    this.team = pc.league.teams.find((entry) => entry.id === pc.teamId);
    if (!this.team) {
      this.scene.start('Player', { tab: 'season' });
      return;
    }

    const { w, h } = setupViewport(this);
    this.gfx = this.add.graphics().setDepth(0);
    drawArena(this.gfx, w, h, { floorTop: 0.2, teamColors: this.team.colors, teamShort: this.team.short });

    if (this.view === 'draft') this.buildDraftNight(w, h);
    else this.buildDecision(w, h);

    this.input.keyboard.on('keydown', (event) => this.handleKey(event));
    bindResizeRestart(this, () => ({ view: this.view }));
  }

  buildDecision(w, h) {
    const pc = this.pc;
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    const season = pc.history[pc.history.length - 1];
    const report = playerDraftReport(pc);
    const finalYear = YEARS.indexOf(pc.year) >= YEARS.length - 1;
    const nextYear = YEARS[Math.min(YEARS.indexOf(pc.year) + 1, YEARS.length - 1)];
    const accent = teamColor(this.team);
    const offers = Array.isArray(pc.transferOffers) ? pc.transferOffers.slice(0, 3) : [];

    addTopBar(this, w, 'OFFSEASON DECISIONS', { onBack: () => this.scene.start('Menu'), right: `YEAR ${season ? season.season : pc.seasonNumber}` });
    this.add.rectangle(w / 2, 68, panelW, 22, C.panel, 0.9).setDepth(2);
    makeText(this, w / 2, 67, `${pc.player.name.toUpperCase()} · ${pc.year} SEASON COMPLETE`, 10, COLORS.gold, {
      origin: 0.5,
      depth: 4,
      wrap: innerW
    });

    const profileY = 82;
    addPanel(this, cx, profileY, panelW, 82, { depth: 2, accentColor: accent });
    addBadge(this, ix + 27, profileY + 41, this.team, 42, 4);
    const portrait = ensurePortrait(this, pc.player.look, this.team.colors, this.team.id);
    this.add.image(ix + 80, profileY + 41, portrait).setDisplaySize(46, 64).setDepth(4);
    makeText(this, ix + 112, profileY + 8, pc.player.name, 13, COLORS.cream, { depth: 4, wrap: innerW - 142 });
    makeText(this, ix + 112, profileY + 27, `${this.team.name} · ${DIVISION_INFO[pc.division].short}`, 8, COLORS.gold, {
      depth: 4,
      wrap: innerW - 122
    });
    makeText(this, ix + 112, profileY + 45, `OVR ${report.overall} · REP ${report.reputation}/100`, 9, COLORS.cream, { depth: 4 });
    makeText(
      this,
      ix + 112,
      profileY + 64,
      `${season ? season.record : '0-0'} · ${fmt1(report.ppg)} PPG · ${fmt1(report.rpg)} RPG · ${fmt1(report.apg)} APG`,
      8,
      COLORS.muted,
      { depth: 4, wrap: innerW - 122 }
    );

    const scoutY = 168;
    addPanel(this, cx, scoutY, panelW, 74, {
      depth: 2,
      accentColor: report.eligible ? C.green : C.gold,
      fill: 0x101d38
    });
    makeText(this, ix + 10, scoutY + 7, 'PRO SCOUT REPORT', 9, COLORS.gold, { depth: 4 });
    makeText(
      this,
      right - 10,
      scoutY + 7,
      report.eligible ? `ELIGIBLE · ${report.projection}` : 'NOT YET ELIGIBLE',
      8,
      report.eligible ? COLORS.green : COLORS.muted,
      { originX: 1, originY: 0, depth: 4 }
    );
    makeText(this, ix + 10, scoutY + 25, report.feedback, 8, COLORS.cream, {
      depth: 4,
      wrap: innerW - 20,
      lineSpacing: 1
    });
    makeText(
      this,
      ix + 10,
      scoutY + 55,
      `DRAFT THRESHOLD · OVR ${report.requiredOverall}+ · REP ${report.requiredReputation}+`,
      8,
      COLORS.sky,
      { depth: 4, wrap: innerW - 20 }
    );

    addPanel(this, cx, 248, panelW, 20, { depth: 2, fill: C.panel, accentColor: accent });
    makeText(this, ix + 10, 252, 'CHOOSE YOUR NEXT MOVE', 9, COLORS.gold, { depth: 4 });
    const cardY = 272;
    const cardH = 39;
    const gap = 3;
    this.addDecisionCard(cx, ix, right, panelW, innerW, cardY, cardH, {
      title: finalYear ? `FINISH COLLEGE AT ${this.team.short}` : `RETURN TO ${this.team.short}`,
      detail: finalYear ? 'Graduate after your final season.' : `Return for ${nextYear} · continue developing.`,
      action: '1',
      enabled: true,
      accent,
      callback: () => this.choose('stay')
    });
    this.addDecisionCard(cx, ix, right, panelW, innerW, cardY + cardH + gap, cardH, {
      title: 'DECLARE FOR THE PRO DRAFT',
      detail: report.eligible ? `Projected ${report.projection} · see draft-night result.` : 'Locked until scout thresholds are reached.',
      action: report.eligible ? '2' : 'LOCKED',
      enabled: report.eligible,
      accent: report.eligible ? C.gold : C.line,
      callback: () => this.choose('draft')
    });

    if (offers.length) {
      addPanel(this, cx, 360, panelW, 19, { depth: 2, fill: C.panel, accentColor: C.green });
      makeText(this, ix + 10, 363, 'TRANSFER OFFERS', 9, COLORS.gold, { depth: 4 });
      makeText(this, right - 10, 363, 'ACCEPT A PROGRAM · NIL PACKAGE INCLUDED', 7, COLORS.muted, {
        originX: 1,
        originY: 0,
        depth: 4
      });
      offers.forEach((offer, index) => {
        const y = 382 + index * 58;
        const program = TEAM_BY_ID[offer.teamId] || this.team;
        const card = addPanel(this, cx, y, panelW, 55, {
          depth: 2,
          fill: 0x10213d,
          accentColor: teamColor(program),
          strokeColor: C.line
        });
        card.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.choose('offer', offer.teamId));
        makeText(this, ix + 10, y + 8, offer.teamName || program.name, 9, COLORS.cream, {
          depth: 4,
          wrap: innerW - 86
        });
        makeText(
          this,
          ix + 10,
          y + 31,
          `${DIVISION_INFO[offer.division].short} · ${offer.projectedRole} · $${Math.round(offer.nilPackage / 1000)}K NIL`,
          8,
          COLORS.sky,
          { depth: 4, wrap: innerW - 86 }
        );
        makeText(this, right - 10, y + 20, IS_TOUCH ? 'ACCEPT ›' : `${index + 3} ACCEPT`, 7, COLORS.gold, {
          originX: 1,
          originY: 0,
          depth: 4
        });
      });
    } else if (!finalYear) {
      addPanel(this, cx, 360, panelW, 40, { depth: 2, fill: C.panel, accentColor: C.line });
      makeText(this, w / 2, 373, 'NO TRANSFER OFFERS AVAILABLE', 9, COLORS.muted, { origin: 0.5, depth: 4 });
    }

    this.add.rectangle(w / 2, h - 19, w, 34, C.navy, 0.86).setDepth(2);
    makeText(
      this,
      w / 2,
      h - 19,
      IS_TOUCH ? 'TAP A CHOICE OR OFFER' : '1 RETURN · 2 DRAFT · 3–5 ACCEPT OFFERS · ESC MENU',
      8,
      COLORS.cream,
      { origin: 0.5, depth: 4 }
    );
  }

  addDecisionCard(x, ix, right, panelW, innerW, y, h, { title, detail, action, enabled, accent, callback }) {
    const panel = addPanel(this, x, y, panelW, h, {
      depth: 2,
      fill: enabled ? C.panel : 0x10182a,
      accentColor: accent,
      strokeColor: enabled ? C.line : 0x26344d
    });
    if (enabled) panel.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
    makeText(this, ix + 10, y + 5, title, 9, enabled ? COLORS.cream : COLORS.muted, { depth: 4, wrap: innerW - 80 });
    makeText(this, ix + 10, y + 21, detail, 8, COLORS.muted, { depth: 4, wrap: innerW - 80 });
    makeText(this, right - 10, y + 12, action, 8, enabled ? COLORS.gold : COLORS.muted, {
      originX: 1,
      originY: 0,
      depth: 4
    });
  }

  buildDraftNight(w, h) {
    const result = this.pc.draftResult;
    const { cx, x: ix, innerW } = contentFrame(w);
    const panelW = contentFrame(w).cw;
    addTopBar(this, w, 'DRAFT NIGHT', { right: `YEAR ${result.season}` });
    this.add.rectangle(w / 2, 69, panelW, 22, C.panel, 0.9).setDepth(2);
    makeText(this, w / 2, 69, 'THE NEXT CHAPTER STARTS NOW', 10, COLORS.gold, { origin: 0.5, depth: 4 });

    const profileY = 88;
    addPanel(this, cx, profileY, panelW, 88, { depth: 2, accentColor: C.gold });
    addBadge(this, ix + 29, profileY + 44, this.team, 46, 4);
    const portrait = ensurePortrait(this, this.pc.player.look, this.team.colors, this.team.id);
    this.add.image(ix + 83, profileY + 45, portrait).setDisplaySize(50, 70).setDepth(4);
    makeText(this, ix + 117, profileY + 16, result.playerName, 15, COLORS.cream, { depth: 4, wrap: innerW - 135 });
    makeText(this, ix + 117, profileY + 43, result.college, 9, COLORS.gold, { depth: 4, wrap: innerW - 135 });
    makeText(this, ix + 117, profileY + 63, `OVR ${result.overall} · REP ${result.reputation}`, 9, COLORS.muted, { depth: 4 });

    const pickY = 190;
    addPanel(this, cx, pickY, panelW, 142, { depth: 2, fill: 0x17132b, accentColor: C.gold, strokeColor: 0x5b4b75 });
    makeText(this, w / 2, pickY + 19, 'DRAFTED', 13, COLORS.gold, { origin: 0.5, depth: 4 });
    makeText(this, w / 2, pickY + 58, `PICK #${String(result.pick).padStart(2, '0')}`, 30, COLORS.cream, { origin: 0.5, depth: 4 });
    makeText(this, w / 2, pickY + 96, `ROUND ${result.round} · PROJECTED ${result.projection}`, 10, COLORS.sky, { origin: 0.5, depth: 4 });
    makeText(this, w / 2, pickY + 119, 'YOUR DECISION IS RECORDED IN CAREER HISTORY', 7, COLORS.muted, { origin: 0.5, depth: 4 });

    addPanel(this, cx, 347, panelW, 96, { depth: 2, accentColor: C.sky });
    makeText(this, ix + 10, 358, 'SCOUT FEEDBACK', 9, COLORS.sky, { depth: 4 });
    makeText(this, ix + 10, 381, result.feedback, 9, COLORS.cream, {
      depth: 4,
      wrap: innerW - 20,
      lineSpacing: 3
    });
    makeText(this, ix + 10, 422, `${fmt1(result.ppg)} PPG · ${result.college}`, 8, COLORS.muted, { depth: 4, wrap: innerW - 20 });

    makeButton(this, w / 2, h - 56, 'CONTINUE TO CAREER SUMMARY ›', () => this.finishDraftNight(), 'gold', {
      size: 11,
      padX: 14,
      padY: 9,
      width: panelW - 30
    });
    this.add.rectangle(w / 2, h - 19, w, 34, C.navy, 0.86).setDepth(2);
    makeText(this, w / 2, h - 20, IS_TOUCH ? 'TAP TO CONTINUE' : 'ENTER / SPACE TO CONTINUE', 8, COLORS.cream, {
      origin: 0.5,
      depth: 4
    });
  }

  handleKey(event) {
    if (event.repeat) return;
    const key = String(event.key || '').toLowerCase();
    if (this.view === 'draft') {
      if (key === 'enter' || key === ' ' || key === 'escape') this.finishDraftNight();
      return;
    }
    if (key === 'escape') this.scene.start('Menu');
    else if (key === '1') this.choose('stay');
    else if (key === '2' && playerDraftReport(this.pc).eligible) this.choose('draft');
    else if (/^[3-5]$/.test(key)) {
      const offer = (this.pc.transferOffers || [])[Number(key) - 3];
      if (offer) this.choose('offer', offer.teamId);
    } else if (key === 'enter' || key === ' ') {
      if (YEARS.indexOf(this.pc.year) >= YEARS.length - 1 && !playerDraftReport(this.pc).eligible) this.choose('stay');
      else this.choose('stay');
    }
  }

  choose(choice, teamId = null) {
    const save = loadSave();
    const pc = save.player;
    const result = resolvePlayerDecision(pc, choice, teamId);
    if (!result.ok) {
      sfx('miss');
      return;
    }
    save.lastMode = 'player';
    saveState(save);
    unlockAudio();
    haptic(choice === 'draft' ? 'swish' : 'tick');
    sfx(choice === 'draft' ? 'whistle' : 'click');
    if (result.action === 'draft') {
      this.scene.restart({ view: 'draft' });
    } else {
      this.scene.start('Player', { tab: 'season' });
    }
  }

  finishDraftNight() {
    const save = loadSave();
    if (save.player) {
      save.player.draftResultPending = false;
      save.player.updatedAt = Date.now();
    }
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.start('Player', { tab: 'season' });
  }
}
