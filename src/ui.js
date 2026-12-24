// Shared look and small interface helpers used by every scene.

export const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
export const RENDER_SCALE =
  typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
    ? Math.min(3, Math.max(1, window.devicePixelRatio))
    : 1;
export const TEXT_RESOLUTION = RENDER_SCALE;

// Decided once: a device with a coarse pointer gets touch wording, a computer
// gets keyboard wording.
export const IS_TOUCH =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(any-pointer: coarse)').matches;

export const COLORS = {
  ink: '#081127',
  cream: '#e9eef7',
  white: '#f5f7fb',
  orange: '#f27624',
  gold: '#ffc94a',
  red: '#ef626b',
  green: '#6bc987',
  navy: '#081127',
  muted: '#a3b3cc',
  sky: '#83b7ff',
  dim: '#c4ccda'
};

// A compact 16-bit sports palette shared by every screen and sprite frame.
export const C = {
  navy: 0x081127,
  deep: 0x050b19,
  panel: 0x0d1932,
  panel2: 0x14264a,
  panel3: 0x1d3562,
  line: 0x385584,
  cream: 0xe9eef7,
  ink: 0x081127,
  orange: 0xf27624,
  gold: 0xffc94a,
  green: 0x39774e,
  red: 0xb83c4c,
  white: 0xf5f7fb,
  muted: 0x9aabc5,
  sky: 0x83b7ff,
  brown: 0xb96e31
};

