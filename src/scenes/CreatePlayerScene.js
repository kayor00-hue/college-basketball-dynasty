// Create your player: name, position and appearance, then choose a college offer.

import { buildTextures, ensurePortrait, addBadge } from '../art.js';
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
  drawBar,
  starString,
  num,
  contentFrame,
  setupViewport
} from '../ui.js';
import { loadSave, saveState } from '../state.js';
import { createPlayerCareer, playerSchoolOffers } from '../engine/career.js';
import { POSITIONS, ATTRS, ATTR_LABELS, SKINS, HAIR_STYLES, POS_START, DIVISION_INFO, overall } from '../engine/model.js';
import { TEAM_BY_ID } from '../data/teams.js';
import { randomSeed } from '../engine/rng.js';

const FIRST = ['Marcus', 'Jalen', 'Trey', 'Devin', 'Cameron', 'Andre', 'Malik', 'Isaiah', 'Jordan', 'Tyrese', 'Darius', 'Cole'];
const LAST = ['Cole', 'Bennett', 'Hayes', 'Brooks', 'Carter', 'Rivera', 'Sullivan', 'Dawson', 'Barrett', 'Foster', 'Maddox', 'Pierce'];

function randomPlayerName() {
  return `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${LAST[Math.floor(Math.random() * LAST.length)]}`;
}

export class CreatePlayerScene extends Phaser.Scene {
  constructor() {
    super('CreatePlayer');
  }

  init(data) {
    const d = data || {};
    this.step = d.step || 1;
    this.seed = d.seed || randomSeed();
    this.offersSeed = d.offersSeed || randomSeed();
    this.name = d.name || randomPlayerName();
    this.pos = d.pos || 'SG';
    this.skin = d.skin !== undefined ? d.skin : 1;
    this.hair = d.hair !== undefined ? d.hair : 0;
    this.selectedSchool = d.selectedSchool || null;
    this.inputEl = null;
  }

