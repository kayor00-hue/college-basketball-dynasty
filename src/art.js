// All of the game's artwork is drawn in code: pixel-art portraits, team
// badges and the ball are painted onto canvases and registered as textures.

import { SKINS } from './engine/model.js';
import { contrastText } from './ui.js';

export function buildTextures(scene) {
  if (!scene.textures.exists('ball')) {
    scene.textures.addCanvas('ball', ballCanvas());
  }
  if (!scene.textures.exists('player')) {
    scene.textures.addCanvas('player', playerCanvas());
  }
}

// ---------------------------------------------------------------- portraits

export function portraitKey(look, teamId) {
  return `portrait-${teamId}-${look.skin}-${look.hair}-${look.num !== undefined ? look.num : 23}`;
}

export function ensurePortrait(scene, look, colors, teamId) {
  const key = portraitKey(look, teamId);
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, portraitCanvas(look, colors));
  }
  return key;
}

export function ensureCoachPortrait(scene, team) {
  const key = `coach-${team.id}`;
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, coachCanvas(team.colors));
  }
  return key;
}

function px(g, x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x * 4, y * 4, w * 4, h * 4);
}

function portraitCanvas(look = {}, colors = []) {
  const cell = 4;
  const c = document.createElement('canvas');
  c.width = 28 * cell;
  c.height = 36 * cell;
  const g = c.getContext('2d');
  const skinIndex = Math.abs(look.skin || 0) % SKINS.length;
  const skin = SKINS[skinIndex];
  const skinLight = ['#ffe4bf', '#f4cfaa', '#e6b27b', '#d89b67', '#c98550', '#9b6a43'][skinIndex];
  const skinShade = ['#d4a67c', '#bf8757', '#9b5e35', '#804a2a', '#623b22', '#42291a'][skinIndex];
  const hairColors = ['#17131a', '#332116', '#4a3020', '#6a452b', '#9b7146'];
  const style = Math.abs(look.hair || 0) % 5;
  const seed = Math.abs(look.num || 23);
  const hairColor = hairColors[(seed + style * 2) % hairColors.length];
  const outline = '#10131c';
  const primary = colors[0] || '#d95f18';
  const secondary = colors[1] || '#f3e3c8';
  const jerseyShadow = '#14243c';
  const block = (x, y, w, h, color) => px(g, x, y, w, h, color);

  // Shoulders and jersey silhouette, built as broad, readable pixel clusters.
  block(4, 21, 20, 13, outline);
  block(5, 22, 18, 11, jerseyShadow);
  block(6, 22, 16, 11, primary);
  block(4, 24, 3, 8, primary);
  block(21, 24, 3, 8, primary);
  block(7, 22, 2, 10, secondary);
  block(19, 22, 2, 10, secondary);
  block(9, 22, 10, 2, secondary);
  block(9, 31, 10, 2, secondary);
  block(12, 23, 4, 2, jerseyShadow);
  block(13, 25, 2, 6, secondary);
  block(5, 31, 18, 3, jerseyShadow);

  // Neck and ears sit inside the dark one-pixel outline.
  block(11, 17, 6, 6, outline);
  block(12, 18, 4, 5, skinShade);
  block(12, 18, 2, 3, skin);
  block(9, 10, 2, 5, outline);
  block(18, 10, 2, 5, outline);
  block(10, 10, 9, 9, outline);
  block(11, 8, 7, 11, skinShade);
  block(10, 10, 1, 5, skinShade);
  block(18, 10, 1, 5, skinShade);
  block(11, 9, 7, 9, skin);
  block(11, 9, 3, 3, skinLight);
  block(11, 13, 2, 3, skinLight);
  block(17, 13, 1, 3, skinShade);

  // Haircuts have different silhouettes rather than a recolored identical head.
  if (style === 0) {
    block(10, 7, 9, 3, outline);
    block(11, 7, 7, 2, hairColor);
    block(10, 9, 1, 3, hairColor);
    block(18, 9, 1, 2, hairColor);
  } else if (style === 1) {
    block(10, 5, 10, 5, outline);
    block(11, 6, 8, 3, hairColor);
    block(10, 9, 1, 2, hairColor);
    block(19, 9, 1, 2, hairColor);
  } else if (style === 2) {
    block(9, 7, 12, 4, outline);
    block(10, 6, 3, 3, hairColor);
    block(14, 5, 3, 4, hairColor);
    block(18, 6, 3, 3, hairColor);
    block(9, 9, 2, 3, hairColor);
    block(19, 9, 2, 3, hairColor);
  } else if (style === 3) {
    block(10, 8, 9, 2, outline);
    block(11, 8, 7, 1, hairColor);
    block(10, 10, 1, 2, hairColor);
    block(18, 10, 1, 2, hairColor);
    block(10, 11, 9, 2, secondary);
    block(11, 11, 7, 1, primary);
  } else {
    block(10, 7, 9, 3, outline);
    block(11, 7, 7, 2, hairColor);
    block(10, 9, 1, 9, hairColor);
    block(18, 9, 1, 9, hairColor);
    block(9, 14, 2, 4, outline);
    block(18, 14, 2, 4, outline);
  }

  // Facial features: brows, eyes with highlights, nose, smile and seeded detail.
  block(12, 12, 2, 1, hairColor);
  block(16, 12, 2, 1, hairColor);
  block(12, 13, 1, 1, '#f8f2e8');
  block(16, 13, 1, 1, '#f8f2e8');
  block(13, 13, 1, 1, outline);
  block(17, 13, 1, 1, outline);
  block(14, 14, 2, 2, skinLight);
  block(14, 16, 3, 1, skinShade);
  if (seed % 3 === 0) {
    block(13, 17, 4, 1, hairColor);
    block(14, 16, 2, 2, hairColor);
  } else if (seed % 3 === 1) {
    block(12, 16, 1, 1, skinShade);
    block(17, 16, 1, 1, skinShade);
  }
  block(8, 12, 2, 3, skin);
  block(19, 12, 2, 3, skinShade);
  block(9, 12, 1, 2, skinLight);

  // Team-color trim and a crisp jersey number personalize every portrait.
  block(8, 23, 2, 2, '#fff0ce');
  block(18, 23, 2, 2, '#fff0ce');
  block(10, 25, 2, 1, secondary);
  block(16, 25, 2, 1, secondary);
  g.fillStyle = contrastText(primary);
  g.font = 'bold 19px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(seed), 56, 111, 40);
  block(6, 33, 7, 2, outline);
  block(15, 33, 7, 2, outline);
  block(7, 33, 5, 1, secondary);
  block(16, 33, 5, 1, secondary);
  return c;
}

