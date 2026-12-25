// The postseason awards ceremony shared by player and coach careers.

import { registerIcons } from '../icons.js';
import { haptic } from '../haptics.js';
import { unlockAudio, sfx } from '../audio.js';
import { drawArena, TOURNAMENT_COLORS, TOURNAMENT_PALETTE } from '../court.js';
import { loadSave, saveState } from '../state.js';
import {
  COLORS,
  C,
  makeText,
  makeButton,
  addPanel,
  addTopBar,
  contentFrame,
  bindResizeRestart,
  setupViewport,
  IS_TOUCH
} from '../ui.js';
import { DIVISION_INFO } from '../engine/model.js';

function scoreLine(player) {
  if (!player) return 'NO QUALIFIED CANDIDATE';
  return `${player.ppg.toFixed(1)} PPG · ${player.rpg.toFixed(1)} RPG · ${player.apg.toFixed(1)} APG`;
}

export class AwardsScene extends Phaser.Scene {
  constructor() {
    super('Awards');
  }

  preload() {
    registerIcons(this, ['trophy']);
  }

  init(data) {
    const incoming = data || {};
    this.mode = incoming.mode === 'coach' ? 'coach' : 'player';
    this.page = Math.max(0, Math.min(2, incoming.page || 0));
  }

  create() {
    const save = loadSave();
    const career = save[this.mode];
    const ceremony = career && career.awardsCeremony;
    if (!career || !ceremony) {
      this.scene.start(this.mode === 'coach' ? 'Coach' : 'Player', { tab: 'season' });
      return;
    }
    this.save = save;
    this.career = career;
    this.ceremony = ceremony;
    const { w, h } = setupViewport(this);
    const cx = w / 2;
    const champion = ceremony.champion || {};
    this.gfx = this.add.graphics().setDepth(0);
    drawArena(this.gfx, w, h, {
      floorTop: 0.2,
      teamColors: TOURNAMENT_COLORS,
      teamShort: champion.short || 'CHAMP',
      palette: TOURNAMENT_PALETTE
    });
    addTopBar(this, w, 'POSTSEASON AWARDS', {
      right: `${DIVISION_INFO[ceremony.division] ? DIVISION_INFO[ceremony.division].short : 'COLLEGE'} · YEAR ${ceremony.season}`
    });

    this.revealItems = [];
    if (this.page === 0) this.buildHonors(w, h, cx);
    else if (this.page === 1) this.buildAllDivision(w, h, cx);
    else this.buildBanner(w, h, cx);
    this.buildNavigation(w, h);
    this.revealItems.forEach((item, index) => {
      if (!item || !item.active) return;
      const y = item.y;
      item.setAlpha(0).setY(y + 7);
      this.tweens.add({ targets: item, alpha: 1, y, duration: 260, delay: 50 + index * 65, ease: 'Cubic.easeOut' });
    });

    this.input.keyboard.on('keydown', (event) => {
      if (event.repeat) return;
      const key = String(event.key || '').toLowerCase();
      if (key === 'arrowright' || key === 'enter' || key === ' ') this.advance();
      else if (key === 'arrowleft') this.backPage();
      else if (key === 'escape') this.finishCeremony();
    });
    bindResizeRestart(this, () => ({ mode: this.mode, page: this.page }));
    unlockAudio();
    haptic('swish');
    sfx('whistle');
  }

  addRevealText(x, y, text, size, color, opts = {}) {
    const object = makeText(this, x, y, text, size, color, opts);
    this.revealItems.push(object);
    return object;
  }

