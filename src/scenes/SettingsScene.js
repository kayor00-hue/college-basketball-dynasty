// Settings: sound, saved careers and erasing data.

import { buildTextures } from '../art.js';
import { haptic } from '../haptics.js';
import { unlockAudio, setMuted, isMuted, sfx } from '../audio.js';
import { drawArena } from '../court.js';
import {
  COLORS,
  C,
  makeText,
  makeButton,
  addPanel,
  addTopBar,
  contentFrame,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  init(data) {
    this.sceneData = data || {};
    this.confirm = this.sceneData.confirm || null;
    this.animateQuickTimeReveal = !!this.sceneData.animateQuickTimeReveal;
  }

  create() {
    buildTextures(this);
    const save = loadSave();
    this.save = save;
    const { w, h } = setupViewport(this);
    const { cx, x: ix, right, innerW } = contentFrame(w);

    this.gfx = this.add.graphics().setDepth(0);
    const currentCareer = (save.lastMode && save[save.lastMode]) || save.player || save.coach;
    const currentTeam = currentCareer && currentCareer.league && currentCareer.league.teams.find((team) => team.id === currentCareer.teamId);
    drawArena(this.gfx, w, h, { floorTop: 0.16, teamColors: currentTeam && currentTeam.colors, teamShort: currentTeam && currentTeam.short });
    addTopBar(this, w, 'SETTINGS', { onBack: () => this.scene.start('Menu') });

    const panelW = contentFrame(w).cw;
    let y = 68;

    // Sound
    addPanel(this, cx, y, panelW, 62, { depth: 1 });
    makeText(this, ix, y + 16, 'SOUND EFFECTS', 13, COLORS.cream, { depth: 3 });
    makeText(this, ix, y + 36, 'Synthesised buzzer, whistle and crowd sounds.', 9, COLORS.muted, { depth: 3 });
    makeButton(this, right - 36, y + 31, isMuted() ? 'OFF' : 'ON', () => this.toggleSound(), isMuted() ? 'dark' : 'green', {
      size: 13,
      padX: 16,
      padY: 8,
      depth: 4
    });
    y += 74;

    // Match highlight animations
    addPanel(this, cx, y, panelW, 62, { depth: 1 });
    makeText(this, ix, y + 15, 'MATCH HIGHLIGHTS', 12, COLORS.cream, { depth: 3 });
    makeText(this, ix, y + 36, 'Play the court reel before final scores.', 8, COLORS.muted, { depth: 3 });
    const highlightsOn = save.settings.matchHighlights !== false;
    const highlightsButton = makeButton(this, right - 36, y + 31, highlightsOn ? 'ON' : 'OFF', () => this.toggleMatchHighlights(), highlightsOn ? 'green' : 'dark', {
      size: 13,
      padX: 16,
      padY: 8,
      depth: 4
    });
    if (this.animateQuickTimeReveal) {
      highlightsButton.setScale(0.84).setAlpha(0.65);
      this.tweens.add({ targets: highlightsButton, scale: 1, alpha: 1, duration: 240, ease: 'Back.easeOut' });
    }
    y += 74;

    if (highlightsOn) {
      const quickPanel = addPanel(this, cx, y, panelW, 52, { depth: 1, accentColor: C.sky });
      const quickTitle = makeText(this, ix, y + 12, 'QUICK TIME EVENTS', 10, COLORS.cream, { depth: 3 });
      const quickDescription = makeText(this, ix, y + 31, 'Timed prompts during the court reel.', 7, COLORS.muted, { depth: 3 });
      const quickTimeOn = !!save.settings.quickTimeEvents;
      const quickButton = makeButton(this, right - 30, y + 26, quickTimeOn ? 'ON' : 'OFF', () => this.toggleQuickTimeEvents(), quickTimeOn ? 'green' : 'dark', {
        size: 10,
        padX: 11,
        padY: 5,
        depth: 4
      });
      if (this.animateQuickTimeReveal) {
        const revealItems = [quickPanel, quickTitle, quickDescription, quickButton];
        revealItems.forEach((item) => item.setAlpha(0).setScale(0.9));
        this.tweens.add({ targets: revealItems, alpha: 1, scale: 1, duration: 260, delay: 250, ease: 'Back.easeOut' });
      }
      y += 64;
    }

    // Saved careers
    const player = save.player;
    const coach = save.coach;
    const rows = 1 + (player ? 1 : 0) + (coach ? 1 : 0);
    const saveH = 34 + rows * 46;
    addPanel(this, cx, y, panelW, saveH, { depth: 1 });
    makeText(this, ix, y + 10, 'SAVED CAREERS', 12, COLORS.gold, { depth: 3 });
    let sy = y + 32;
    makeText(this, ix, sy + 8, 'SAVE SLOTS', 10, COLORS.muted, { depth: 3 });
    sy += 24;

    if (player) {
      const team = player.league.teams.find((t) => t.id === player.teamId);
      makeText(this, ix, sy + 2, `${player.player.name} · ${team ? team.short : ''} · ${player.year} · YR ${player.seasonNumber}`, 11, COLORS.cream, {
        depth: 3
      });
      makeButton(this, right - 32, sy + 12, 'ERASE', () => this.scene.restart({ confirm: 'player' }), 'red', {
        size: 10,
        padX: 9,
        padY: 5,
        depth: 4
      });
      sy += 46;
    }
    if (coach) {
      const team = coach.league.teams.find((t) => t.id === coach.teamId);
      makeText(this, ix, sy + 2, `COACH ${team ? team.short : ''} · YR ${coach.seasonNumber} · ${coach.record.w}-${coach.record.l}`, 11, COLORS.cream, {
        depth: 3
      });
      makeButton(this, right - 32, sy + 12, 'ERASE', () => this.scene.restart({ confirm: 'coach' }), 'red', {
        size: 10,
        padX: 9,
        padY: 5,
        depth: 4
      });
      sy += 46;
    }
    if (!player && !coach) {
      makeText(this, ix, sy + 6, 'No saved careers yet.', 11, COLORS.muted, { depth: 3 });
    }
    y += saveH + 12;

    if (player || coach) {
      makeButton(this, w / 2, y + 18, 'ERASE ALL CAREERS', () => this.scene.restart({ confirm: 'all' }), 'red', {
        size: 13,
        padX: 16,
        padY: 9,
        depth: 4
      });
      y += 48;
    }

    // About
    addPanel(this, cx, y, panelW, 96, { depth: 1 });
    makeText(this, ix, y + 10, 'ABOUT', 12, COLORS.gold, { depth: 3 });
    makeText(
      this,
      ix,
      y + 30,
      'COLLEGE BASKETBALL DYNASTY v0.2 — a retro college hoops management game. Every team, player and NIL deal is fictional. Progress saves automatically on this device.',
      9,
      COLORS.muted,
      { depth: 3, wrap: innerW, regular: true, lineSpacing: 2 }
    );

    const hint = highlightsOn
      ? 'M = SOUND · A = HIGHLIGHTS · Q = QUICK TIME · ESC = BACK'
      : 'M = SOUND · A = HIGHLIGHTS · ESC = BACK';
    makeText(this, w / 2, h - 16, hint, 8, COLORS.muted, { origin: 0.5, depth: 3 });

    if (this.confirm) this.buildConfirm(w, h);

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      if (this.confirm) {
        if (k === 'escape') this.scene.restart({});
        else if (k === 'enter') this.doErase();
        return;
      }
      if (k === 'escape') this.scene.start('Menu');
      else if (k === 'm') this.toggleSound();
      else if (k === 'a') this.toggleMatchHighlights();
      else if (k === 'q' && highlightsOn) this.toggleQuickTimeEvents();
    });

    bindResizeRestart(this, () => ({ confirm: this.confirm }));
  }

  buildConfirm(w, h) {
    const depth = 60;
    this.add.rectangle(0, 0, w, h, 0x050a16, 0.84).setOrigin(0, 0).setDepth(depth).setInteractive();
    const pw = Math.min(w - 36, 420);
    const ph = 210;
    const px = (w - pw) / 2;
    const py = (h - ph) / 2;
    addPanel(this, px, py, pw, ph, { depth: depth + 1, strokeColor: C.gold, alpha: 0.98 });
    makeText(this, w / 2, py + 26, 'ERASE SAVE DATA?', 17, COLORS.gold, { origin: 0.5, depth: depth + 2 });
    const what =
      this.confirm === 'all'
        ? 'This permanently deletes BOTH your player career and your coach dynasty from this device.'
        : this.confirm === 'player'
          ? 'This permanently deletes your player career from this device.'
          : 'This permanently deletes your coach dynasty from this device.';
    makeText(this, w / 2, py + 58, what, 11, COLORS.cream, {
      origin: 0.5,
      align: 'center',
      wrap: pw - 40,
      depth: depth + 2,
      regular: true
    }).setOrigin(0.5, 0);
    makeButton(this, w / 2 - 70, py + ph - 38, 'ERASE', () => this.doErase(), 'red', {
      size: 13,
      padX: 16,
      padY: 9,
      depth: depth + 3
    });
    makeButton(this, w / 2 + 70, py + ph - 38, 'CANCEL', () => this.scene.restart({}), 'ghost', {
      size: 13,
      padX: 14,
      padY: 9,
      depth: depth + 3
    });
  }

  toggleSound() {
    unlockAudio();
    const next = !isMuted();
    setMuted(next);
    const save = loadSave();
    save.settings.muted = next;
    saveState(save);
    if (!next) sfx('click');
    haptic('tick');
    this.scene.restart({});
  }

  toggleMatchHighlights() {
    const save = loadSave();
    save.settings.matchHighlights = !save.settings.matchHighlights;
    saveState(save);
    unlockAudio();
    if (save.settings.matchHighlights) sfx('click');
    haptic('tick');
    this.scene.restart({ animateQuickTimeReveal: save.settings.matchHighlights });
  }

  toggleQuickTimeEvents() {
    const save = loadSave();
    if (!save.settings.matchHighlights) return;
    save.settings.quickTimeEvents = !save.settings.quickTimeEvents;
    saveState(save);
    unlockAudio();
    if (save.settings.quickTimeEvents) sfx('click');
    haptic('tick');
    this.scene.restart({});
  }

  doErase() {
    const save = loadSave();
    if (this.confirm === 'all') {
      save.player = null;
      save.coach = null;
      save.lastMode = null;
    } else if (this.confirm === 'player') {
      save.player = null;
    } else if (this.confirm === 'coach') {
      save.coach = null;
    }
    saveState(save);
    haptic('impact');
    sfx('buzzer');
    this.scene.restart({});
  }
}