export function num(hex) {
  return parseInt(String(hex).replace('#', ''), 16);
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function fmtMoney(n) {
  const v = Math.round(n || 0);
  if (v >= 1000000) return `$${(v / 1000000).toFixed(2)}M`;
  if (v >= 1000) return `$${Math.round(v / 1000)}K`;
  return `$${v}`;
}

export function fmt1(n) {
  return (Math.round((n || 0) * 10) / 10).toFixed(1);
}

export function starString(n) {
  const k = clamp(Math.round(n || 0), 0, 5);
  return '★'.repeat(k) + '☆'.repeat(5 - k);
}

export function contrastText(hex) {
  const c = String(hex).replace('#', '');
  const r = parseInt(c.slice(0, 2), 16) || 0;
  const g = parseInt(c.slice(2, 4), 16) || 0;
  const b = parseInt(c.slice(4, 6), 16) || 0;
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? COLORS.ink : '#ffffff';
}

export function makeText(scene, x, y, text, size = 14, color = COLORS.cream, opts = {}) {
  const style = {
    fontFamily: FONT,
    resolution: TEXT_RESOLUTION,
    fontSize: `${IS_TOUCH ? Math.max(9, size) : size}px`,
    fontStyle: opts.regular ? 'normal' : 'bold',
    color,
    align: opts.align || 'left'
  };
  if (opts.stroke) {
    style.stroke = opts.stroke;
    style.strokeThickness = opts.strokeThickness || 4;
  }
  if (opts.wrap) {
    style.wordWrap = { width: opts.wrap, useAdvancedWrap: true };
  }
  const t = scene.add.text(x, y, text, style);
  if (opts.originX !== undefined || opts.originY !== undefined) {
    const fallbackOrigin = opts.origin !== undefined ? opts.origin : opts.center ? 0.5 : 0;
    t.setOrigin(
      opts.originX !== undefined ? opts.originX : fallbackOrigin,
      opts.originY !== undefined ? opts.originY : fallbackOrigin
    );
  } else if (opts.origin !== undefined) t.setOrigin(opts.origin);
  else if (opts.center) t.setOrigin(0.5);
  if (opts.depth !== undefined) t.setDepth(opts.depth);
  if (opts.lineSpacing !== undefined) t.setLineSpacing(opts.lineSpacing);
  return t;
}

const BUTTON_STYLES = {
  green: { bg: '#236b43', color: '#f5f7fb', edge: 0x6bc987, shade: 0x123d2a },
  light: { bg: '#e9eef7', color: COLORS.ink, edge: 0xffffff, shade: 0xa3b3cc },
  dark: { bg: '#172747', color: '#a3b3cc', edge: 0x385584, shade: 0x081127 },
  orange: { bg: '#d95f18', color: '#fff7e8', edge: 0xffae66, shade: 0x84370f },
  red: { bg: '#a93340', color: '#fff7e8', edge: 0xef8288, shade: 0x571d2a },
  gold: { bg: '#ffc94a', color: COLORS.ink, edge: 0xffedaa, shade: 0xb96e31 },
  navy: { bg: '#0b1730', color: COLORS.cream, edge: 0x385584, shade: 0x030814 },
  ghost: { bg: '#14264a', color: COLORS.cream, edge: 0x5273a5, shade: 0x081127 }
};

// Text stays the interactive object so touch, mouse and keyboard-driven scene actions agree.
export function makeButton(scene, x, y, label, onClick, variant = 'green', opts = {}) {
  const s = BUTTON_STYLES[variant] || BUTTON_STYLES.green;
  const size = Math.max(IS_TOUCH ? 10 : 1, opts.size || 17);
  const padX = opts.padX !== undefined ? opts.padX : 16;
  const padY = opts.padY !== undefined ? opts.padY : 10;
  const btn = scene.add
    .text(x, y, label, {
      fontFamily: FONT,
      resolution: TEXT_RESOLUTION,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color: s.color,
      backgroundColor: s.bg,
      padding: { x: padX, y: padY },
      align: 'center',
      shadow: { offsetX: 0, offsetY: 2, color: '#030814', blur: 0, stroke: false, fill: true }
    })
    .setOrigin(opts.originX !== undefined ? opts.originX : 0.5, opts.originY !== undefined ? opts.originY : 0.5)
    .setDepth(opts.depth !== undefined ? opts.depth : 10);

  if (opts.width) {
    btn.setFixedSize(opts.width, opts.height || size + padY * 2);
    btn.setAlign('center');
  }
  if (opts.disabled) {
    btn.setAlpha(0.42);
    return btn;
  }
  btn.setInteractive({ useHandCursor: true });
  btn.on('pointerdown', () => onClick());
  btn.on('pointerover', () => btn.setAlpha(0.88));
  btn.on('pointerout', () => btn.setAlpha(1));
  return btn;
}

export function addPanel(scene, x, y, w, h, opts = {}) {
  const depth = opts.depth !== undefined ? opts.depth : 1;
  scene.add
    .rectangle(x + 4, y + 5, w, h, 0x030814, 0.88)
    .setOrigin(0, 0)
    .setDepth(Math.max(0, depth - 0.2));
  const rect = scene.add
    .rectangle(x, y, w, h, opts.fill !== undefined ? opts.fill : C.panel, opts.alpha !== undefined ? opts.alpha : 0.98)
    .setOrigin(0, 0)
    .setDepth(depth);
  if (opts.stroke !== false) {
    rect.setStrokeStyle(opts.strokeWidth || 2, opts.strokeColor !== undefined ? opts.strokeColor : C.line, 1);
  }
  const trim = scene.add.graphics().setDepth(depth + 0.05);
  const accent = opts.accentColor !== undefined ? opts.accentColor : C.gold;
  trim.fillStyle(accent, 0.92);
  trim.fillRect(x + 2, y + 2, Math.min(68, Math.max(8, w - 4)), 3);
  trim.fillRect(x + 2, y + 7, 2, Math.max(0, h - 15));
  trim.fillStyle(0xffffff, 0.16);
  trim.fillRect(x + 7, y + 7, Math.max(0, w - 14), 1);
  trim.fillStyle(C.deep, 0.68);
  trim.fillRect(x + 4, y + h - 5, Math.max(0, w - 8), 2);
  trim.fillRect(x + 2, y + 2, 4, 4);
  trim.fillRect(x + w - 6, y + 2, 4, 4);
  trim.fillStyle(accent, 0.92);
  trim.fillRect(x + 3, y + 3, 2, 2);
  trim.fillRect(x + w - 5, y + 3, 2, 2);
  return rect;
}

export function drawBar(scene, x, y, w, h, pct, color, opts = {}) {
  const g = scene.add.graphics().setDepth(opts.depth !== undefined ? opts.depth : 3);
  const fillW = Math.max(2, Math.round(w * clamp(pct, 0, 1)));
  g.fillStyle(opts.bg !== undefined ? opts.bg : 0x1a2f55, 1);
  g.fillRect(x, y, w, h);
  g.fillStyle(color, 1);
  g.fillRect(x, y, fillW, h);
  g.fillStyle(0xffffff, 0.2);
  g.fillRect(x + 1, y + 1, Math.max(0, fillW - 2), 1);
  const segments = Math.min(20, Math.max(5, Math.floor(w / 18)));
  g.fillStyle(C.deep, 0.48);
  for (let i = 1; i < segments; i++) {
    const sx = x + Math.round((w * i) / segments);
    g.fillRect(sx, y + 1, 1, Math.max(0, h - 2));
  }
  g.lineStyle(1, C.line, 0.9);
  g.strokeRect(x, y, w, h);
  return g;
}

export function contentFrame(w) {
  const cw = Math.min(w, Math.max(600, Math.floor(w * 0.84)));
  const cx = (w - cw) / 2;
  return { cw, cx, x: cx + 16, right: cx + cw - 16, innerW: cw - 32 };
}

/// Fits a logical layout of at least 350 x 650 into the physical panel by
/// zooming the camera out on short or narrow screens. Returns logical size.
export function setupViewport(scene) {
  const gs = scene.scale.gameSize;
  const width = gs.width / RENDER_SCALE;
  const height = gs.height / RENDER_SCALE;
  scene.cameras.resize(gs.width, gs.height);
  const zoom = Math.min(1, height / 650, width / 350);
  const cam = scene.cameras.main;
  cam.setZoom(zoom * RENDER_SCALE);
  cam.setScroll(
    (width / 2) * (1 / zoom - RENDER_SCALE),
    (height / 2) * (1 / zoom - RENDER_SCALE)
  );
  return { w: width / zoom, h: height / zoom, zoom };
}

export function addTopBar(scene, w, title, opts = {}) {
  const depth = opts.depth !== undefined ? opts.depth : 30;
  const bar = scene.add.rectangle(0, 0, w, 54, 0x0a142a, 0.95).setOrigin(0, 0).setDepth(depth);
  let back = null;
  if (opts.onBack) {
    back = makeButton(scene, 12, 27, '‹ BACK', opts.onBack, 'ghost', {
      size: 12,
      padX: 9,
      padY: 7,
      depth: depth + 1
    });
    back.setOrigin(0, 0.5);
  }
  const titleText = makeText(scene, w / 2, 27, title, 16, COLORS.cream, { origin: 0.5, depth: depth + 1 });
  const right = makeText(scene, w - 12, 27, opts.right || '', 12, COLORS.gold, { origin: 1, depth: depth + 1 });
  return { bar, back, title: titleText, right, depth };
}

export function layoutTopBar(tb, w) {
  if (!tb) return;
  if (tb.bar.setSize) tb.bar.setSize(w, 54);
  tb.title.setX(w / 2);
  tb.right.setX(w - 12);
  if (tb.back) tb.back.setX(12);
}

/// A grid of tab buttons, up to four per row. Returns the height used.
export function buildTabs(scene, tabs, active, y, w, onSelect, depth = 12, accentColor = C.orange) {
  const { cx, cw } = contentFrame(w);
  const perRow = cw >= 860 ? Math.min(7, tabs.length) : 4;
  const gap = 6;
  const btnW = (cw - gap * (perRow + 1)) / perRow;
  const btnH = 32;
  tabs.forEach((tab, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const x = cx + gap + col * (btnW + gap);
    const ty = y + row * (btnH + gap);
    const isActive = tab.key === active;
    scene.add
      .rectangle(x + 2, ty + 3, btnW, btnH, 0x030814, 0.84)
      .setOrigin(0, 0)
      .setDepth(depth - 0.2);
    const rect = scene.add
      .rectangle(x, ty, btnW, btnH, isActive ? accentColor : C.panel2, 1)
      .setOrigin(0, 0)
      .setDepth(depth)
      .setStrokeStyle(2, isActive ? C.gold : C.line, 1);
    if (isActive) {
      const edge = scene.add.graphics().setDepth(depth + 0.1);
      edge.fillStyle(C.cream, 0.65);
      edge.fillRect(x + 3, ty + 3, Math.max(0, btnW - 6), 1);
      edge.fillStyle(0x9b3f12, 0.9);
      edge.fillRect(x + 3, ty + btnH - 4, Math.max(0, btnW - 6), 2);
    }
    rect.setInteractive({ useHandCursor: true });
    rect.on('pointerdown', () => onSelect(tab.key));
    const activeHex = `#${accentColor.toString(16).padStart(6, '0')}`;
    makeText(scene, x + btnW / 2, ty + btnH / 2, tab.label, cw >= 860 ? 10 : 11, isActive ? contrastText(activeHex) : COLORS.cream, {
      origin: 0.5,
      depth: depth + 1
    });
  });
  const rows = Math.ceil(tabs.length / perRow);
  return rows * (btnH + gap);
}

export function makeChip(scene, x, y, w, h, label, active, onClick, opts = {}) {
  const depth = opts.depth !== undefined ? opts.depth : 8;
  const fill = active
    ? opts.activeFill !== undefined
      ? opts.activeFill
      : C.orange
    : opts.fill !== undefined
      ? opts.fill
      : C.panel2;
  const rect = scene.add
    .rectangle(x, y, w, h, fill, 1)
    .setOrigin(0, 0)
    .setDepth(depth)
    .setStrokeStyle(2, active ? C.gold : C.line, 1);
  if (onClick) {
    rect.setInteractive({ useHandCursor: true });
    rect.on('pointerdown', () => onClick());
  }
  const t = makeText(scene, x + w / 2, y + h / 2, label, opts.size || 13, active ? COLORS.ink : COLORS.cream, {
    origin: 0.5,
    depth: depth + 1
  });
  return { rect, label: t };
}

export function addModal(scene, { title, body, buttonLabel, onButton, w, h, depth = 60, buttonVariant = 'green' }) {
  const shade = scene.add.rectangle(0, 0, w, h, 0x050a16, 0.82).setOrigin(0, 0).setDepth(depth);
  shade.setInteractive();
  const pw = Math.min(w - 28, 480);
  const ph = Math.min(h - 80, 560);
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  addPanel(scene, px, py, pw, ph, { depth: depth + 1, strokeColor: C.gold, alpha: 0.98 });
  makeText(scene, w / 2, py + 26, title, 18, COLORS.gold, { origin: 0.5, depth: depth + 2 });
  const text = makeText(scene, w / 2, py + 54, body, 12, COLORS.cream, {
    origin: 0.5,
    align: 'center',
    wrap: pw - 40,
    depth: depth + 2,
    lineSpacing: 3
  });
  text.setOrigin(0.5, 0);
  const btn = makeButton(scene, w / 2, py + ph - 36, buttonLabel, onButton, buttonVariant, {
    size: 15,
    padX: 18,
    padY: 10,
    depth: depth + 3
  });
  return { shade, title: text, button: btn };
}

/// Restart the scene (keeping its data) when the panel changes shape.
export function bindResizeRestart(scene, getData) {
  let timer = null;
  const onResize = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!scene.scene.isActive()) return;
      const data = typeof getData === 'function' ? getData() : getData;
      scene.scene.restart(data || {});
    }, 220);
  };
  scene.scale.on('resize', onResize);
  scene.events.once('shutdown', () => {
    clearTimeout(timer);
    scene.scale.off('resize', onResize);
  });
}

export function readNumber(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? value : fallback;
  } catch (e) {
    return fallback;
  }
}

export function writeNumber(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (e) {
    // ignore
  }
}

export function readFlag(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === '1';
  } catch (e) {
    return fallback;
  }
}

export function writeFlag(key, value) {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch (e) {
    // ignore
  }
}