  buildHonors(w, h, cx) {
    const ceremony = this.ceremony;
    const panelW = contentFrame(w).cw;
    const { x: ix, innerW } = contentFrame(w);
    addPanel(this, cx - panelW / 2, 63, panelW, 48, {
      depth: 2,
      fill: 0x15112b,
      accentColor: TOURNAMENT_PALETTE.gold,
      strokeColor: TOURNAMENT_PALETTE.wallLight
    });
    this.addRevealText(cx, 76, `${DIVISION_INFO[ceremony.division] ? DIVISION_INFO[ceremony.division].name : 'COLLEGE'} · YEAR ${ceremony.season}`, 9, TOURNAMENT_COLORS[1], {
      origin: 0.5,
      depth: 5
    });
    this.addRevealText(cx, 96, 'THE SEASON’S TOP HONORS', 18, TOURNAMENT_COLORS[1], { origin: 0.5, depth: 5 });

    const awards = ceremony.awards || {};
    const cards = [
      {
        label: 'PLAYER OF THE YEAR',
        winner: awards.poty,
        accent: C.gold,
        detail: (winner) => winner ? `${winner.team} · ${scoreLine(winner)}` : 'No player qualified for the award.'
      },
      {
        label: 'FRESHMAN OF THE YEAR',
        winner: awards.freshman,
        accent: C.sky,
        detail: (winner) => winner ? `${winner.team} · ${scoreLine(winner)}` : 'No freshman qualified for the award.'
      },
      {
        label: 'COACH OF THE YEAR',
        winner: awards.coty ? { name: awards.coty } : null,
        accent: C.orange,
        detail: () => awards.bestRecord ? `BEST DIVISION RECORD · ${awards.bestRecord}` : 'Regular-season division leader.'
      }
    ];
    const cardH = 92;
    const gap = 10;
    const startY = 122;
    cards.forEach((card, index) => {
      const y = startY + index * (cardH + gap);
      addPanel(this, cx - panelW / 2, y, panelW, cardH, {
        depth: 2,
        fill: 0x15112b,
        accentColor: card.accent,
        strokeColor: TOURNAMENT_PALETTE.wallLight
      });
      this.addRevealText(ix + 10, y + 12, card.label, 9, card.accent === C.gold ? COLORS.gold : card.accent === C.sky ? COLORS.sky : COLORS.orange, {
        depth: 5
      });
      this.addRevealText(ix + 10, y + 35, card.winner ? card.winner.name : 'NO QUALIFIED CANDIDATE', 14, COLORS.cream, {
        depth: 5,
        wrap: innerW - 20
      });
      this.addRevealText(ix + 10, y + 64, card.detail(card.winner), 8, COLORS.muted, {
        depth: 5,
        wrap: innerW - 20,
        regular: true
      });
    });
    this.addRevealText(cx, h - 83, 'NEXT: ALL-DIVISION TEAMS', 8, COLORS.muted, { origin: 0.5, depth: 5 });
  }

  buildAllDivision(w, h, cx) {
    const panelW = contentFrame(w).cw;
    const { x: ix, innerW } = contentFrame(w);
    const awards = this.ceremony.awards || {};
    addPanel(this, cx - panelW / 2, 63, panelW, 31, {
      depth: 2,
      fill: 0x15112b,
      accentColor: TOURNAMENT_PALETTE.gold,
      strokeColor: TOURNAMENT_PALETTE.wallLight
    });
    this.addRevealText(cx, 78, 'ALL-DIVISION TEAMS', 17, TOURNAMENT_COLORS[1], { origin: 0.5, depth: 5 });
    const panelY = 100;
    const panelH = Math.min(h - 176, 440);
    addPanel(this, cx - panelW / 2, panelY, panelW, panelH, {
      depth: 2,
      fill: 0x15112b,
      accentColor: TOURNAMENT_PALETTE.gold,
      strokeColor: TOURNAMENT_PALETTE.wallLight
    });
    const drawTeam = (list, label, startY, accent) => {
      this.addRevealText(ix + 10, startY, label, 10, accent, { depth: 5 });
      const players = Array.isArray(list) ? list : [];
      if (!players.length) {
        this.addRevealText(ix + 12, startY + 23, 'No eligible players yet.', 8, COLORS.muted, { depth: 5 });
        return startY + 45;
      }
      players.slice(0, 5).forEach((player, index) => {
        const rowY = startY + 22 + index * 34;
        this.addRevealText(ix + 12, rowY, `${index + 1}. ${player.pos} · ${player.name} · ${player.team}`, 8, COLORS.cream, {
          depth: 5,
          wrap: innerW - 24,
          regular: true
        });
        this.addRevealText(ix + 28, rowY + 14, scoreLine(player), 7, COLORS.muted, { depth: 5, regular: true });
      });
      return startY + 22 + 5 * 34 + 6;
    };
    const firstEnd = drawTeam(awards.allDivisionFirst || awards.allDivision, 'FIRST TEAM', panelY + 13, TOURNAMENT_COLORS[1]);
    drawTeam(awards.allDivisionSecond || [], 'SECOND TEAM', firstEnd + 2, TOURNAMENT_COLORS[1]);
  }