  create() {
    buildTextures(this);
    const { w, h, zoom } = setupViewport(this);
    this.w = w;
    this.h = h;
    this.zoom = zoom;

    this.gfx = this.add.graphics().setDepth(0);
    const selectedTeam = this.selectedSchool ? TEAM_BY_ID[this.selectedSchool] : null;
    drawArena(this.gfx, w, h, { floorTop: 0.16, teamColors: selectedTeam && selectedTeam.colors, teamShort: selectedTeam && selectedTeam.short });

    if (this.step === 1) this.buildStepOne(w, h);
    else this.buildStepTwo(w, h);

    this.setupKeys();

    let timer = null;
    const onResize = () => {
      if (this.inputEl && document.activeElement === this.inputEl) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (this.scene.isActive()) this.scene.restart(this.restartData());
      }, 220);
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      clearTimeout(timer);
      this.scale.off('resize', onResize);
      if (this.inputEl && this.inputEl.parentNode) this.inputEl.parentNode.removeChild(this.inputEl);
      this.inputEl = null;
    });
  }

  buildStepOne(w, h) {
    const { cx, x: ix, innerW } = contentFrame(w);
    const top = 62;
    const panelW = contentFrame(w).cw;
    const panelH = Math.min(h - top - 12, 566);
    addPanel(this, cx, top, panelW, panelH, { depth: 1 });
    addTopBar(this, w, 'CREATE PLAYER', { onBack: () => this.goMenu() });
    makeText(this, w / 2, top + 18, 'STEP 1 OF 2 · PLAYER DETAILS', 11, COLORS.gold, { origin: 0.5, depth: 3 });

    let y = top + 34;
    const pKey = ensurePortrait(this, { skin: this.skin, hair: this.hair, num: 23 }, ['#e8792b', '#f3e3c8'], 'preview');
    this.add.image(w / 2, y + 52, pKey).setDepth(3).setScale(1.08);
    y += 108;

    makeText(this, ix, y, 'NAME', 10, COLORS.muted, { depth: 3 });
    const nameY = y + 26;
    y += 44;

    const el = document.createElement('input');
    el.type = 'text';
    el.maxLength = 16;
    el.value = this.name;
    el.className = 'cbd-input';
    el.setAttribute('autocomplete', 'off');
    el.setAttribute('autocapitalize', 'words');
    el.setAttribute('spellcheck', 'false');
    el.addEventListener('input', () => {
      this.name = el.value;
    });
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        this.next();
      }
    });
    const stage = document.getElementById('stage');
    if (stage) stage.appendChild(el);
    el.style.left = `${(w / 2) * this.zoom}px`;
    el.style.top = `${nameY * this.zoom}px`;
    el.style.transform = `translate(-50%, -50%) scale(${this.zoom})`;
    this.inputEl = el;

    makeButton(this, w / 2, y + 18, 'RANDOM NAME', () => this.rerollName(), 'ghost', {
      size: 11,
      padX: 10,
      padY: 6,
      depth: 4
    });
    y += 34;

    makeText(this, ix, y, 'POSITION', 10, COLORS.muted, { depth: 3 });
    y += 14;
    const gap = 6;
    const chipW = (innerW - gap * 4) / 5;
    POSITIONS.forEach((p, i) => {
      makeChip(this, ix + i * (chipW + gap), y, chipW, 32, p, this.pos === p, () => this.patch({ pos: p }), {
        size: 14,
        depth: 4
      });
    });
    y += 42;

    makeText(this, ix, y, 'SKIN TONE', 10, COLORS.muted, { depth: 3 });
    y += 12;
    const swGap = 10;
    const swW = (innerW - swGap * (SKINS.length - 1)) / SKINS.length;
    SKINS.forEach((col, i) => {
      const sx = ix + swW / 2 + i * (swW + swGap);
      const circle = this.add
        .circle(sx, y + 18, 13, num(col))
        .setDepth(4)
        .setStrokeStyle(3, this.skin === i ? C.gold : C.line, 1);
      circle.setInteractive({ useHandCursor: true });
      circle.on('pointerdown', () => this.patch({ skin: i }));
    });
    y += 42;

    makeText(this, ix, y, 'HAIR', 10, COLORS.muted, { depth: 3 });
    y += 12;
    HAIR_STYLES.forEach((label, i) => {
      makeChip(this, ix + i * (chipW + gap), y, chipW, 30, label, this.hair === i, () => this.patch({ hair: i }), {
        size: 9,
        depth: 4
      });
    });
    y += 40;

    makeText(this, ix, y, 'STARTING ATTRIBUTES', 10, COLORS.muted, { depth: 3 });
    y += 14;
    const attrs = POS_START[this.pos];
    ATTRS.forEach((a, i) => {
      const ry = y + i * 16;
      makeText(this, ix, ry, ATTR_LABELS[a], 9, COLORS.cream, { depth: 3 });
      makeText(this, ix + 82, ry, String(attrs[a]), 10, COLORS.gold, { depth: 3 });
      drawBar(this, ix + 108, ry + 2, innerW - 108, 8, attrs[a] / 100, C.orange, { depth: 3 });
    });
    y += 6 * 16 + 4;

    makeText(
      this,
      w / 2,
      y,
      `OVERALL ${overall({ pos: this.pos, attrs })} · 1★ WALK-ON PROSPECT`,
      11,
      COLORS.gold,
      { origin: 0.5, depth: 3 }
    );

    const btnY = Math.min(y + 28, top + panelH - 32);
    makeButton(this, w / 2, btnY, 'NEXT: CHOOSE SCHOOL ›', () => this.next(), 'orange', {
      size: 16,
      padX: 18,
      padY: 10,
      depth: 6
    });
  }

  buildStepTwo(w, h) {
    const { cx, x: ix, innerW } = contentFrame(w);
    const top = 62;
    const panelW = contentFrame(w).cw;
    addPanel(this, cx, top, panelW, h - top - 12, { depth: 1 });
    addTopBar(this, w, 'CHOOSE YOUR SCHOOL', { onBack: () => this.patch({ step: 1 }) });

    makeText(this, w / 2, top + 22, 'THREE PROGRAMS OFFERED YOU A ROSTER SPOT', 11, COLORS.gold, {
      origin: 0.5,
      depth: 3
    });
    makeText(this, w / 2, top + 40, 'Pick where your college career begins.', 10, COLORS.muted, {
      origin: 0.5,
      depth: 3
    });

    const offers = playerSchoolOffers(this.offersSeed);
    const cardH = 104;
    const gap = 12;
    let cy = top + 64;
    offers.forEach((teamId, i) => {
      const team = TEAM_BY_ID[teamId];
      const selected = this.selectedSchool === teamId;
      const card = addPanel(this, ix, cy, innerW, cardH, {
        depth: 2,
        fill: selected ? C.panel3 : C.panel2,
        strokeColor: selected ? C.gold : C.line,
        strokeWidth: selected ? 3 : 1.5
      });
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => this.patch({ selectedSchool: teamId, step: 2 }));
      addBadge(this, ix + 42, cy + cardH / 2, team, 54, 4);
      makeText(this, ix + 82, cy + 12, team.name, 14, COLORS.cream, { depth: 4 });
      makeText(this, ix + 82, cy + 34, `${DIVISION_INFO[team.division].name} · ${starString(team.prestige)}`, 11, COLORS.gold, {
        depth: 4
      });
      makeText(this, ix + 82, cy + 54, `${team.arena} · ${team.city}`, 9, COLORS.muted, { depth: 4 });
      makeText(this, ix + 82, cy + 76, selected ? '✓ SELECTED' : `TAP TO SELECT  [${i + 1}]`, 10, selected ? COLORS.gold : COLORS.sky, {
        depth: 4
      });
      cy += cardH + gap;
    });

    const selTeam = this.selectedSchool ? TEAM_BY_ID[this.selectedSchool] : null;
    makeButton(
      this,
      w / 2,
      h - 38,
      selTeam ? `COMMIT TO ${selTeam.short}` : 'SELECT A PROGRAM',
      () => this.commit(),
      selTeam ? 'green' : 'dark',
      { size: 16, padX: 22, padY: 11, depth: 6, disabled: !selTeam }
    );
  }

  setupKeys() {
    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const inInput = this.inputEl && document.activeElement === this.inputEl;
      if (inInput) return;
      const k = String(event.key || '').toLowerCase();
      if (k === 'enter') {
        if (this.step === 1) this.next();
        else this.commit();
      } else if (k === 'escape') {
        if (this.step === 2) this.patch({ step: 1 });
        else this.goMenu();
      } else if (this.step === 2 && ['1', '2', '3'].includes(k)) {
        const offers = playerSchoolOffers(this.offersSeed);
        this.patch({ selectedSchool: offers[Number(k) - 1], step: 2 });
      }
    });
  }

  restartData(patch = {}) {
    if (this.inputEl) {
      const typed = this.inputEl.value.trim().slice(0, 16);
      if (typed) this.name = typed;
    }
    return {
      step: this.step,
      name: this.name,
      pos: this.pos,
      skin: this.skin,
      hair: this.hair,
      seed: this.seed,
      offersSeed: this.offersSeed,
      selectedSchool: this.selectedSchool,
      ...patch
    };
  }

  patch(p) {
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart(this.restartData(p));
  }

  rerollName() {
    this.name = randomPlayerName();
    if (this.inputEl) this.inputEl.value = this.name;
    unlockAudio();
    sfx('click');
  }

  next() {
    if (this.inputEl) {
      const v = this.inputEl.value.trim().slice(0, 16);
      this.name = v || this.name || randomPlayerName();
    }
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.restart(this.restartData({ step: 2 }));
  }

  commit() {
    if (!this.selectedSchool) {
      sfx('miss');
      return;
    }
    const name = (this.name || '').trim().slice(0, 16) || randomPlayerName();
    const save = loadSave();
    createPlayerCareer(save, {
      name,
      pos: this.pos,
      look: { skin: this.skin, hair: this.hair, num: (this.seed % 55) + 1 },
      teamId: this.selectedSchool,
      seed: this.seed
    });
    save.lastMode = 'player';
    saveState(save);
    unlockAudio();
    haptic('swish');
    sfx('whistle');
    this.scene.start('Player', { tab: 'profile', fresh: true });
  }

  goMenu() {
    unlockAudio();
    sfx('click');
    this.scene.start('Menu');
  }
}
