// Shared record-book tab rendering for both career hubs.

import { addPanel, contentFrame, makeButton, makeChip, makeText, COLORS, C } from './ui.js';
import { careerRecordLeaders, ensureRecordBook } from './engine/records.js';
import { DIVISION_INFO } from './engine/model.js';

const SINGLE_STATS = [
  ['pts', 'POINTS'],
  ['reb', 'REBOUNDS'],
  ['ast', 'ASSISTS'],
  ['stl', 'STEALS'],
  ['blk', 'BLOCKS']
];

const CAREER_STATS = [
  ['pts', 'CAREER POINTS'],
  ['reb', 'CAREER REBOUNDS'],
  ['ast', 'CAREER ASSISTS']
];

function colorValue(value) {
  const parsed = parseInt(String(value || '').replace('#', ''), 16);
  return Number.isFinite(parsed) ? parsed : C.orange;
}

export function buildRecordBook(scene, w, h, top, save, section, page, onNavigate) {
  const { cx, x: ix, innerW } = contentFrame(w);
  const panelW = contentFrame(w).cw;
  const book = ensureRecordBook(save);
  const tabY = top;
  const gap = 8;
  const halfW = (panelW - gap) / 2;
  makeChip(scene, cx, tabY, halfW, 32, 'STAT RECORDS', section === 'records', () => onNavigate('records', 0), {
    size: 10,
    depth: 5,
    activeFill: C.orange
  });
  makeChip(scene, cx + halfW + gap, tabY, halfW, 32, 'CHAMPIONS & BANNERS', section === 'banners', () => onNavigate('banners', 0), {
    size: 9,
    depth: 5,
    activeFill: C.orange
  });
  let y = tabY + 42;

  if (section !== 'banners') {
    const singleH = 34 + SINGLE_STATS.length * 29;
    addPanel(scene, cx, y, panelW, singleH, { depth: 2, accentColor: C.gold });
    makeText(scene, ix + 8, y + 9, 'SINGLE-GAME RECORDS', 10, COLORS.gold, { depth: 4 });
    SINGLE_STATS.forEach(([stat, label], index) => {
      const rowY = y + 30 + index * 29;
      const record = book.singleGame[stat];
      if (record) {
        makeText(scene, ix + 8, rowY, `${label} · ${record.value}`, 8, COLORS.cream, { depth: 4 });
        makeText(scene, ix + innerW - 6, rowY, `${record.name} · ${record.team}`, 8, COLORS.gold, {
          origin: 1,
          depth: 4
        });
        makeText(scene, ix + 8, rowY + 12, `${DIVISION_INFO[record.division] ? DIVISION_INFO[record.division].short : 'COLLEGE'} · YEAR ${record.season} · ${record.stage}`, 7, COLORS.muted, {
          depth: 4
        });
      } else {
        makeText(scene, ix + 8, rowY + 3, `${label} · —`, 8, COLORS.muted, { depth: 4 });
      }
    });
    y += singleH + 10;

    const careerH = 34 + CAREER_STATS.length * 31;
    addPanel(scene, cx, y, panelW, careerH, { depth: 2, accentColor: C.sky });
    makeText(scene, ix + 8, y + 9, 'CAREER TOTAL RECORDS', 10, COLORS.sky, { depth: 4 });
    CAREER_STATS.forEach(([stat, label], index) => {
      const rowY = y + 31 + index * 31;
      const leader = careerRecordLeaders(save, stat)[0];
      if (leader) {
        makeText(scene, ix + 8, rowY, `${label} · ${leader.stats[stat]}`, 8, COLORS.cream, { depth: 4 });
        makeText(scene, ix + innerW - 6, rowY, `${leader.name} · ${leader.team}`, 8, COLORS.gold, {
          origin: 1,
          depth: 4
        });
      } else {
        makeText(scene, ix + 8, rowY, `${label} · —`, 8, COLORS.muted, { depth: 4 });
      }
    });
    return;
  }

  const entries = [...book.champions].reverse();
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  const currentPage = Math.max(0, Math.min(pageCount - 1, page || 0));
  const visible = entries.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  makeText(scene, cx + panelW / 2, y + 7, 'RETIRED CHAMPIONSHIP BANNERS', 10, COLORS.gold, { origin: 0.5, depth: 4 });
  y += 23;

  if (!visible.length) {
    addPanel(scene, cx, y, panelW, 114, { depth: 2, accentColor: C.gold });
    makeText(scene, cx + panelW / 2, y + 35, 'NO CHAMPIONSHIP BANNERS YET', 10, COLORS.cream, { origin: 0.5, depth: 4 });
    makeText(scene, cx + panelW / 2, y + 62, 'Win a division tournament to retire the first banner.', 8, COLORS.muted, {
      origin: 0.5,
      align: 'center',
      wrap: innerW - 28,
      depth: 4
    });
    return;
  }

  visible.forEach((entry, index) => {
    const rowY = y + index * 62;
    addPanel(scene, cx, rowY, panelW, 54, { depth: 2, accentColor: colorValue(entry.colors && entry.colors[0]) });
    const bannerX = ix + 8;
    const bannerY = rowY + 12;
    const banner = scene.add.graphics().setDepth(4);
    banner.fillStyle(colorValue(entry.colors && entry.colors[0]), 1);
    banner.fillRect(bannerX, bannerY, 48, 29);
    banner.fillStyle(colorValue(entry.colors && entry.colors[1]), 1);
    banner.fillRect(bannerX, bannerY, 48, 4);
    banner.lineStyle(1, C.gold, 1);
    banner.strokeRect(bannerX, bannerY, 48, 29);
    makeText(scene, bannerX + 24, bannerY + 16, '★', 10, COLORS.cream, { origin: 0.5, depth: 5 });

    const division = DIVISION_INFO[entry.division] ? DIVISION_INFO[entry.division].short : 'COLLEGE';
    makeText(scene, ix + 66, rowY + 10, `${division} · YEAR ${entry.season} CHAMPIONS`, 8, COLORS.gold, { depth: 4 });
    makeText(scene, ix + 66, rowY + 27, entry.champion || 'Unknown program', 10, COLORS.cream, { depth: 4, wrap: innerW - 82 });
    makeText(scene, ix + 66, rowY + 42, `${entry.short || ''} · ${entry.mode === 'player' ? 'PLAYER CAREER' : 'COACH DYNASTY'}${entry.record ? ` · ${entry.record}` : ''}`, 7, COLORS.muted, {
      depth: 4,
      wrap: innerW - 82,
      regular: true
    });
  });

  const controlsY = h - 44;
  const previousDisabled = currentPage >= pageCount - 1;
  const nextDisabled = currentPage <= 0;
  makeButton(scene, cx + 74, controlsY, 'OLDER ›', () => onNavigate('banners', currentPage + 1), previousDisabled ? 'dark' : 'ghost', {
    size: 9,
    padX: 12,
    padY: 6,
    depth: 7,
    disabled: previousDisabled
  });
  makeText(scene, cx + panelW / 2, controlsY, `${currentPage + 1} / ${pageCount}`, 8, COLORS.muted, { origin: 0.5, depth: 7 });
  makeButton(scene, cx + panelW - 74, controlsY, 'NEWER ›', () => onNavigate('banners', currentPage - 1), nextDisabled ? 'dark' : 'ghost', {
    size: 9,
    padX: 12,
    padY: 6,
    depth: 7,
    disabled: nextDisabled
  });
}
