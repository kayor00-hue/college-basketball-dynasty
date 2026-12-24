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

function portraitCanvas(look, colors) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 112;
  const g = c.getContext('2d');
  const skin = SKINS[look.skin % SKINS.length] || SKINS[0];
  const hairColor = look.skin === 3 ? '#120c08' : '#241509';
  const primary = colors[0] || '#e8792b';
  const secondary = colors[1] || '#f3e3c8';
  const style = look.hair % 5;

  // hair
  if (style === 0) {
    px(g, 8, 1, 8, 2, hairColor);
    px(g, 7, 3, 2, 2, hairColor);
    px(g, 15, 3, 2, 2, hairColor);
  } else if (style === 1) {
    px(g, 7, 0, 10, 4, hairColor);
    px(g, 7, 4, 1, 2, hairColor);
    px(g, 16, 4, 1, 2, hairColor);
  } else if (style === 2) {
    px(g, 8, 0, 8, 1, hairColor);
    px(g, 6, 1, 12, 3, hairColor);
    px(g, 6, 3, 2, 3, hairColor);
    px(g, 16, 3, 2, 3, hairColor);
  } else if (style === 4) {
    px(g, 8, 1, 8, 2, hairColor);
    px(g, 6, 3, 2, 9, hairColor);
    px(g, 16, 3, 2, 9, hairColor);
  }

  // head
  px(g, 8, 3, 8, 7, skin);
  px(g, 7, 5, 1, 3, skin);
  px(g, 16, 5, 1, 3, skin);

  if (style === 3) {
    px(g, 7, 4, 10, 1, secondary);
  }
  if (style !== 1) {
    px(g, 8, 2, 8, 1, hairColor);
  }

  // face
  px(g, 9, 5, 2, 1, hairColor);
  px(g, 13, 5, 2, 1, hairColor);
  px(g, 10, 6, 1, 1, '#161616');
  px(g, 13, 6, 1, 1, '#161616');
  px(g, 11, 8, 2, 1, '#5e3b20');

  // neck
  px(g, 10, 10, 4, 2, skin);

  // arms
  px(g, 4, 13, 2, 6, skin);
  px(g, 18, 13, 2, 6, skin);

  // jersey
  px(g, 6, 12, 12, 9, primary);
  px(g, 5, 12, 1, 3, primary);
  px(g, 18, 12, 1, 3, primary);
  px(g, 6, 12, 1, 9, secondary);
  px(g, 17, 12, 1, 9, secondary);
  px(g, 6, 20, 12, 1, secondary);

  // number on chest
  g.fillStyle = contrastText(primary);
  g.font = 'bold 17px "Courier New", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(look.num !== undefined ? look.num : 23), 48, 66);

  // shorts
  px(g, 6, 21, 12, 3, secondary);
  px(g, 6, 21, 12, 1, primary);

  // legs and shoes
  px(g, 7, 24, 3, 2, skin);
  px(g, 14, 24, 3, 2, skin);
  px(g, 6, 26, 4, 2, '#161616');
  px(g, 14, 26, 4, 2, '#161616');
  px(g, 6, 27, 4, 1, '#f5f5f5');
  px(g, 14, 27, 4, 1, '#f5f5f5');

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
  g.font = 'bold 15px "Courier New", monospace';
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

// A title-screen point guard, built on a chunky 16x24 pixel grid.
function playerCanvas() {
  const P = 4;
  const cols = 16;
  const rows = 24;
  const c = document.createElement('canvas');
  c.width = cols * P;
  c.height = rows * P;
  const g = c.getContext('2d');

  const block = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x * P, y * P, w * P, h * P);
  };

  const outline = '#100d12';
  const hair = '#241509';
  const skin = '#8a5a34';
  const skinLight = '#c58a5b';
  const jersey = '#f2f2f2';
  const jerseyShade = '#b9c8dc';
  const trim = '#f27624';
  const shorts = '#e5eaf2';
  const shoe = '#111a2b';

  block(3, 23, 10, 1, '#51301e');

  // Head, hairline, ears and a face with readable dark pixel features.
  block(5, 1, 6, 1, outline);
  block(4, 2, 8, 1, outline);
  block(4, 3, 1, 4, outline);
  block(11, 3, 1, 4, outline);
  block(5, 2, 6, 1, hair);
  block(5, 3, 6, 4, skin);
  block(5, 3, 2, 1, skinLight);
  block(4, 4, 1, 2, skinLight);
  block(11, 4, 1, 2, skinLight);
  block(6, 5, 1, 1, outline);
  block(9, 5, 1, 1, outline);
  block(7, 7, 3, 1, '#5e3b20');
  block(7, 8, 2, 1, skin);

  // Broad shoulders, outlined jersey, contrast piping and a small chest number.
  block(3, 9, 10, 9, outline);
  block(4, 9, 8, 8, jersey);
  block(4, 9, 2, 2, jerseyShade);
  block(10, 9, 2, 2, jerseyShade);
  block(4, 10, 1, 7, trim);
  block(11, 10, 1, 7, trim);
  block(7, 9, 2, 2, trim);
  block(7, 11, 2, 5, '#19345a');
  block(5, 16, 6, 1, trim);
  g.fillStyle = '#ffffff';
  g.font = 'bold 13px "Courier New", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('23', 32, 53);

  // Arms, wrist tape and the ball tucked in on the left side.
  block(2, 10, 2, 6, skin);
  block(2, 10, 1, 2, skinLight);
  block(12, 10, 2, 6, skin);
  block(13, 10, 1, 2, skinLight);
  block(2, 15, 2, 1, '#f3e3c8');
  block(12, 15, 2, 1, '#f3e3c8');
  block(0, 12, 3, 3, '#21140d');
  block(1, 12, 2, 2, trim);
  block(1, 12, 1, 1, '#ffad55');
  block(2, 12, 1, 2, '#21140d');

  // Shorts, long socks and high-top shoes.
  block(4, 17, 8, 1, outline);
  block(5, 18, 6, 3, shorts);
  block(5, 18, 2, 1, trim);
  block(9, 18, 2, 1, trim);
  block(5, 21, 2, 2, skin);
  block(9, 21, 2, 2, skin);
  block(4, 22, 4, 1, outline);
  block(9, 22, 4, 1, outline);
  block(4, 22, 3, 1, '#f3e3c8');
  block(10, 22, 3, 1, '#f3e3c8');
  block(5, 23, 3, 1, trim);
  block(10, 23, 3, 1, trim);

  return c;
}