function coachCanvas(colors) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 112;
  const g = c.getContext('2d');
  const primary = colors[0] || '#1d4e89';
  const secondary = colors[1] || '#ffd43b';
  const skin = '#d9a066';
  const hair = '#3b2a1a';

  px(g, 8, 1, 8, 2, hair);
  px(g, 7, 3, 2, 2, hair);
  px(g, 15, 3, 2, 2, hair);
  px(g, 8, 3, 8, 7, skin);
  px(g, 7, 5, 1, 3, skin);
  px(g, 16, 5, 1, 3, skin);
  px(g, 9, 5, 2, 1, hair);
  px(g, 13, 5, 2, 1, hair);
  px(g, 10, 6, 1, 1, '#161616');
  px(g, 13, 6, 1, 1, '#161616');
  px(g, 11, 8, 2, 1, '#5e3b20');
  px(g, 10, 10, 4, 2, skin);

  // suit
  px(g, 5, 12, 14, 10, '#1b2436');
  px(g, 4, 13, 1, 7, '#1b2436');
  px(g, 19, 13, 1, 7, '#1b2436');
  px(g, 10, 12, 4, 2, '#f3e3c8');
  px(g, 11, 14, 2, 7, secondary);
  px(g, 10, 12, 1, 3, primary);
  px(g, 13, 12, 1, 3, primary);
  px(g, 4, 20, 2, 1, skin);
  px(g, 18, 20, 2, 1, skin);

  px(g, 6, 22, 12, 3, '#1b2436');
  px(g, 7, 25, 3, 2, '#1b2436');
  px(g, 14, 25, 3, 2, '#1b2436');
  px(g, 6, 27, 4, 1, '#161616');
  px(g, 14, 27, 4, 1, '#161616');
  return c;
}

