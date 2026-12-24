// Block-built arena and hardwood graphics shared by every screen.

const C = {
  arena: 0x060d1e,
  roof: 0x101e3b,
  wall: 0x0d1932,
  wallLight: 0x1b3158,
  seatA: 0x13254a,
  seatB: 0x1c3562,
  court: 0xb96e31,
  courtLight: 0xd18a45,
  courtDark: 0x965322,
  line: 0xf3f2e9,
  orange: 0xf27624,
  gold: 0xffc94a
};

const CROWD = [0xe9eef7, 0xf27624, 0x75aef2, 0xffc94a, 0xcf5164, 0x66c98a];

export function drawArena(g, w, h, opts = {}) {
  g.clear();
  const floorTop = Math.round(h * (opts.floorTop !== undefined ? opts.floorTop : 0.3));
  const center = w / 2;

  g.fillStyle(C.arena, 1);
  g.fillRect(0, 0, w, h);
  g.fillStyle(C.wall, 1);
  g.fillRect(0, 0, w, floorTop);
  g.fillStyle(C.wallLight, 0.5);
  for (let x = 0; x < w; x += 96) g.fillRect(x, 0, 2, floorTop - 8);

  // Roof trusses and square overhead lamps.
  g.fillStyle(C.roof, 1);
  g.fillRect(0, 0, w, 8);
  g.fillStyle(0x29436b, 1);
  for (let x = -24; x < w + 24; x += 48) {
    g.fillRect(x, 8, 24, 3);
    g.fillRect(x + 20, 8, 3, 13);
    g.fillRect(x + 2, 19, 22, 2);
  }
  const lampCount = Math.max(4, Math.round(w / 120));
  for (let i = 0; i < lampCount; i++) {
    const lx = ((i + 0.5) * w) / lampCount;
    g.fillStyle(0xfff1cc, 0.95);
    g.fillRect(lx - 8, 22, 16, 4);
    g.fillStyle(C.gold, 0.7);
    g.fillRect(lx - 12, 27, 24, 2);
  }

  // Stands made from staggered seat blocks and tiny fans in school colors.
  const topPad = 32;
  const cols = Math.max(8, Math.round(w / 28));
  const rows = Math.max(2, Math.round((floorTop - topPad) / 22));
  const bw = w / cols;
  const bh = Math.max(1, (floorTop - topPad) / rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * bw;
      const y = topPad + r * bh;
      g.fillStyle((r + c) % 2 === 0 ? C.seatA : C.seatB, 1);
      g.fillRect(x + 1, y + 1, Math.max(1, bw - 2), Math.max(1, bh - 2));
      const seed = (r * 37 + c * 19 + (c % 3) * 11) % 17;
      const dx = x + Math.min(Math.max(4, bw - 6), 4 + ((seed * 7) % Math.max(1, Math.floor(bw - 7))));
      const dy = y + Math.max(3, Math.round(bh * 0.28));
      g.fillStyle(CROWD[seed % CROWD.length], seed % 4 === 0 ? 0.95 : 0.7);
      g.fillRect(dx, dy, Math.max(2, Math.min(4, bw * 0.25)), Math.max(3, bh * 0.42));
      g.fillStyle(0xffe8c8, 0.7);
      g.fillRect(dx, Math.max(y + 2, dy - 3), Math.max(2, Math.min(3, bw * 0.2)), 2);
    }
  }

  // Championship banners hang over the home crowd.
  const banners = Math.max(3, Math.round(w / 135));
  for (let i = 0; i < banners; i++) {
    const slot = w / banners;
    const bx = slot * i + slot / 2 - 13;
    const bannerColor = i % 3 === 0 ? 0x9d2e2e : i % 3 === 1 ? 0x244d7a : 0x5a3b83;
    g.fillStyle(0x030814, 1);
    g.fillRect(bx + 2, 3, 26, 37);
    g.fillStyle(bannerColor, 1);
    g.fillRect(bx, 0, 26, 36);
    g.fillStyle(C.gold, 1);
    g.fillRect(bx, 32, 26, 4);
    g.fillStyle(0xffedca, 1);
    g.fillRect(bx + 5, 6, 16, 3);
    g.fillRect(bx + 5, 12, 16, 2);
    g.fillRect(bx + 5, 17, 11, 2);
    g.fillStyle(0x080f22, 1);
    g.fillRect(bx + 9, 23, 8, 6);
    g.fillStyle(C.gold, 1);
    g.fillRect(bx + 12, 24, 2, 4);
  }

  // Orange LED ribbon divides the stands from the floor.
  g.fillStyle(0x07101e, 1);
  g.fillRect(0, floorTop - 7, w, 8);
  g.fillStyle(C.orange, 1);
  g.fillRect(0, floorTop - 5, w, 2);
  g.fillStyle(C.gold, 0.8);
  for (let x = 8; x < w; x += 26) g.fillRect(x, floorTop - 2, 10, 1);

  // Hardwood: alternating solid plank rows and square board seams, no soft gradients.
  const courtH = h - floorTop;
  g.fillStyle(C.court, 1);
  g.fillRect(0, floorTop, w, courtH);
  const boardRows = Math.max(1, Math.ceil(courtH / 27));
  for (let r = 0; r < boardRows; r++) {
    const y = floorTop + r * 27;
    g.fillStyle(r % 2 === 0 ? C.courtLight : C.courtDark, 0.22);
    g.fillRect(0, y, w, 13);
    g.fillStyle(0x633515, 0.42);
    g.fillRect(0, y + 25, w, 2);
    const offset = r % 2 === 0 ? 0 : 42;
    for (let x = offset; x < w; x += 84) {
      g.fillStyle(0x633515, 0.32);
      g.fillRect(x, y, 2, 27);
      g.fillStyle(0xffdca5, 0.18);
      g.fillRect(x + 4, y + 4, 22, 1);
    }
  }

  // Clean, high-contrast court markings and both keys.
  const margin = 13;
  const courtLine = 0xf7ecd8;
  g.lineStyle(4, courtLine, 0.9);
  g.strokeRect(margin, floorTop + margin, w - margin * 2, courtH - margin * 2);
  g.lineStyle(3, courtLine, 0.86);
  g.lineBetween(center, floorTop + margin, center, h - margin);
  g.strokeCircle(center, floorTop + courtH / 2, Math.min(w, courtH) * 0.15);

  const keyW = Math.min(w * 0.4, 250);
  const keyH = Math.max(54, courtH * 0.27);
  g.strokeRect(center - keyW / 2, h - margin - keyH, keyW, keyH);
  g.strokeCircle(center, h - margin - keyH, keyW * 0.34);
  g.strokeRect(center - keyW / 2, floorTop + margin, keyW, keyH);
  g.strokeCircle(center, floorTop + margin + keyH, keyW * 0.34);

  g.lineStyle(2, courtLine, 0.82);
  g.beginPath();
  g.arc(center, floorTop + margin + 10, Math.min(w * 0.34, 220), 0.18, Math.PI - 0.18, false);
  g.strokePath();
  g.beginPath();
  g.arc(center, h - margin - 10, Math.min(w * 0.34, 220), Math.PI + 0.18, Math.PI * 2 - 0.18, false);
  g.strokePath();
}
