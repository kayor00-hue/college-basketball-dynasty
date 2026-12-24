// Main hub: start either career and keep both save slots directly accessible.

import { buildTextures, ensurePortrait, ensureCoachPortrait } from '../art.js';
import { registerIcons } from '../icons.js';
import { haptic } from '../haptics.js';
import { unlockAudio, setMuted, isMuted, sfx } from '../audio.js';
import { drawArena } from '../court.js';
import { IS_TOUCH, COLORS, C, makeText, makeButton, num, setupViewport } from '../ui.js';
import { loadSave, saveState, touchCareer, continueTarget } from '../state.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  preload() {
    registerIcons(this, ['volume-2', 'volume-x']);
  }

  create() {
    buildTextures(this);
    this.save = loadSave();
    setMuted(!!this.save.settings.muted);
    this.gfx = this.add.graphics().setDepth(0);
    this.courtGfx = this.add.graphics().setDepth(2).setVisible(false);
    this.railBg = this.add.rectangle(0, 0, 100, 100, C.deep, 0.98).setOrigin(0, 0).setDepth(1).setStrokeStyle(3, C.line, 1).setVisible(false);
    this.railFx = this.add.graphics().setDepth(1.2).setVisible(false);
    this.railTitle = makeText(this, 0, 0, 'CAREER CENTER', 11, COLORS.gold, { origin: 0.5, depth: 4 }).setVisible(false);
    this.footerBg = this.add.rectangle(0, 0, 100, 24, C.deep, 0.94).setOrigin(0, 0).setDepth(4.5).setVisible(false);
    this.arenaTag = makeText(this, 0, 0, 'DIVISION I · 36 PROGRAMS · ONE DYNASTY', 10, COLORS.cream, { origin: 0.5, depth: 4 }).setVisible(false);

    this.kicker = makeText(this, 0, 0, 'THE COLLEGE HOOPS SIM', 9, COLORS.sky, {
      origin: 0.5,
      depth: 4,
      stroke: '#080f22',
      strokeThickness: 3
    });
    this.title = makeText(this, 0, 0, 'COLLEGE\nBASKETBALL DYNASTY', 30, COLORS.cream, {
      origin: 0.5,
      align: 'center',
      stroke: '#080f22',
      strokeThickness: 6,
      depth: 4
    });
    this.sub = makeText(this, 0, 0, 'BUILD A PROGRAM. MAKE A LEGEND.', 10, COLORS.gold, {
      origin: 0.5,
      depth: 4,
      stroke: '#080f22',
      strokeThickness: 4
    });

    this.playerImg = this.add.image(0, 0, 'player').setDepth(5);
    this.ballImg = this.add.image(0, 0, 'ball').setDepth(5);

    this.playBtn = makeButton(this, 0, 0, 'PLAYER CAREER', () => this.go('CreatePlayer', { step: 1 }), 'orange', {
      size: 13,
      padX: 12,
      padY: 10,
      width: 220,
      height: 42,
      depth: 9
    });
    this.coachBtn = makeButton(this, 0, 0, 'COACH DYNASTY', () => this.go('CoachSetup', {}), 'green', {
      size: 13,
      padX: 12,
      padY: 10,
      width: 220,
      height: 42,
      depth: 9
    });
    this.continueBtn = makeButton(this, 0, 0, 'CONTINUE LAST SAVE ›', () => this.continueGame(), 'gold', {
      size: 11,
      padX: 12,
      padY: 8,
      width: 220,
      height: 38,
      depth: 9
    });
    this.settingsBtn = makeButton(this, 0, 0, 'SETTINGS', () => this.go('Settings', {}), 'navy', {
      size: 13,
      padX: 17,
      padY: 8,
      width: 170,
      height: 38,
      depth: 9
    });

    this.playerCard = this.createSaveCard('player');
    this.coachCard = this.createSaveCard('coach');
    this.hint = makeText(this, 0, 0, '', 11, COLORS.muted, { origin: 0.5, depth: 5 });

    this.soundBtn = this.add
      .image(0, 0, 'icon-volume-2')
      .setDepth(10)
      .setScale(0.36)
      .setInteractive({ useHandCursor: true });
    this.soundBtn.on('pointerdown', () => this.toggleSound());

    this.refresh();
    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      if (k === '1') this.go('CreatePlayer', { step: 1 });
      else if (k === '2') this.go('CoachSetup', {});
      else if (k === 'p') this.openCareer('player');
      else if (k === 'c') this.openCareer('coach');
      else if (k === '3' || k === 'enter') this.continueGame();
      else if (k === '4' || k === 's') this.go('Settings', {});
      else if (k === 'm') this.toggleSound();
    });

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
    this.layout(this.scale.gameSize);
  }

  createSaveCard(mode) {
    const bg = this.add
      .rectangle(0, 0, 150, 104, C.panel, 0.98)
      .setOrigin(0, 0)
      .setDepth(2)
      .setStrokeStyle(2, C.line, 1)
      .setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => this.openCareer(mode));
    bg.on('pointerover', () => bg.setFillStyle(C.panel2, 1));
    bg.on('pointerout', () => bg.setFillStyle(this[`${mode}Card`].hasSave ? C.panel2 : C.panel, 0.98));
    const shadow = this.add.rectangle(0, 0, 150, 104, 0x050a16, 0.6).setOrigin(0, 0).setDepth(1.8);
    const trim = this.add.graphics().setDepth(3);
    const art = this.add.image(0, 0, 'ball').setDepth(4);
    const label = makeText(this, 0, 0, '', 10, COLORS.gold, { depth: 5 });
    const main = makeText(this, 0, 0, '', 11, COLORS.cream, { depth: 5 });
    const detail = makeText(this, 0, 0, '', 10, COLORS.muted, { depth: 5, lineSpacing: 2, regular: true });
    const action = makeText(this, 0, 0, '', 10, COLORS.sky, { depth: 5, regular: true });
    return { mode, bg, shadow, trim, art, label, main, detail, action, hasSave: false };
  }

  refresh() {
    this.save = loadSave();
    this.updateSaveCard(this.playerCard);
    this.updateSaveCard(this.coachCard);
    const team = this.activeTeam();
    const playerCareer = this.save.player;
    const playerTeam = playerCareer && playerCareer.league.teams.find((entry) => entry.id === playerCareer.teamId);
    const heroTeam = playerTeam || team;
    if (playerCareer) {
      const player = playerCareer.player;
      this.playerImg.setTexture(ensurePortrait(this, player.look || { skin: 2, hair: 2, num: 23 }, heroTeam ? heroTeam.colors : ['#d95f18', '#f3e3c8'], heroTeam ? heroTeam.id : 'player-hero'));
    } else {
      this.playerImg.setTexture(ensurePortrait(this, { skin: 2, hair: 2, num: 23 }, heroTeam ? heroTeam.colors : ['#d95f18', '#f3e3c8'], heroTeam ? heroTeam.id : 'default-hero'));
    }
    const key = isMuted() ? 'icon-volume-x' : 'icon-volume-2';
    if (this.textures.exists(key)) this.soundBtn.setTexture(key);
  }

  activeTeam() {
    const mode = this.save.lastMode;
    const career = (mode && this.save[mode]) || this.save.player || this.save.coach;
    return career && career.league && career.league.teams.find((team) => team.id === career.teamId);
  }

  updateSaveCard(card) {
    const { mode } = card;
    const career = this.save[mode];
    const hasSave = !!career;
    const teams = career && career.league && Array.isArray(career.league.teams) ? career.league.teams : [];
    const team = career ? teams.find((t) => t.id === career.teamId) : null;
    card.hasSave = hasSave;
    card.accentColor = hasSave && team ? num(team.colors[0]) : C.gold;
    card.bg.setFillStyle(hasSave ? C.panel2 : C.panel, 0.98);
    card.bg.setStrokeStyle(2, hasSave ? card.accentColor : C.line, hasSave ? 1 : 0.8);
    card.label.setText(mode === 'player' ? 'PLAYER CAREER' : 'COACH DYNASTY');
    if (hasSave) {
      const record = career.record || { w: 0, l: 0 };
      if (mode === 'player') {
        const player = career.player || {};
        const look = player.look || { skin: 0, hair: 0, num: 23 };
        card.art.setTexture(ensurePortrait(this, look, (team && team.colors) || ['#e8792b', '#f3e3c8'], team ? team.id : 'player-save'));
        card.main.setText((player.name || 'PLAYER').slice(0, 13));
        card.detail.setText(`${team ? team.short : 'COLLEGE'} · YR ${career.seasonNumber || 1}\n${record.w || 0}-${record.l || 0} RECORD`);
      } else {
        card.art.setTexture(team ? ensureCoachPortrait(this, team) : 'player');
        card.main.setText(team ? team.name.slice(0, 16) : 'COACH CAREER');
        card.detail.setText(`${team ? team.short : 'COLLEGE'} · YR ${career.seasonNumber || 1}\n${record.w || 0}-${record.l || 0} RECORD`);
      }
      card.action.setText('TAP TO RESUME ›');
      card.action.setColor(COLORS.gold);
      card.art.setAlpha(1);
    } else {
      card.art.setTexture(mode === 'player' ? 'player' : 'ball').setAlpha(0.72);
      card.main.setText('EMPTY SAVE SLOT');
      card.detail.setText('Start a new career\nto build this save.');
      card.action.setText(mode === 'player' ? 'CREATE PLAYER ›' : 'CHOOSE PROGRAM ›');
      card.action.setColor(COLORS.muted);
    }
  }

  toggleSound() {
    unlockAudio();
    const next = !isMuted();
    setMuted(next);
    this.save.settings.muted = next;
    saveState(this.save);
    if (!next) sfx('click');
    this.refresh();
  }

  go(key, data) {
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.start(key, data);
  }

  openCareer(mode) {
    const save = loadSave();
    if (!save[mode]) {
      this.go(mode === 'player' ? 'CreatePlayer' : 'CoachSetup', mode === 'player' ? { step: 1 } : {});
      return;
    }
    this.resumeCareer(mode, save);
  }

  resumeCareer(mode, save = loadSave()) {
    if (!save[mode]) {
      sfx('miss');
      return;
    }
    touchCareer(save, mode);
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.start(mode === 'player' ? 'Player' : 'Coach', {
      tab: mode === 'player' ? 'profile' : 'roster'
    });
  }

  continueGame() {
    const save = loadSave();
    const target = continueTarget(save);
    if (!target) {
      sfx('miss');
      return;
    }
    this.resumeCareer(target, save);
  }

  layout(gameSize) {
    const { w, h } = setupViewport(this);
    const wide = w >= 780 && w / h >= 1.2;
    const top = Math.round(h * (wide ? 0.27 : 0.25));
    const homeTeam = this.activeTeam();
    drawArena(this.gfx, w, h, { floorTop: top / h, teamColors: homeTeam && homeTeam.colors, teamShort: homeTeam && homeTeam.short });

    if (wide) {
      const railW = Math.min(500, Math.max(360, Math.round(w * 0.32)));
      const railX = w - railW;
      const railCenter = railX + railW / 2;
      const heroW = railX;
      this.railBg.setPosition(railX, 0).setSize(railW, h).setVisible(true);
      this.railFx.setVisible(true).clear();
      this.railFx.fillStyle(C.line, 1);
      this.railFx.fillRect(railX, 0, 3, h);
      this.railFx.fillStyle(C.orange, 1);
      this.railFx.fillRect(railX + 4, 0, 2, h);
      this.railFx.fillStyle(C.gold, 0.78);
      this.railFx.fillRect(railX + 10, 28, railW - 30, 2);
      this.railFx.fillStyle(C.panel3, 0.9);
      this.railFx.fillRect(railX + 18, 62, railW - 36, 2);

      this.courtGfx.setVisible(true).clear();
      this.courtGfx.fillStyle(C.deep, 0.88);
      this.courtGfx.fillRect(28, h - 78, heroW - 56, 44);
      this.courtGfx.lineStyle(2, C.gold, 0.86);
      this.courtGfx.strokeRect(28, h - 78, heroW - 56, 44);
      this.courtGfx.fillStyle(C.orange, 1);
      this.courtGfx.fillRect(38, h - 68, 5, 23);

      this.kicker.setPosition(heroW / 2, top * 0.18);
      this.title.setPosition(heroW / 2, top * 0.51).setFontSize(Math.max(24, Math.min(34, heroW * 0.04)));
      this.sub.setPosition(heroW / 2, top * 0.94).setFontSize(11);
      this.playerImg.setPosition(heroW * 0.38, top + (h - top) * 0.43).setDisplaySize(166, 214);
      this.ballBaseX = heroW * 0.63;
      this.ballBaseY = top + (h - top) * 0.61;
      this.ballImg.setPosition(this.ballBaseX, this.ballBaseY).setDisplaySize(54, 54);
      this.arenaTag.setText(homeTeam ? `${homeTeam.arena.toUpperCase()}  ·  ${homeTeam.short}` : '36 PROGRAMS  ·  ONE DYNASTY');
      this.arenaTag.setPosition(heroW / 2 + 2, h - 56).setVisible(true);

      this.railTitle.setPosition(railCenter, 43).setFontSize(12).setVisible(true);
      const btnW = railW - 56;
      this.playBtn.setPosition(railCenter, 105).setFontSize(13).setFixedSize(btnW, 42).setAlign('center');
      this.coachBtn.setPosition(railCenter, 157).setFontSize(13).setFixedSize(btnW, 42).setAlign('center');
      const cardX = railX + 24;
      const cardW = railW - 48;
      const cardY = Math.max(218, Math.round(h * 0.34));
      this.layoutSaveCard(this.playerCard, cardX, cardY, cardW, 96);
      this.layoutSaveCard(this.coachCard, cardX, cardY + 108, cardW, 96);
      this.continueBtn.setPosition(railCenter, cardY + 248).setFontSize(13).setFixedSize(btnW, 38).setAlign('center');
      this.settingsBtn.setPosition(railCenter, cardY + 300).setFontSize(12).setFixedSize(170, 38).setAlign('center');
      this.footerBg.setPosition(railX, h - 31).setSize(railW, 31).setVisible(true);
      this.hint.setText(IS_TOUCH ? 'TAP A MODE OR SAVE SLOT' : '1 PLAYER · 2 COACH · P/C RESUME · ENTER CONTINUES');
      this.hint.setPosition(railCenter, h - 15).setFontSize(11);
      this.soundBtn.setPosition(railX + railW - 27, 20);
      return;
    }

    this.railBg.setVisible(false);
    this.railFx.clear().setVisible(false);
    this.courtGfx.clear().setVisible(false);
    this.railTitle.setVisible(false);
    this.arenaTag.setVisible(false);
    this.kicker.setPosition(w / 2, top * 0.11);
    this.title.setPosition(w / 2, top * 0.44).setFontSize(Math.max(19, Math.min(30, w * 0.071)));
    this.sub.setPosition(w / 2, top * 0.91).setFontSize(Math.max(9, Math.min(11, w * 0.028)));

    const scaleP = Math.max(0.9, Math.min(1.3, h / 600));
    this.playerImg.setPosition(w / 2 - 34, top + 38).setDisplaySize(136 * scaleP, 156 * scaleP);
    this.ballBaseX = w / 2 + 38;
    this.ballBaseY = top + 48;
    this.ballImg.setPosition(this.ballBaseX, this.ballBaseY).setScale(Math.max(0.8, Math.min(1.25, h / 620)));

    const railW = Math.min(w - 32, 520);
    const railX = (w - railW) / 2;
    const gap = 10;
    const actionW = (railW - gap) / 2;
    const actionY = Math.max(top + 108, h * 0.43);
    const actionSize = Math.max(9, Math.min(13, actionW * 0.075));
    this.playBtn.setPosition(railX + actionW / 2, actionY).setFontSize(actionSize).setFixedSize(actionW, 42).setAlign('center');
    this.coachBtn.setPosition(railX + actionW + gap + actionW / 2, actionY).setFontSize(actionSize).setFixedSize(actionW, 42).setAlign('center');

    const cardY = actionY + 61;
    const cardH = 104;
    this.layoutSaveCard(this.playerCard, railX, cardY, actionW, cardH);
    this.layoutSaveCard(this.coachCard, railX + actionW + gap, cardY, actionW, cardH);
    const settingsY = cardY + cardH + 34;
    this.settingsBtn.setPosition(w / 2, settingsY).setFontSize(Math.max(11, Math.min(14, w * 0.04))).setFixedSize(Math.min(190, w - 48), 38).setAlign('center');
    this.continueBtn.setPosition(w / 2, settingsY + 49).setFontSize(13).setFixedSize(Math.min(250, w - 48), 38).setAlign('center');
    this.footerBg.setPosition(0, h - 31).setSize(w, 31).setVisible(true);
    this.hint.setText(IS_TOUCH ? 'TAP A MODE OR SAVE SLOT' : '1 PLAYER · 2 COACH · P/C RESUME · ENTER CONTINUES');
    this.hint.setPosition(w / 2, h - 15).setFontSize(11);
    this.soundBtn.setPosition(w - 28, 20);
  }

  layoutSaveCard(card, x, y, w, h) {
    card.bg.setPosition(x, y).setSize(w, h);
    card.shadow.setPosition(x + 3, y + 4).setSize(w, h);
    card.trim.clear();
    card.trim.fillStyle(card.hasSave ? card.accentColor : C.line, card.hasSave ? 0.86 : 0.3);
    card.trim.fillRect(x + 2, y + 2, Math.min(34, w - 4), 3);
    card.trim.fillStyle(0xffffff, 0.08);
    card.trim.fillRect(x + 4, y + 7, w - 8, 1);
    card.art.setPosition(x + 25, y + h * 0.57).setDisplaySize(36, 44);
    card.label.setPosition(x + 9, y + 10);
    card.main.setPosition(x + 49, y + 31).setFontSize(Math.max(11, Math.min(12, w * 0.058)));
    card.detail.setPosition(x + 49, y + 47).setFontSize(Math.max(10, Math.min(11, w * 0.045)));
    card.action.setPosition(x + 49, y + h - 17).setFontSize(Math.max(10, Math.min(11, w * 0.045)));
  }

  update(time) {
    this.ballImg.y = this.ballBaseY + Math.sin(time / 420) * 6;
    this.ballImg.angle = Math.sin(time / 900) * 8;
  }
}
