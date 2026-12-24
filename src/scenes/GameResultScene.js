// The final score screen after a simulated game: animated scoreboard, box
// score (or the player's stat line), confetti on a win and a continue button.

import { buildTextures, addBadge } from '../art.js';
import { haptic } from '../haptics.js';
import { unlockAudio, sfx } from '../audio.js';
import { drawArena, TOURNAMENT_COLORS, TOURNAMENT_PALETTE } from '../court.js';
import {
  COLORS,
  C,
  makeText,
  makeButton,
  addPanel,
  drawBar,
  contentFrame,
  fmt1,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave, saveState, touchCareer } from '../state.js';

export class GameResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  init(data) {
    this.res = data || {};
    this.sceneData = data || {};
  }

  create() {
    buildTextures(this);
    unlockAudio();
    const res = this.res;
    const { w, h } = setupViewport(this);
    const { cx, x: ix, right, innerW } = contentFrame(w);
    const tournamentRound = !!res.tournamentRound;
    const panelAccent = tournamentRound ? TOURNAMENT_PALETTE.gold : C.gold;
    const titleColor = tournamentRound ? TOURNAMENT_COLORS[1] : COLORS.gold;
    const tournamentPanel = tournamentRound
      ? { fill: 0x15112b, strokeColor: TOURNAMENT_PALETTE.wallLight }
      : {};

    this.gfx = this.add.graphics().setDepth(0);
    drawArena(this.gfx, w, h, {
      floorTop: 0.16,
      teamColors: tournamentRound ? TOURNAMENT_COLORS : res.teamColors,
      fanColors: res.arenaColors || res.teamColors,
      palette: tournamentRound ? TOURNAMENT_PALETTE : undefined
    });

    const win = !!res.win;
    haptic('buzzer');
    sfx('buzzer');

    // Title
    if (tournamentRound) {
      addPanel(this, cx, 4, contentFrame(w).cw, 48, {
        depth: 2,
        fill: 0x15112b,
        accentColor: TOURNAMENT_PALETTE.gold,
        strokeColor: TOURNAMENT_PALETTE.wallLight
      });
    }
    makeText(this, w / 2, 16, res.weekLabel || 'FINAL', 11, titleColor, { origin: 0.5, depth: 4 });
    makeText(this, w / 2, 43, res.mode === 'player' ? 'FINAL SCORE' : 'FINAL', 19, COLORS.cream, {
      origin: 0.5,
      depth: 4
    });

    // Scoreboard panel
    const panelW = contentFrame(w).cw;
    const sbY = 60;
    const sbH = tournamentRound ? 158 : 116;
    addPanel(this, cx, sbY, panelW, sbH, { depth: 2, accentColor: panelAccent, ...tournamentPanel });
    const leftTeam = { colors: res.teamColors || ['#e8792b', '#f3e3c8'], short: res.teamShort || 'YOU' };
    const rightTeam = { colors: res.oppColors || ['#1d4e89', '#f5f5f5'], short: res.oppShort || 'OPP' };

    makeText(this, ix, sbY + 14, leftTeam.short, 22, COLORS.cream, { depth: 4 });
    makeText(this, ix, sbY + 42, res.teamName || '', 8, COLORS.muted, { depth: 4, wrap: 108, regular: true });
    makeText(this, right, sbY + 14, rightTeam.short, 22, COLORS.cream, { originX: 1, originY: 0, depth: 4 });
    makeText(this, right, sbY + 42, res.oppName || '', 8, COLORS.muted, { originX: 1, originY: 0, depth: 4, wrap: 108, regular: true });

    const scoreA = makeText(this, w / 2 - 34, sbY + 54, '0', 38, COLORS.cream, { origin: 0.5, depth: 4 });
    makeText(this, w / 2, sbY + 54, '-', 28, COLORS.muted, { origin: 0.5, depth: 4 });
    const scoreB = makeText(this, w / 2 + 34, sbY + 54, '0', 38, COLORS.cream, { origin: 0.5, depth: 4 });

    const badgeY = sbY + 88;
    const homeBadgeId = `rh-${res.teamShort || 'home'}-${String(leftTeam.colors[0] || '').replace('#', '')}`;
    const awayBadgeId = `ra-${res.oppShort || 'away'}-${String(rightTeam.colors[0] || '').replace('#', '')}`;
    addBadge(this, w / 2 - 44, badgeY, { id: homeBadgeId, short: leftTeam.short, colors: leftTeam.colors }, 30, 4);
    addBadge(this, w / 2 + 44, badgeY, { id: awayBadgeId, short: rightTeam.short, colors: rightTeam.colors }, 30, 4);

    if (tournamentRound) {
      const pressure = Math.max(0, Math.min(100, Math.round(res.pressure || 0)));
      const penalty = Math.max(0, Math.round(res.pressurePenalty || 0));
      makeText(this, ix, sbY + 120, `PRESSURE ${pressure}`, 9, titleColor, { depth: 4 });
      makeText(
        this,
        right,
        sbY + 120,
        penalty ? `OFFENSE −${penalty} THIS GAME` : 'NO OFFENSE PENALTY',
        8,
        COLORS.cream,
        { originX: 1, originY: 0, depth: 4 }
      );
      drawBar(this, ix, sbY + 139, innerW, 8, pressure / 100, TOURNAMENT_PALETTE.orange, { depth: 4, bg: 0x281d3d });
    }

    const stamp = makeText(this, w / 2, sbY + sbH - 2, win ? 'WIN' : 'LOSS', 16, win ? '#51cf66' : '#ff6b6b', {
      origin: 0.5,
      depth: 6,
      stroke: '#0c1730',
      strokeThickness: 5
    });
    stamp.setY(sbY + 18);
    stamp.setScale(1.8);
    stamp.setAlpha(0);
    this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut', delay: 520 });

    // Count-up scores
    const state = { a: 0, b: 0 };
    this.tweens.add({
      targets: state,
      a: res.teamScore || 0,
      b: res.oppScore || 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        scoreA.setText(String(Math.round(state.a)));
        scoreB.setText(String(Math.round(state.b)));
      },
      onComplete: () => {
        scoreA.setText(String(res.teamScore || 0));
        scoreB.setText(String(res.oppScore || 0));
        if (win) {
          haptic('swish');
          sfx('win');
          sfx('cheer');
          this.confetti(w, h);
        } else {
          sfx('lose');
        }
      }
    });

    let y = sbY + sbH + 12;

    if (res.mode === 'player' && res.line && !res.tournamentRound) {
      const line = res.line;
      const cardH = 126;
      addPanel(this, cx, y, panelW, cardH, { depth: 2 });
      makeText(this, ix, y + 10, `${res.line && res.teamShort ? res.teamShort : ''} · YOUR STAT LINE`, 11, COLORS.gold, { depth: 4 });
      const cells = [
        ['PTS', line.pts],
        ['REB', line.reb],
        ['AST', line.ast],
        ['STL', line.stl],
        ['BLK', line.blk]
      ];
      const cellW = innerW / cells.length;
      cells.forEach(([label, val], i) => {
        const x = ix + cellW * i + cellW / 2;
        makeText(this, x, y + 32, String(val), 24, COLORS.cream, { origin: 0.5, depth: 4 });
        makeText(this, x, y + 58, label, 9, COLORS.muted, { origin: 0.5, depth: 4 });
      });
      makeText(
        this,
        ix,
        y + 82,
        `FG ${line.fgm}-${line.fga} · 3PT ${line.tpm} · ${line.min} MIN · GAME RATING ${fmt1(res.rating)}`,
        10,
        COLORS.gold,
        { depth: 4 }
      );
      makeText(this, ix, y + 102, `NIL EARNINGS +$${Math.round((res.earnings || 0) / 100) / 10}K`, 11, COLORS.cream, {
        depth: 4
      });
      y += cardH + 10;
    } else if (res.box && res.box.length) {
      // Box score table
      const rows = res.box.slice(0, tournamentRound ? 8 : 10);
      const userRow = res.box.find((player) => player.id === 'user');
      if (userRow && !rows.some((player) => player.id === 'user')) rows[rows.length - 1] = userRow;
      const rowH = Math.max(18, Math.min(tournamentRound ? 18 : 23, Math.floor((h - y - 150) / Math.max(1, rows.length))));
      const tableH = 24 + rows.length * rowH + 8;
      addPanel(this, cx, y, panelW, tableH, { depth: 2, accentColor: panelAccent, ...tournamentPanel });
      const cols = [
        ['MIN', 0.56],
        ['PTS', 0.65],
        ['REB', 0.74],
        ['AST', 0.83],
        ['STL', 0.92],
        ['BLK', 1.0]
      ];
      makeText(this, ix, y + 8, 'PLAYER', 9, titleColor, { depth: 4 });
      cols.forEach(([label, frac]) => {
        makeText(this, ix + innerW * frac, y + 8, label, 9, titleColor, { originX: 1, originY: 0, depth: 4 });
      });
      const topScorer = rows.reduce((a, b) => (b.pts > a.pts ? b : a), rows[0]);
      rows.forEach((p, i) => {
        const ry = y + 24 + i * rowH;
        const col = p.id === 'user' ? COLORS.sky : p === topScorer ? COLORS.gold : COLORS.cream;
        makeText(this, ix, ry, `${p.id === 'user' ? 'YOU · ' : ''}${p.name}`, 9, col, { depth: 4 });
        makeText(this, ix + innerW * 0.56, ry, String(p.min), 9, col, { originX: 1, originY: 0, depth: 4 });
        makeText(this, ix + innerW * 0.65, ry, String(p.pts), 9, col, { originX: 1, originY: 0, depth: 4 });
        makeText(this, ix + innerW * 0.74, ry, String(p.reb), 9, col, { originX: 1, originY: 0, depth: 4 });
        makeText(this, ix + innerW * 0.83, ry, String(p.ast), 9, col, { originX: 1, originY: 0, depth: 4 });
        makeText(this, ix + innerW * 0.92, ry, String(p.stl), 9, col, { originX: 1, originY: 0, depth: 4 });
        makeText(this, ix + innerW, ry, String(p.blk), 9, col, { originX: 1, originY: 0, depth: 4 });
      });
      y += tableH + 10;
    }

    if (res.championship) {
      const bonusK = Math.round((res.championshipBonus || 0) / 1000);
      addPanel(this, cx, y, panelW, 54, { depth: 2, fill: tournamentRound ? 0x15112b : C.panel2, accentColor: panelAccent, ...tournamentPanel });
      makeText(this, w / 2, y + 8, 'DIVISION CHAMPIONSHIP BANNER', 12, titleColor, { origin: 0.5, depth: 4 });
      makeText(this, w / 2, y + 31, `${res.teamName} · NIL TITLE BONUS +$${bonusK}K`, 9, COLORS.cream, { origin: 0.5, depth: 4 });
      y += 62;
    }

    // Note / awards
    if (res.note) {
      if (tournamentRound) {
        const notePanelH = Math.max(42, String(res.note).split('\n').length * 16 + 12);
        addPanel(this, cx, y - 5, panelW, notePanelH, { depth: 2, accentColor: panelAccent, ...tournamentPanel });
      }
      const noteText = makeText(this, w / 2, y, res.note, 11, titleColor, {
        origin: 0.5,
        align: 'center',
        wrap: innerW,
        depth: 4,
        lineSpacing: 3
      });
      noteText.setOrigin(0.5, 0);
    }

    makeButton(this, w / 2, h - 40, 'CONTINUE ›', () => this.continueOn(), tournamentRound ? 'gold' : 'green', {
      size: 17,
      padX: 26,
      padY: 11,
      depth: 8
    });

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const k = String(event.key || '').toLowerCase();
      if (k === 'enter' || k === ' ' || k === 'escape') this.continueOn();
    });

    bindResizeRestart(this, () => this.sceneData);
  }

  confetti(w, h) {
    const colors = [0xffd43b, 0xe8792b, 0xf3e3c8, 0x51cf66, 0x74c0fc];
    for (let i = 0; i < 36; i++) {
      const x = Math.random() * w;
      const size = 4 + Math.random() * 5;
      const rect = this.add
        .rectangle(x, -10, size, size * 1.6, colors[i % colors.length], 1)
        .setDepth(50)
        .setAngle(Math.random() * 360);
      this.tweens.add({
        targets: rect,
        y: h + 30,
        x: x + (Math.random() - 0.5) * 90,
        angle: rect.angle + 360 + Math.random() * 360,
        duration: 1400 + Math.random() * 900,
        delay: Math.random() * 350,
        ease: 'Linear',
        onComplete: () => rect.destroy()
      });
    }
  }

  continueOn() {
    const mode =
      this.res.mode === 'player' || this.res.back === 'Player' || this.res.back === 'player' ? 'player' : 'coach';
    const save = loadSave();
    touchCareer(save, mode);
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    if (mode === 'player' && this.res.seasonEnd) {
      this.scene.start('Awards', { mode: 'player' });
      return;
    }
    this.scene.start(mode === 'player' ? 'Player' : 'Coach', { tab: 'season' });
  }
}
