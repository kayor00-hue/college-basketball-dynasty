// Animated pixel-art possessions, live commentary and player stat callouts.

import { buildTextures } from '../art.js';
import { registerIcons } from '../icons.js';
import { haptic } from '../haptics.js';
import { unlockAudio, sfx } from '../audio.js';
import { drawArena, TOURNAMENT_COLORS, TOURNAMENT_PALETTE } from '../court.js';
import {
  COLORS,
  C,
  makeText,
  makeButton,
  addPanel,
  contentFrame,
  IS_TOUCH,
  RENDER_SCALE,
  bindResizeRestart,
  setupViewport
} from '../ui.js';
import { loadSave } from '../state.js';

function colorValue(value, fallback) {
  const parsed = parseInt(String(value || '').replace('#', ''), 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function shadeColor(color, factor) {
  const r = Math.round(((color >> 16) & 0xff) * factor);
  const g = Math.round(((color >> 8) & 0xff) * factor);
  const b = Math.round((color & 0xff) * factor);
  return (r << 16) | (g << 8) | b;
}

function makeAthleteTexture(scene, colors, identity) {
  const primary = colorValue(colors && colors[0], 0x1d4e89);
  const secondary = colorValue(colors && colors[1], 0xf3e3c8);
  const key = `highlight-athlete-${primary.toString(16)}-${secondary.toString(16)}-${identity}`;
  if (scene.textures.exists(key)) return key;

  const styles = [
    { skin: 0x8d5945, hair: 0x171820, hairStyle: 0, headband: false, shoe: 0xf3e9d7 },
    { skin: 0xd5a27d, hair: 0x38251e, hairStyle: 1, headband: true, shoe: 0xf0d24f },
    { skin: 0xb77b59, hair: 0x191719, hairStyle: 2, headband: false, shoe: 0xe5edf8 },
    { skin: 0x6f4639, hair: 0x251a18, hairStyle: 3, headband: true, shoe: 0xf27624 }
  ];
  const style = styles[identity % styles.length];
  const palette = [
    null,
    0x111729,
    shadeColor(primary, 0.55),
    primary,
    secondary,
    style.skin,
    shadeColor(style.skin, 1.18),
    style.hair,
    shadeColor(style.hair, 1.38),
    style.shoe,
    0xf3f0e7,
    shadeColor(secondary, 0.72)
  ];
  const pixels = Array.from({ length: 30 }, () => new Array(22).fill(0));
  const block = (x, y, width, height, color) => {
    for (let py = y; py < y + height; py++) {
      for (let px = x; px < x + width; px++) {
        if (pixels[py] && px >= 0 && px < pixels[py].length) pixels[py][px] = color;
      }
    }
  };

  // Distinct hair silhouettes, face tones and a clean two-pixel outline.
  block(7, 2, 8, 8, 1);
  block(8, 3, 6, 6, 5);
  block(7, 4, 1, 3, 1);
  block(15, 4, 1, 3, 1);
  if (style.hairStyle === 0) {
    block(7, 2, 8, 3, 7);
    block(8, 4, 2, 2, 7);
    block(14, 4, 1, 3, 7);
  } else if (style.hairStyle === 1) {
    block(7, 1, 3, 3, 7);
    block(10, 2, 2, 2, 8);
    block(12, 1, 3, 3, 7);
    block(7, 4, 2, 2, 7);
    block(14, 4, 2, 3, 7);
  } else if (style.hairStyle === 2) {
    block(7, 2, 8, 2, 7);
    block(7, 3, 2, 4, 7);
    block(14, 3, 2, 4, 7);
    block(9, 2, 4, 1, 8);
  } else {
    block(6, 2, 10, 4, 7);
    block(7, 1, 8, 2, 7);
    block(7, 5, 2, 2, 7);
    block(14, 5, 2, 2, 7);
  }
  if (style.headband) block(8, 4, 7, 1, 4);
  block(9, 6, 1, 1, 10);
  block(13, 6, 1, 1, 10);
  block(11, 7, 1, 1, 6);
  block(10, 8, 3, 1, 1);
  block(6, 5, 2, 2, 5);
  block(15, 5, 2, 2, 5);

  // Neck, shoulders, jersey panels and trim.
  block(9, 9, 4, 3, 5);
  block(5, 11, 12, 10, 1);
  block(6, 12, 10, 7, 3);
  block(7, 12, 2, 6, 2);
  block(13, 12, 2, 6, 2);
  block(9, 11, 4, 1, 4);
  block(5, 12, 2, 4, 1);
  block(15, 12, 2, 4, 1);
  block(6, 13, 1, 3, 5);
  block(15, 13, 1, 3, 5);
  block(10, 14, 1, 2, 4);
  block(12, 14, 1, 2, 4);
  block(10, 17, 3, 1, 11);

  // Shorts, bare legs, bright socks and shoe accents.
  block(6, 19, 10, 5, 1);
  block(7, 20, 8, 3, 3);
  block(7, 21, 2, 2, 2);
  block(13, 21, 2, 2, 2);
  block(8, 23, 3, 4, 5);
  block(12, 23, 3, 4, 5);
  block(8, 25, 3, 2, 4);
  block(12, 25, 3, 2, 4);
  block(8, 27, 3, 1, 1);
  block(12, 27, 3, 1, 1);
  block(7, 28, 5, 2, 1);
  block(11, 28, 5, 2, 1);
  block(8, 28, 3, 1, 9);
  block(12, 28, 3, 1, 9);
  block(8, 29, 4, 1, 10);
  block(12, 29, 4, 1, 10);

  const canvas = document.createElement('canvas');
  const pixelSize = 2;
  canvas.width = pixels[0].length * pixelSize;
  canvas.height = pixels.length * pixelSize;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  pixels.forEach((row, y) => {
    row.forEach((index, x) => {
      if (index === 0) return;
      context.fillStyle = `#${palette[index].toString(16).padStart(6, '0')}`;
      context.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
    });
  });
  scene.textures.addCanvas(key, canvas);
  return key;
}

function statValue(player, key) {
  return Math.max(0, Math.round(Number(player && player[key]) || 0));
}

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

const QUICK_TIME_STYLES = {
  tap: {
    title: 'THREAD THE PASS',
    touch: 'TAP TO PASS',
    keyboard: 'PRESS E',
    icon: 'zap',
    timeout: 850,
    successStamp: 'DIME!',
    missStamp: 'BROKEN UP!',
    successLine: 'The pass slips through the narrow window!',
    missLine: 'The defense reads the pass and breaks up the play.'
  },
  timing: {
    title: 'TIME THE RELEASE',
    touch: 'TAP ON GOLD',
    keyboard: 'PRESS E IN GOLD',
    icon: 'target',
    timeout: 850,
    successStamp: 'SWISH!',
    missStamp: 'OFF TARGET!',
    successLine: 'Perfect release—nothing but net on the jumper!',
    missLine: 'The rushed release clangs off the iron.'
  },
  mash: {
    title: 'BEAT THE TRAP',
    touch: 'TAP 4 TIMES',
    keyboard: 'MASH E ×4',
    icon: 'zap',
    timeout: 850,
    taps: 4,
    successStamp: 'ESCAPED!',
    missStamp: 'TRAPPED!',
    successLine: 'The ballhandler bursts through the double-team!',
    missLine: 'The defenders swarm and force a pickup.'
  },
  hold: {
    title: 'POWER THROUGH',
    touch: 'HOLD THE BOLT',
    keyboard: 'HOLD E',
    icon: 'hand',
    timeout: 850,
    holdDuration: 460,
    successStamp: 'STRONG!',
    missStamp: 'STRIPPED!',
    successLine: 'They power through contact and keep control!',
    missLine: 'The defender jars the ball loose in traffic.'
  },
  swipe: {
    title: 'MAKE A MOVE',
    timeout: 850,
    successStamp: 'CROSSED UP!',
    missStamp: 'CUT OFF!',
    successLine: 'A sharp crossover leaves the defender reaching!',
    missLine: 'The defender stays in front and cuts off the drive.'
  }
};

export class HighlightsScene extends Phaser.Scene {
  constructor() {
    super('Highlights');
  }

  preload() {
    registerIcons(this, ['zap', 'target', 'hand', 'arrow-left', 'arrow-right']);
  }

  init(data) {
    const incoming = data || {};
    const settings = loadSave().settings;
    this.result = incoming.result || incoming;
    this.playerName = incoming.playerName || '';
    this.quickTimeEventsEnabled = !!settings.matchHighlights && !!settings.quickTimeEvents;
    this.qtePlan = shuffled(Object.keys(QUICK_TIME_STYLES)).slice(0, 3);
    this.qteIndex = 0;
    this.qteActive = false;
    this.qteOutcome = null;
    this.qteOutcomes = [];
    this.qteHoldStartedAt = null;
    this.qteHoldSource = null;
    this.qteHoldTimer = null;
    this.qteTimeout = null;
    this.qtePointerStart = null;
    this.finished = false;
  }

  create() {
    buildTextures(this);
    unlockAudio();
    const res = this.result;
    const { w, h } = setupViewport(this);
    const { cx, x: left, right, innerW } = contentFrame(w);
    const tournament = !!res.tournamentRound || /quarterfinal|semifinal|championship/i.test(res.weekLabel || '');
    this.tournament = tournament;
    const accent = tournament ? TOURNAMENT_PALETTE.gold : C.gold;
    const teamColors = res.teamColors || ['#e8792b', '#f3e3c8'];
    const oppColors = res.oppColors || ['#1d4e89', '#f5f5f5'];
    const arenaColors = res.arenaColors || teamColors;

    const arena = this.add.graphics().setDepth(0);
    drawArena(arena, w, h, {
      floorTop: 0.2,
      teamColors: tournament ? TOURNAMENT_COLORS : teamColors,
      fanColors: arenaColors,
      dim: 0.78,
      palette: tournament ? TOURNAMENT_PALETTE : undefined
    });

    makeText(this, w / 2, 17, 'MATCH HIGHLIGHTS', 12, tournament ? TOURNAMENT_COLORS[1] : COLORS.gold, {
      origin: 0.5,
      depth: 8
    });
    makeButton(this, right - 4, 19, 'SKIP ›', () => this.goToResult(), 'gold', {
      size: 9,
      padX: 9,
      padY: 5,
      depth: 9,
      originX: 1
    });

    const scoreY = 39;
    const scoreW = contentFrame(w).cw;
    addPanel(this, cx, scoreY, scoreW, 84, {
      depth: 3,
      accentColor: accent,
      fill: tournament ? 0x15112b : undefined,
      strokeColor: tournament ? TOURNAMENT_PALETTE.wallLight : undefined
    });
    makeText(this, left + 8, scoreY + 10, res.teamShort || 'HOME', 12, COLORS.cream, { depth: 5 });
    makeText(this, right - 8, scoreY + 10, res.oppShort || 'AWAY', 12, COLORS.cream, { originX: 1, originY: 0, depth: 5 });
    makeText(this, left + 8, scoreY + 31, res.teamName || '', 8, COLORS.muted, { depth: 5, wrap: Math.max(66, innerW * 0.31) });
    makeText(this, right - 8, scoreY + 31, res.oppName || '', 8, COLORS.muted, {
      originX: 1,
      originY: 0,
      depth: 5,
      wrap: Math.max(66, innerW * 0.31)
    });
    makeText(this, w / 2 - 27, scoreY + 27, String(res.teamScore || 0), 25, COLORS.cream, { origin: 0.5, depth: 5 });
    makeText(this, w / 2, scoreY + 28, '—', 17, COLORS.muted, { origin: 0.5, depth: 5 });
    makeText(this, w / 2 + 27, scoreY + 27, String(res.oppScore || 0), 25, COLORS.cream, { origin: 0.5, depth: 5 });
    makeText(this, w / 2, scoreY + 64, res.weekLabel || 'FINAL', 8, accent === C.gold ? COLORS.gold : TOURNAMENT_COLORS[1], {
      origin: 0.5,
      depth: 5
    });

    const courtTop = h * 0.2;
    const courtH = h - courtTop;
    const centerY = courtTop + courtH * 0.52;
    const homeMainTexture = makeAthleteTexture(this, teamColors, 0);
    const homeSupportTexture = makeAthleteTexture(this, teamColors, 1);
    const awayMainTexture = makeAthleteTexture(this, oppColors, 2);
    const awaySupportTexture = makeAthleteTexture(this, oppColors, 3);
    this.homeMain = this.add.image(w / 2, centerY, homeMainTexture).setDisplaySize(44, 60).setDepth(9).setAlpha(0);
    this.homeSupport = this.add.image(w / 2, centerY, homeSupportTexture).setDisplaySize(40, 55).setDepth(8).setAlpha(0);
    this.awayMain = this.add.image(w / 2, centerY, awayMainTexture).setDisplaySize(44, 60).setDepth(9).setAlpha(0);
    this.awaySupport = this.add.image(w / 2, centerY, awaySupportTexture).setDisplaySize(40, 55).setDepth(8).setAlpha(0);
    this.ball = this.add.image(w / 2, centerY, 'ball').setDisplaySize(18, 18).setDepth(12).setAlpha(0);
    this.players = [this.homeMain, this.homeSupport, this.awayMain, this.awaySupport];
    this.playerShadows = this.players.map((player) => ({
      player,
      shadow: this.add.ellipse(w / 2, centerY + 25, 29, 8, 0x02050a, 0.52).setDepth(7).setAlpha(0)
    }));
    this.ballCarrier = null;
    this.court = { w, h, top: courtTop, height: courtH, centerY };
    this.performers = this.getPerformers(res);
    this.attacks = [true, false, !!res.win];

    const tickerY = h - 132;
    addPanel(this, cx, tickerY, scoreW, 66, {
      depth: 14,
      fill: tournament ? 0x15112b : C.panel,
      accentColor: accent,
      strokeColor: tournament ? TOURNAMENT_PALETTE.wallLight : undefined
    });
    makeText(this, left + 8, tickerY + 8, 'LIVE PLAY-BY-PLAY', 8, accent === C.gold ? COLORS.gold : TOURNAMENT_COLORS[1], {
      depth: 16
    });
    this.ticker = makeText(this, left + 8, tickerY + 27, 'The teams settle in for the opening possession.', 9, COLORS.cream, {
      depth: 16,
      wrap: innerW - 16,
      lineSpacing: 2
    });
    makeText(this, w / 2, h - 18, IS_TOUCH ? 'TAP SKIP TO VIEW THE FINAL' : 'ENTER / SPACE SKIPS TO THE FINAL', 7, COLORS.muted, {
      origin: 0.5,
      depth: 8
    });

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const key = String(event.key || '').toLowerCase();
      if (this.qteActive && this.qteCurrent) {
        if (this.qteCurrent.type === 'swipe' && ['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
          const expectedLeft = this.qteCurrent.direction === 'left';
          const movedLeft = key === 'arrowleft' || key === 'a';
          this.resolveQuickTime(expectedLeft === movedLeft);
          return;
        }
        if (key === 'e') {
          if (this.qteCurrent.type === 'hold') this.beginQuickTimeHold('keyboard');
          else this.handleQuickTimePress();
          return;
        }
      }
      if (key === 'enter' || key === ' ' || key === 'escape') this.goToResult();
    });
    this.input.keyboard.on('keyup', (event) => {
      const key = String(event.key || '').toLowerCase();
      if (this.qteActive && this.qteCurrent && this.qteCurrent.type === 'hold' && key === 'e') {
        this.endQuickTimeHold('keyboard');
      }
    });
    this.input.on('pointerdown', (pointer) => {
      if (this.qteActive && this.qteCurrent && this.qteCurrent.type === 'swipe') {
        this.qtePointerStart = pointer.downX;
      }
    });
    this.input.on('pointerup', (pointer) => {
      if (!this.qteActive || !this.qteCurrent) return;
      if (this.qteCurrent.type === 'hold' && this.qteHoldSource === 'pointer') {
        this.endQuickTimeHold('pointer');
      } else if (this.qteCurrent.type === 'swipe' && this.qtePointerStart !== null) {
        const distance = pointer.upX - this.qtePointerStart;
        this.qtePointerStart = null;
        if (Math.abs(distance) >= 42 * RENDER_SCALE) {
          const movedLeft = distance < 0;
          this.resolveQuickTime((this.qteCurrent.direction === 'left') === movedLeft);
        }
      }
    });

    bindResizeRestart(this, () => ({ result: this.result, playerName: this.playerName }));
    this.time.delayedCall(300, () => this.playPossession(0));
  }

  update() {
    this.playerShadows.forEach(({ player, shadow }) => {
      shadow.setPosition(player.x, player.y + player.displayHeight * 0.46);
      shadow.setScale(player.displayWidth / 44, 1);
      shadow.setAlpha(player.alpha * 0.42);
    });
    if (this.ballCarrier && this.ball.alpha > 0) {
      const bounce = Math.abs(Math.sin(this.time.now / 92)) * 7;
      this.ball.setPosition(this.ballCarrier.x + 11, this.ballCarrier.y + 17 + bounce);
    }
  }

  startQuickTimeEvent() {
    if (!this.quickTimeEventsEnabled || this.qteIndex >= this.qtePlan.length || this.qteActive || this.finished) return;
    const type = this.qtePlan[this.qteIndex++];
    const style = QUICK_TIME_STYLES[type];
    const action = { ...style, type };
    if (type === 'swipe') {
      action.direction = Math.random() < 0.5 ? 'left' : 'right';
      action.icon = `arrow-${action.direction}`;
      action.touch = `SWIPE ${action.direction.toUpperCase()} OR TAP ARROW`;
      action.keyboard = `PRESS ${action.direction.toUpperCase()} / ${action.direction === 'left' ? 'A' : 'D'}`;
    }
    this.qteCurrent = action;
    this.qteActive = true;
    this.qteTapCount = 0;
    this.qteHoldStartedAt = null;
    this.qteHoldSource = null;
    this.qtePointerStart = null;

    const centerX = this.court.w / 2;
    const centerY = Math.max(this.court.top + 50, 158);
    const barY = centerY + 29;
    const themeGold = this.tournament ? TOURNAMENT_PALETTE.gold : C.gold;
    const themeText = this.tournament ? TOURNAMENT_COLORS[1] : COLORS.gold;
    const themeSecondaryText = this.tournament ? TOURNAMENT_COLORS[1] : COLORS.sky;
    const panel = this.add.rectangle(centerX, centerY, 224, 82, this.tournament ? 0x15112b : C.panel2, 0.98)
      .setDepth(24)
      .setStrokeStyle(2, this.tournament ? TOURNAMENT_PALETTE.wallLight : C.gold, 1);
    const accent = this.add.rectangle(centerX, centerY - 38, 210, 3, this.tournament ? TOURNAMENT_PALETTE.orange : C.gold).setDepth(25);
    const title = makeText(this, centerX, centerY - 26, action.title, 8, themeText, {
      origin: 0.5,
      depth: 26
    });
    const instruction = makeText(this, centerX - 23, centerY - 6, IS_TOUCH ? action.touch : action.keyboard, 6, COLORS.cream, {
      origin: 0.5,
      depth: 26,
      wrap: 112
    });
    const meterBg = this.add.rectangle(centerX, barY, 84, 4, this.tournament ? 0x281d3d : C.deep).setDepth(26);
    const meter = this.add.rectangle(centerX - 42, barY, 84, 4, themeGold)
      .setOrigin(0, 0.5)
      .setDepth(27);
    const buttonX = centerX + 76;
    const buttonY = centerY - 1;
    const button = this.add.rectangle(buttonX, buttonY, 46, 40, themeGold, 1)
      .setDepth(27)
      .setStrokeStyle(2, COLORS.cream, 1)
      .setInteractive({ useHandCursor: true });
    const symbol = this.add.image(buttonX, buttonY, `icon-${action.icon}`).setDisplaySize(22, 22).setDepth(28);
    const objects = [panel, accent, title, instruction, meterBg, meter, button, symbol];
    this.qteMeter = meter;
    this.qteCountText = null;
    this.qteMarker = null;

    if (type === 'mash') {
      this.qteCountText = makeText(this, centerX - 23, centerY + 12, `TAPS 0/${action.taps}`, 6, themeSecondaryText, {
        origin: 0.5,
        depth: 27
      });
      objects.push(this.qteCountText);
    } else if (type === 'hold') {
      this.qteCountText = makeText(this, centerX - 23, centerY + 12, 'HOLD TO FILL', 6, themeSecondaryText, {
        origin: 0.5,
        depth: 27
      });
      objects.push(this.qteCountText);
    } else if (type === 'timing') {
      meter.setAlpha(0);
      const target = this.add.rectangle(centerX + 10, barY, 16, 8, themeGold).setDepth(27);
      this.qteMarker = this.add.rectangle(centerX - 40, barY, 4, 10, COLORS.cream).setDepth(28);
      objects.push(target, this.qteMarker);
      this.tweens.add({
        targets: this.qteMarker,
        x: centerX + 40,
        duration: 620,
        yoyo: true,
        repeat: -1,
        ease: 'Linear'
      });
    }

    button.on('pointerdown', (pointer, localX, localY, event) => {
      if (event && event.stopPropagation) event.stopPropagation();
      this.handleQuickTimePress('pointer');
    });
    this.qteControlButton = button;
    this.qteObjects = objects;

    this.tweens.add({ targets: button, scale: 1.08, duration: 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (type !== 'timing') {
      this.tweens.add({ targets: meter, scaleX: 0, duration: action.timeout, ease: 'Linear' });
    }
    this.qteTimeout = this.time.delayedCall(action.timeout, () => this.resolveQuickTime(false));
  }

  handleQuickTimePress(source = 'pointer') {
    if (!this.qteActive || !this.qteCurrent) return;
    const action = this.qteCurrent;
    if (action.type === 'tap' || action.type === 'swipe') {
      this.resolveQuickTime(true);
    } else if (action.type === 'timing') {
      this.resolveQuickTime(!!this.qteMarker && Math.abs(this.qteMarker.x - (this.court.w / 2 + 10)) <= 9);
    } else if (action.type === 'mash') {
      this.qteTapCount++;
      if (this.qteCountText && this.qteCountText.active) this.qteCountText.setText(`TAPS ${this.qteTapCount}/${action.taps}`);
      if (this.qteTapCount >= action.taps) this.resolveQuickTime(true);
    } else if (action.type === 'hold') {
      this.beginQuickTimeHold(source);
    }
  }

  beginQuickTimeHold(source) {
    if (!this.qteActive || !this.qteCurrent || this.qteCurrent.type !== 'hold' || this.qteHoldSource) return;
    this.qteHoldSource = source;
    this.qteHoldStartedAt = this.time.now;
    this.tweens.killTweensOf(this.qteMeter);
    this.qteMeter.setScale(0, 1);
    this.tweens.add({ targets: this.qteMeter, scaleX: 1, duration: this.qteCurrent.holdDuration, ease: 'Linear' });
    this.qteHoldTimer = this.time.delayedCall(this.qteCurrent.holdDuration, () => {
      this.qteHoldTimer = null;
      this.resolveQuickTime(true);
    });
  }

  endQuickTimeHold(source) {
    if (!this.qteActive || this.qteHoldSource !== source || this.qteHoldStartedAt === null) return;
    const heldFor = this.time.now - this.qteHoldStartedAt;
    if (this.qteHoldTimer) this.qteHoldTimer.remove();
    this.qteHoldTimer = null;
    this.qteHoldStartedAt = null;
    this.qteHoldSource = null;
    this.resolveQuickTime(heldFor >= this.qteCurrent.holdDuration);
  }

  resolveQuickTime(success) {
    if (!this.qteActive || this.finished) return;
    const action = this.qteCurrent;
    this.qteActive = false;
    this.qteOutcomes.push({ type: action.type, success });
    if (this.qteOutcomes.length === 1) this.qteOutcome = success;
    if (this.qteTimeout) this.qteTimeout.remove();
    if (this.qteHoldTimer) this.qteHoldTimer.remove();
    this.qteTimeout = null;
    this.qteHoldTimer = null;
    this.qteHoldStartedAt = null;
    this.qteHoldSource = null;
    this.qtePointerStart = null;

    this.setTicker(success ? action.successLine : action.missLine);
    this.showPlayStamp(
      success ? action.successStamp : action.missStamp,
      this.court.w / 2,
      this.court.top + 122,
      success ? (this.tournament ? TOURNAMENT_COLORS[1] : COLORS.gold) : (this.tournament ? COLORS.cream : COLORS.sky)
    );
    if (success) haptic('tick');

    const objects = this.qteObjects || [];
    this.qteObjects = null;
    this.qteCurrent = null;
    this.qteCountText = null;
    this.qteMarker = null;
    this.qteControlButton = null;
    objects.forEach((object) => this.tweens.killTweensOf(object));
    if (objects.length) {
      this.tweens.add({
        targets: objects,
        alpha: 0,
        scale: 0.84,
        duration: 140,
        ease: 'Quad.easeIn',
        onComplete: () => objects.forEach((object) => object.destroy())
      });
    }
  }

  getPerformers(res) {
    const box = [
      ...(Array.isArray(res.box) ? res.box : []),
      ...(Array.isArray(res.oppBox) ? res.oppBox : [])
    ].filter((player) => player && player.name);
    if (box.length) {
      const impact = (player) =>
        statValue(player, 'pts') * 1.4 +
        statValue(player, 'reb') * 0.8 +
        statValue(player, 'ast') * 1.2 +
        statValue(player, 'stl') * 2 +
        statValue(player, 'blk') * 2;
      const ordered = [...box].sort((a, b) => impact(b) - impact(a));
      const featuredUser = res.mode === 'player' ? box.find((player) => player.id === 'user') : null;
      if (featuredUser) return [featuredUser, ...ordered.filter((player) => player.id !== 'user').slice(0, 1)];
      return ordered.slice(0, 2);
    }

    if (!res.line) return [];
    return [{
      name: this.playerName || res.playerName || 'PLAYER',
      pts: res.line.pts,
      reb: res.line.reb,
      ast: res.line.ast,
      stl: res.line.stl,
      blk: res.line.blk
    }];
  }

  setTicker(line) {
    if (this.ticker && this.ticker.active) this.ticker.setText(line);
  }

  playPossession(index) {
    if (this.finished) return;
    if (index >= this.attacks.length) {
      this.showPerformers();
      return;
    }

    const { w, h, top, height, centerY } = this.court;
    const attackHome = this.attacks[index];
    const short = attackHome ? this.result.teamShort || 'HOME' : this.result.oppShort || 'AWAY';
    const attacker = attackHome ? this.homeMain : this.awayMain;
    const support = attackHome ? this.homeSupport : this.awaySupport;
    const defender = attackHome ? this.awayMain : this.homeMain;
    const helpDefender = attackHome ? this.awaySupport : this.homeSupport;
    const lane = Math.min(68, w * 0.12);
    const towardBottom = !attackHome;
    const direction = towardBottom ? 1 : -1;
    const startY = centerY + direction * height * 0.1;
    const driveY = startY + direction * height * 0.15;
    const rimY = towardBottom ? h - 36 : top + 36;
    const move = (player, x, y, duration, delay = 0, ease = 'Cubic.easeInOut') => {
      this.tweens.killTweensOf(player);
      this.tweens.add({ targets: player, x, y, duration, delay, ease });
    };
    const pass = (from, to, duration = 300) => {
      this.ballCarrier = null;
      this.ball.setPosition(from.x + 10, from.y - 4);
      this.tweens.add({
        targets: this.ball,
        x: to.x + 8,
        y: to.y - 9,
        duration,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (!this.finished) this.ballCarrier = to;
        }
      });
    };
    const shoot = (shooter, call, resultLabel, resultColor) => {
      this.ballCarrier = null;
      this.setTicker(call);
      this.ball.setAlpha(1).setPosition(shooter.x + 8, shooter.y - 10);
      const apexY = towardBottom ? rimY - 64 : rimY + 64;
      this.tweens.add({
        targets: this.ball,
        x: w / 2 + lane * 0.2,
        y: apexY,
        duration: 370,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (this.finished) return;
          this.tweens.add({
            targets: this.ball,
            x: w / 2,
            y: rimY,
            duration: 330,
            ease: 'Quad.easeIn',
            onComplete: () => this.ball.setAlpha(0)
          });
        }
      });
      this.time.delayedCall(760, () => {
        if (this.finished) return;
        this.setTicker(resultLabel === 'CLUTCH!' ? 'The high-arcing game winner drops through!' : 'The wing jumper splashes cleanly through the net.');
        this.showPlayStamp(resultLabel, w / 2, towardBottom ? rimY - 48 : rimY + 48, resultColor);
      });
    };

    [this.homeMain, this.homeSupport, this.awayMain, this.awaySupport, this.ball].forEach((object) => this.tweens.killTweensOf(object));
    this.players.forEach((player) => player.setAlpha(1));
    attacker.setPosition(w / 2 - lane * 0.52, startY);
    support.setPosition(w / 2 + lane * 0.96, startY + direction * 22);
    defender.setPosition(w / 2 + lane * 0.55, startY - direction * 18);
    helpDefender.setPosition(w / 2 - lane * 0.95, startY - direction * 28);
    this.ballCarrier = attacker;
    this.ball.setPosition(attacker.x + 10, attacker.y + 17).setAlpha(1);

    if (index === 0) {
      this.setTicker(`${short} brings it up and calls for a high screen.`);
      move(support, w / 2 + lane * 0.28, startY + direction * 8, 360);
      move(defender, w / 2 + lane * 0.45, startY - direction * 12, 420);
      move(attacker, w / 2 + lane * 0.18, driveY, 620, 120);
      move(helpDefender, w / 2 - lane * 0.42, driveY - direction * 10, 520, 360);

      this.time.delayedCall(420, () => {
        this.setTicker(`${short} turns the corner off the screen; the defense collapses.`);
        this.startQuickTimeEvent();
        move(support, w / 2 + lane * 0.82, driveY + direction * 18, 430);
        move(defender, w / 2 + lane * 0.14, driveY - direction * 14, 340);
      });
      this.time.delayedCall(860, () => {
        this.setTicker('Two defenders commit—the ball is kicked out to the open wing.');
        pass(attacker, support, 300);
      });
      this.time.delayedCall(1340, () => {
        move(support, w / 2 + lane * 0.62, driveY + direction * 16, 240);
        const shotCall = this.qteOutcome === true
          ? `${short} takes the perfect pass in stride and lets the corner three fly...`
          : this.qteOutcome === false
            ? `${short} gathers under a hard closeout and launches a contested three...`
            : `${short} sets the feet and lets the corner three fly...`;
        shoot(support, shotCall, '3PT!', COLORS.gold);
        move(defender, support.x - lane * 0.18, support.y - 15, 280);
      });
    } else if (index === 1) {
      this.setTicker(`${short} jumps the passing lane and springs a fast break.`);
      move(attacker, w / 2 + lane * 0.16, driveY, 450, 100);
      move(support, w / 2 + lane * 0.55, rimY - direction * 58, 650, 120, 'Cubic.easeOut');
      move(helpDefender, w / 2 - lane * 0.28, driveY + direction * 10, 520, 180);
      move(defender, w / 2 + lane * 0.24, rimY - direction * 42, 600, 250, 'Cubic.easeOut');

      this.time.delayedCall(430, () => {
        this.setTicker(`${short} fires the outlet pass ahead of the retreating defense.`);
        this.startQuickTimeEvent();
        pass(attacker, support, 260);
      });
      this.time.delayedCall(1040, () => {
        this.ballCarrier = null;
        this.setTicker('The runner gathers for a layup—but the trailer meets them at the glass!');
        move(support, support.x + lane * 0.08, support.y - 16, 190, 0, 'Quad.easeOut');
        move(defender, support.x, support.y - 18, 170, 40, 'Quad.easeOut');
        this.tweens.add({
          targets: this.ball,
          x: defender.x,
          y: defender.y - 18,
          duration: 230,
          ease: 'Quad.easeIn'
        });
        this.tweens.add({ targets: helpDefender, x: w / 2 - lane * 0.1, y: support.y + direction * 12, duration: 260, ease: 'Cubic.easeOut' });
      });
      this.time.delayedCall(1510, () => {
        if (this.finished) return;
        this.setTicker('A clean chase-down block sends the ball ricocheting away!');
        this.ball.setAlpha(0);
        this.showPlayStamp('CHASE-DOWN!', w / 2, rimY - 56, COLORS.sky);
      });
    } else {
      this.setTicker(`Final possession: ${short} clears a side with the clock winding down.`);
      move(support, w / 2 - lane * 0.18, startY + direction * 15, 360);
      move(defender, w / 2 + lane * 0.52, startY - direction * 10, 430);
      move(helpDefender, w / 2 - lane * 0.42, driveY - direction * 18, 560, 220);
      move(attacker, w / 2 + lane * 0.52, driveY, 620, 100);
      this.time.delayedCall(250, () => this.startQuickTimeEvent());

      this.time.delayedCall(650, () => {
        this.setTicker(`${short} attacks the gap, then plants for a step-back jumper.`);
        move(attacker, w / 2 - lane * 0.12, driveY - direction * 24, 310, 0, 'Quad.easeOut');
        move(defender, attacker.x + lane * 0.2, attacker.y - 10, 280, 50, 'Cubic.easeOut');
        move(support, w / 2 - lane * 0.7, driveY + direction * 8, 320);
      });
      this.time.delayedCall(1280, () => {
        const finalQte = this.qteOutcomes[2];
        const shotCall = finalQte && finalQte.success
          ? `${short} shakes free and rises cleanly for the winner...`
          : finalQte
            ? `${short} forces up the contested winner as the clock expires...`
            : `${short} rises over the contest for the winner...`;
        shoot(attacker, shotCall, 'CLUTCH!', COLORS.gold);
        move(defender, attacker.x, attacker.y - 22, 180, 0, 'Quad.easeOut');
        move(helpDefender, attacker.x + lane * 0.34, attacker.y - 12, 220, 40, 'Cubic.easeOut');
      });
    }

    this.time.delayedCall(2350, () => this.playPossession(index + 1));
  }

  showPlayStamp(label, x, y, color) {
    const stamp = makeText(this, x, y, label, 16, color, {
      origin: 0.5,
      depth: 18,
      stroke: '#081127',
      strokeThickness: 5
    });
    stamp.setScale(0.45).setAlpha(0);
    this.tweens.add({ targets: stamp, scale: 1.15, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: stamp, alpha: 0, duration: 240, delay: 520, ease: 'Quad.easeIn', onComplete: () => stamp.destroy() });
  }

  showPerformers() {
    if (this.finished) return;
    this.setTicker('Final buzzer. Here are the players who made the biggest impact.');
    this.ballCarrier = null;
    this.ball.setAlpha(0);
    [this.homeMain, this.homeSupport, this.awayMain, this.awaySupport].forEach((player) => player.setAlpha(0.28));

    if (!this.performers.length) {
      this.time.delayedCall(1450, () => this.goToResult());
      return;
    }

    const { w, top, height } = this.court;
    const { x: left, innerW } = contentFrame(w);
    const count = this.performers.length;
    const gap = 8;
    const cardW = count > 1 ? Math.min(164, (innerW - gap) / 2) : Math.min(260, innerW);
    const cardH = 86;
    const totalW = count * cardW + (count - 1) * gap;
    const startX = w / 2 - totalW / 2;
    const cardY = top + height * 0.51;

    this.performers.forEach((player, index) => {
      const x = startX + index * (cardW + gap);
      const centerX = x + cardW / 2;
      const accent = index === 0 ? (this.tournament ? TOURNAMENT_PALETTE.gold : C.gold) : (this.tournament ? TOURNAMENT_PALETTE.orange : C.sky);
      const labelColor = index === 0 ? (this.tournament ? TOURNAMENT_COLORS[1] : COLORS.gold) : (this.tournament ? TOURNAMENT_COLORS[1] : COLORS.sky);
      const shadow = this.add.rectangle(centerX + 3, cardY + 4, cardW, cardH, 0x030814, 0.9).setDepth(20);
      const panel = this.add.rectangle(centerX, cardY, cardW, cardH, this.tournament ? 0x15112b : C.panel2, 0.98)
        .setDepth(21)
        .setStrokeStyle(2, accent, 1);
      const rail = this.add.rectangle(centerX, cardY - cardH / 2 + 4, cardW - 6, 4, accent, 1).setDepth(22);
      const label = makeText(this, centerX, cardY - 27, index === 0 ? 'TOP PERFORMER' : 'KEY CONTRIBUTOR', 8, labelColor, {
        origin: 0.5,
        depth: 23
      });
      const name = makeText(this, centerX, cardY - 7, player.name || 'PLAYER', 10, COLORS.cream, {
        origin: 0.5,
        depth: 23,
        wrap: cardW - 12
      });
      const line = makeText(
        this,
        centerX,
        cardY + 20,
        `${statValue(player, 'pts')} PTS · ${statValue(player, 'reb')} REB · ${statValue(player, 'ast')} AST`,
        8,
        COLORS.cream,
        { origin: 0.5, depth: 23 }
      );
      const items = [shadow, panel, rail, label, name, line];
      items.forEach((item) => item.setAlpha(0).setScale(0.9));
      this.tweens.add({ targets: items, alpha: 1, scale: 1, duration: 300, delay: index * 170, ease: 'Back.easeOut' });
    });

    this.time.delayedCall(2050, () => this.goToResult());
  }

  goToResult() {
    if (this.finished) return;
    this.finished = true;
    haptic('tick');
    sfx('click');
    this.scene.start('Result', this.result);
  }
}