  buildBanner(w, h, cx) {
    const ceremony = this.ceremony;
    const panelW = contentFrame(w).cw;
    const champion = ceremony.champion || {};
    const colors = champion.colors || ['#c8102e', '#ffd43b'];
    const primary = parseInt(String(colors[0]).replace('#', ''), 16) || C.orange;
    const secondary = parseInt(String(colors[1]).replace('#', ''), 16) || C.gold;
    addPanel(this, cx - panelW / 2, 63, panelW, 54, {
      depth: 3,
      fill: 0x15112b,
      accentColor: TOURNAMENT_PALETTE.gold,
      strokeColor: TOURNAMENT_PALETTE.wallLight
    });
    const bannerTitle = this.addRevealText(cx, 78, 'CHAMPIONSHIP BANNER PRESENTATION', 13, TOURNAMENT_COLORS[1], { origin: 0.5, depth: 5 });
    if (bannerTitle.width > panelW - 24) bannerTitle.setScale((panelW - 24) / bannerTitle.width);
    const championName = this.addRevealText(cx, 101, champion.name || 'DIVISION CHAMPIONS', 10, COLORS.cream, { origin: 0.5, depth: 5 });
    if (championName.width > panelW - 24) championName.setScale((panelW - 24) / championName.width);

    const bannerW = Math.min(210, panelW - 72);
    const bannerH = Math.min(286, h - 260);
    const x = cx - bannerW / 2;
    const y = 132;
    const banner = this.add.graphics().setDepth(4);
    banner.fillStyle(primary, 1);
    banner.beginPath();
    banner.moveTo(x, y);
    banner.lineTo(x + bannerW, y);
    banner.lineTo(x + bannerW, y + bannerH - 28);
    banner.lineTo(x + bannerW * 0.7, y + bannerH);
    banner.lineTo(cx, y + bannerH - 20);
    banner.lineTo(x + bannerW * 0.3, y + bannerH);
    banner.lineTo(x, y + bannerH - 28);
    banner.closePath();
    banner.fillPath();
    banner.lineStyle(3, TOURNAMENT_PALETTE.gold, 1);
    banner.strokePath();
    banner.fillStyle(secondary, 1);
    banner.fillRect(x + 8, y + 9, bannerW - 16, 5);
    this.revealItems.push(banner);

    const trophy = this.add.image(cx, y + 78, 'icon-trophy').setDisplaySize(42, 42).setDepth(6);
    this.revealItems.push(trophy);
    this.addRevealText(cx, y + 127, `${DIVISION_INFO[ceremony.division] ? DIVISION_INFO[ceremony.division].short : 'COLLEGE'} CHAMPIONS`, 10, TOURNAMENT_COLORS[1], {
      origin: 0.5,
      depth: 6,
      wrap: bannerW - 22
    });
    this.addRevealText(cx, y + 161, champion.name || 'CHAMPION', 14, COLORS.cream, {
      origin: 0.5,
      depth: 6,
      wrap: bannerW - 22
    });
    this.addRevealText(cx, y + 196, `SEASON ${ceremony.season}`, 9, COLORS.cream, { origin: 0.5, depth: 6 });
    addPanel(this, cx - bannerW / 2, y + bannerH + 8, bannerW, 26, {
      depth: 3,
      fill: 0x15112b,
      accentColor: TOURNAMENT_PALETTE.gold,
      strokeColor: TOURNAMENT_PALETTE.wallLight
    });
    this.addRevealText(cx, y + bannerH + 18, 'RETIRED TO THE RECORD BOOK', 9, TOURNAMENT_COLORS[1], { origin: 0.5, depth: 5 });
  }

  buildNavigation(w, h) {
    const cx = w / 2;
    const buttonY = h - 47;
    if (this.page > 0) {
      makeButton(this, cx - 74, buttonY, '‹ BACK', () => this.backPage(), 'ghost', {
        size: 10,
        padX: 13,
        padY: 7,
        depth: 10
      });
    }
    const last = this.page === 2;
    makeButton(this, this.page > 0 ? cx + 74 : cx, buttonY, last ? 'CONTINUE ›' : 'NEXT ›', () => this.advance(), 'green', {
      size: 12,
      padX: 19,
      padY: 8,
      depth: 10
    });
    makeText(
      this,
      cx,
      h - 70,
      IS_TOUCH ? 'TAP NEXT TO CONTINUE' : 'ARROWS / ENTER TO NAVIGATE · ESC TO CONTINUE',
      7,
      TOURNAMENT_COLORS[1],
      { origin: 0.5, depth: 5 }
    );
  }

  advance() {
    if (this.page >= 2) {
      this.finishCeremony();
      return;
    }
    this.scene.restart({ mode: this.mode, page: this.page + 1 });
  }

  backPage() {
    if (this.page <= 0) return;
    this.scene.restart({ mode: this.mode, page: this.page - 1 });
  }

  finishCeremony() {
    const save = loadSave();
    const career = save[this.mode];
    if (career) {
      career.awardsCeremonyPending = false;
      career.awardsCeremony = null;
      career.updatedAt = Date.now();
    }
    saveState(save);
    unlockAudio();
    haptic('tick');
    sfx('click');
    this.scene.start(this.mode === 'coach' ? 'Coach' : 'CareerDecision', { tab: 'season', view: 'decision' });
  }
}