// ---------------------------------------------------------------- team badge

export function ensureBadge(scene, team) {
  const key = `badge-${team.id}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const c1 = team.colors[0];
  const c2 = team.colors[1];
  const rows = [8, 12, 14, 16, 16, 16, 14, 12, 10, 8];
  rows.forEach((count, row) => {
    const x = (16 - count) / 2;
    g.fillStyle = '#080f22';
    g.fillRect(x * 4, (row + 2) * 4, count * 4, 4);
  });
  rows.forEach((count, row) => {
    const inset = count >= 10 ? 1 : 1;
    const x = (16 - count) / 2 + inset;
    const inside = count - inset * 2;
    g.fillStyle = c2;
    g.fillRect(x * 4, (row + 2) * 4, inside * 4, 4);
    if (inside > 4) {
      g.fillStyle = c1;
      g.fillRect((x + 1) * 4, (row + 2) * 4, (inside - 2) * 4, 4);
    }
  });
  g.fillStyle = '#080f22';
  g.fillRect(10, 27, 44, 16);
  g.fillStyle = c2;
  g.fillRect(12, 29, 40, 12);
  g.fillStyle = contrastText(c2);
  g.font = 'bold 15px Arial, Helvetica, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(team.short, 32, 35, 36);
  g.fillStyle = c1;
  g.fillRect(24, 49, 16, 4);

  scene.textures.addCanvas(key, c);
  return key;
}

export function addBadge(scene, x, y, team, size = 44, depth = 5) {
  const key = ensureBadge(scene, team);
  return scene.add.image(x, y, key).setDisplaySize(size, size).setDepth(depth);
}

// ---------------------------------------------------------------- ball / menu player

function ballCanvas() {
  const cell = 3;
  const grid = 16;
  const c = document.createElement('canvas');
  c.width = c.height = cell * grid;
  const g = c.getContext('2d');
  const center = (grid - 1) / 2;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const d = Math.hypot(x - center, y - center);
      if (d > 7.2) continue;
      g.fillStyle = d > 6.05 ? '#21140d' : '#e87522';
      g.fillRect(x * cell, y * cell, cell, cell);
      if (d < 4.5 && x < 6 && y < 6 && (x + y) % 3 === 0) {
        g.fillStyle = '#ffad55';
        g.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }
  g.fillStyle = '#21140d';
  for (let y = 1; y < 15; y++) {
    if (Math.hypot(7.5 - center, y - center) < 6.2) g.fillRect(7 * cell, y * cell, cell, cell);
  }
  for (let x = 1; x < 15; x++) {
    if (Math.hypot(x - center, 7.5 - center) < 6.2) g.fillRect(x * cell, 7 * cell, cell, cell);
  }
  for (let y = 2; y < 14; y++) {
    const edge = Math.round(Math.sqrt(Math.max(0, 36 - (y - center) ** 2)));
    const left = Math.round(center - edge);
    const right = Math.round(center + edge);
    if (left > 0 && y > center - 5 && y < center + 5) g.fillRect(left * cell, y * cell, cell, cell);
    if (right < grid - 1 && y > center - 5 && y < center + 5) g.fillRect(right * cell, y * cell, cell, cell);
  }
  return c;
}

// Default athlete portrait used before a career has a saved player identity.
function playerCanvas() {
  return portraitCanvas({ skin: 2, hair: 2, num: 23 }, ['#d95f18', '#f3e3c8']);
}
