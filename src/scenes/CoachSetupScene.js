// Coach dynasty setup: pick a division, then one of its twelve programs.

import { buildTextures, addBadge } from '../art.js';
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
  starString,
  fmtMoney,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';
import { createCoachCareer } from '../engine/career.js';
import { DIVISION_INFO } from '../engine/model.js';
import { teamsByDivision } from '../data/teams.js';
import { randomSeed } from '../engine/rng.js';

export class CoachSetupScene extends Phaser.Scene {
  constructor() {
    super('CoachSetup');
  }

  init(data) {
    const d = data || {};
    this.division = d.division || null;
    this.selected = d.selected || null;
    this.seed = d.seed || randomSeed();
  }

  create() {
    buildTextures(this);
    unlockAudio();
    const { w, h } = setupViewport(this);
    this.gfx = this.add.graphics().setDepth(0);
    const selectedTeam = this.division ? teamsByDivision(this.division).find((team) => team.id === this.selected) : null;
    drawArena(this.gfx, w, h, { floorTop: 0.14, teamColors: selectedTeam && selectedTeam.colors, teamShort: selectedTeam && selectedTeam.short });

    if (!this.division) this.buildDivisionPick(w, h);
    else this.buildProgramPick(w, h);

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      if (!this.division) {
        if (k === '1') this.patch({ division: 1 });
        else if (k === '2') this.patch({ division: 2 });
        else if (k === '3') this.patch({ division: 3 });
        else if (k === 'escape') this.scene.start('Menu');
      } else {
        if (k === 'enter') this.startDynasty();
        else if (k === 'escape') this.patch({ division: null, selected: null });
      }
    });

    bindResizeRestart(this, () => ({ division: this.division, selected: this.selected, seed: this.seed }));
  }

  buildDivisionPick(w, h) {
    const { cx, x: ix, innerW } = contentFrame(w);
    addTopBar(this, w, 'COACH DYNASTY', { onBack: () => this.scene.start('Menu') });
    const panelW = contentFrame(w).cw;

    makeText(this, w / 2, 68, 'CHOOSE A DIVISION', 17, COLORS.cream, { origin: 0.5, depth: 4 });
    makeText(this, w / 2, 90, 'You become the head coach of a fictional college program.', 10, COLORS.muted, {
      origin: 0.5,
      depth: 4
    });

    let y = 110;
    [1, 2, 3].forEach((div, idx) => {
      const info = DIVISION_INFO[div];
      const cardH = 118;
      const card = addPanel(this, cx, y, panelW, cardH, { depth: 2, fill: C.panel2, strokeColor: C.line });
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => this.patch({ division: div }));
      makeText(this, ix, y + 12, info.name, 18, COLORS.gold, { depth: 4 });
      makeText(this, ix, y + 38, info.desc, 10, COLORS.cream, { depth: 4, wrap: innerW, regular: true, lineSpacing: 2 });
      makeText(this, ix, y + 84, `STARTING NIL BUDGET ${fmtMoney(info.budget)} · 12 PROGRAMS`, 9, COLORS.gold, { depth: 4 });
      makeText(this, ix, y + 100, `WIN BONUS ${fmtMoney(info.winBonus)} · TALENT LEVEL ${div === 1 ? 'ELITE' : div === 2 ? 'STRONG' : 'DEVELOPMENTAL'}`, 8, COLORS.muted, {
        depth: 4
      });
      makeText(this, cx + panelW - 12, y + 14, `[${idx + 1}]`, 10, COLORS.sky, { origin: 1, depth: 4 });
      y += cardH + 12;
    });

    makeText(this, w / 2, h - 18, 'TAP A DIVISION TO CONTINUE', 9, COLORS.muted, { origin: 0.5, depth: 4 });
  }

  buildProgramPick(w, h) {
    const { cx, x: ix, innerW } = contentFrame(w);
    const info = DIVISION_INFO[this.division];
    addTopBar(this, w, 'CHOOSE YOUR PROGRAM', {
      onBack: () => this.patch({ division: null, selected: null }),
      right: info.short
    });
    const panelW = contentFrame(w).cw;

    makeText(this, w / 2, 66, `${info.name} · SELECT A PROGRAM`, 13, COLORS.gold, { origin: 0.5, depth: 4 });
    const teams = teamsByDivision(this.division);
    const sel = this.selected ? teams.find((t) => t.id === this.selected) : null;
    makeText(
      this,
      w / 2,
      86,
      sel ? `${sel.name} · ${sel.arena} · PRESTIGE ${starString(sel.prestige)}` : 'Tap a program to select it, then BEGIN DYNASTY.',
      9,
      sel ? COLORS.cream : COLORS.muted,
      { origin: 0.5, depth: 4 }
    );

    const cols = 2;
    const gap = 8;
    const cardW = (innerW - gap) / 2;
    const cardH = 54;
    const startY = 104;
    teams.forEach((team, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = ix + col * (cardW + gap);
      const y = startY + row * (cardH + 6);
      const isSel = this.selected === team.id;
      const card = addPanel(this, x, y, cardW, cardH, {
        depth: 2,
        fill: isSel ? C.panel3 : C.panel2,
        strokeColor: isSel ? C.gold : C.line,
        strokeWidth: isSel ? 3 : 1.5
      });
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => this.patch({ selected: team.id }));
      addBadge(this, x + 22, y + cardH / 2, team, 32, 4);
      makeText(this, x + 42, y + 10, team.name, 8, COLORS.cream, { depth: 4 });
      makeText(this, x + 42, y + 28, `${starString(team.prestige)} P${team.prestige}`, 9, COLORS.gold, { depth: 4 });
    });

    makeButton(
      this,
      w / 2,
      h - 38,
      sel ? `BEGIN DYNASTY AT ${sel.short} ›` : 'SELECT A PROGRAM',
      () => this.startDynasty(),
      sel ? 'green' : 'dark',
      { size: 16, padX: 20, padY: 11, depth: 6, disabled: !sel }
    );
  }

  patch(p) {
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart({
      division: this.division,
      selected: this.selected,
      seed: this.seed,
      ...p
    });
  }

  startDynasty() {
    if (!this.selected) {
      sfx('miss');
      return;
    }
    const save = loadSave();
    createCoachCareer(save, { teamId: this.selected, seed: this.seed });
    save.lastMode = 'coach';
    saveState(save);
    unlockAudio();
    haptic('swish');
    sfx('whistle');
    this.scene.start('Coach', { tab: 'roster', fresh: true });
  }
}
