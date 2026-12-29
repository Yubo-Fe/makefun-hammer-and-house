// The arena and the sheet: crowd in the stands, sponsor banners, floodlight
// glow, pebbled ice with skate scratches, painted rings and lines, side
// boards and the hack. The static parts are pre-rendered once to offscreen
// canvases so the frame loop only blits them.

import { VIEW_W, VIEW_H, SHEET, HOUSE, TEE_Y, BACK_Y, HOG_Y, HACK_Y, COLORS, seededRandom } from './config.js';

let arenaCanvas = null;
let iceCanvas = null;

function offscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ---- arena surround -------------------------------------------------------

export function drawArena(ctx) {
  if (!arenaCanvas) arenaCanvas = paintArena();
  ctx.drawImage(arenaCanvas, 0, 0);
}

function paintArena() {
  const c = offscreen(VIEW_W, VIEW_H);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 180, VIEW_W / 2, VIEW_H / 2, 900);
  grad.addColorStop(0, '#1b2742');
  grad.addColorStop(0.6, COLORS.arena);
  grad.addColorStop(1, COLORS.arenaDeep);
  g.fillStyle = grad;
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  paintCrowd(g);
  paintBanners(g);
  paintFloodlights(g);
  return c;
}

function paintCrowd(g) {
  // Stands wrap the sheet: dense dotted heads in team colours and neutrals,
  // brighter near the ice, fading into the dark at the edges.
  const rand = seededRandom(20261229);
  const palette = ['#f5a623', '#12b5a5', '#e8eef7', '#8fa6c9', '#d64550', '#5b719c', '#ffd27a'];
  for (let i = 0; i < 5200; i++) {
    const x = rand() * VIEW_W;
    const y = rand() * VIEW_H;
    if (x > SHEET.left - 26 && x < SHEET.right + 26) continue; // keep the sheet clear
    const nearIce = Math.min(Math.abs(x - SHEET.left), Math.abs(x - SHEET.right));
    const alpha = 0.16 + Math.max(0, 0.5 - nearIce / 700) + rand() * 0.25;
    g.globalAlpha = Math.min(0.85, alpha);
    g.fillStyle = palette[Math.floor(rand() * palette.length)];
    const r = 2.1 + rand() * 2.4;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function paintBanners(g) {
  const banners = [
    { x: 24, y: 690, w: 384, text: 'GRANITE & GLORY', bg: '#f5a623', fg: '#2a1a02' },
    { x: 872, y: 690, w: 384, text: 'THE LATE CURL CLUB', bg: '#12b5a5', fg: '#032b27' },
  ];
  for (const b of banners) {
    g.fillStyle = b.bg;
    roundRect(g, b.x, b.y, b.w, 40, 8);
    g.fill();
    g.fillStyle = b.fg;
    g.font = '800 21px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(b.text, b.x + b.w / 2, b.y + 21);
  }
}

function paintFloodlights(g) {
  for (const [x, y] of [[70, 46], [1210, 46], [70, 640], [1210, 640]]) {
    const glow = g.createRadialGradient(x, y, 4, x, y, 190);
    glow.addColorStop(0, 'rgba(255,244,200,0.5)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    g.fillStyle = glow;
    g.fillRect(x - 190, y - 190, 380, 380);
    g.fillStyle = '#fff6d8';
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 4; col++) {
        g.beginPath();
        g.arc(x - 18 + col * 12, y - 7 + r * 14, 3.6, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}

// ---- the ice --------------------------------------------------------------

export function drawSheet(ctx) {
  if (!iceCanvas) iceCanvas = paintIce();
  ctx.drawImage(iceCanvas, 0, 0);
}

function paintIce() {
  const c = offscreen(VIEW_W, VIEW_H);
  const g = c.getContext('2d');
  const rand = seededRandom(112358);

  // Side boards with a sponsor stripe, then the ice slab itself.
  g.fillStyle = '#24365e';
  roundRect(g, SHEET.left - 16, SHEET.top - 8, SHEET.width + 32, SHEET.bottom - SHEET.top + 16, 14);
  g.fill();
  g.fillStyle = '#f5a623';
  g.fillRect(SHEET.left - 16, SHEET.top - 8, 5, SHEET.bottom - SHEET.top + 16);
  g.fillStyle = '#12b5a5';
  g.fillRect(SHEET.right + 11, SHEET.top - 8, 5, SHEET.bottom - SHEET.top + 16);

  const iceGrad = g.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  iceGrad.addColorStop(0, COLORS.iceShade);
  iceGrad.addColorStop(0.5, COLORS.ice);
  iceGrad.addColorStop(1, COLORS.iceShade);
  g.fillStyle = iceGrad;
  roundRect(g, SHEET.left, SHEET.top, SHEET.width, SHEET.bottom - SHEET.top, 8);
  g.fill();

  g.save();
  roundRect(g, SHEET.left, SHEET.top, SHEET.width, SHEET.bottom - SHEET.top, 8);
  g.clip();
  paintIceTexture(g, rand);
  paintHouse(g);
  paintLines(g);
  paintHack(g);
  g.restore();
  return c;
}

function paintIceTexture(g, rand) {
  // Pebble: thousands of tiny frozen droplets that make the stone curl.
  for (let i = 0; i < 2600; i++) {
    const x = SHEET.left + rand() * SHEET.width;
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,180,215,0.35)';
    g.fillRect(x, y, 1.6, 1.6);
  }
  // Skate scratches and broom scuffs, mostly along the sliding path.
  g.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = SHEET.cx + (rand() - 0.5) * SHEET.width * 0.8;
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const len = 18 + rand() * 70;
    const drift = (rand() - 0.5) * 14;
    g.strokeStyle = `rgba(120,155,195,${0.05 + rand() * 0.1})`;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + drift, y + len / 2, x + drift * 1.6, y + len);
    g.stroke();
  }
  // Faint delivery tracks worn into the centre of the sheet.
  for (const off of [-46, -18, 22, 52]) {
    g.strokeStyle = 'rgba(140,175,220,0.10)';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(SHEET.cx + off * 0.3, SHEET.bottom - 30);
    g.bezierCurveTo(SHEET.cx + off, 520, SHEET.cx - off * 0.7, 300, SHEET.cx + off * 0.4, 60);
    g.stroke();
  }
}

function paintHouse(g) {
  const { cx, cy } = HOUSE;
  const rings = [
    [HOUSE.ring12, COLORS.ringBlue],
    [HOUSE.ring8, '#ffffff'],
    [HOUSE.ring4, COLORS.ringRed],
    [HOUSE.button, '#ffffff'],
  ];
  // Soft shadow so the painted rings sit in the ice, not on it.
  g.fillStyle = 'rgba(70,110,160,0.18)';
  g.beginPath(); g.arc(cx, cy + 4, HOUSE.ring12 + 3, 0, Math.PI * 2); g.fill();
  for (const [r, color] of rings) {
    g.fillStyle = color;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(30,60,110,0.35)';
  g.lineWidth = 1.5;
  for (const [r] of rings) {
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  }
  // The button itself: a small dark centre dot the whole end revolves around.
  g.fillStyle = '#173a63';
  g.beginPath(); g.arc(cx, cy, 3.5, 0, Math.PI * 2); g.fill();
}

function paintLines(g) {
  const x0 = SHEET.left + 6;
  const x1 = SHEET.right - 6;
  // Centre line, dashed, the skip's reference all the way down.
  g.strokeStyle = 'rgba(47,111,208,0.55)';
  g.lineWidth = 2.5;
  g.setLineDash([12, 10]);
  g.beginPath(); g.moveTo(SHEET.cx, SHEET.top + 8); g.lineTo(SHEET.cx, SHEET.bottom - 8); g.stroke();
  g.setLineDash([]);
  // Tee line through the button, back line behind the house.
  g.strokeStyle = 'rgba(23,58,99,0.7)';
  g.lineWidth = 2.5;
  line(g, x0, TEE_Y, x1, TEE_Y);
  line(g, x0, BACK_Y, x1, BACK_Y);
  // Far hog line: thick red, a stone must cross it to count.
  g.fillStyle = COLORS.lineRed;
  g.fillRect(x0, HOG_Y - 4, x1 - x0, 8);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.font = '700 13px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('HOG LINE', x0 + 8, HOG_Y - 10);
  g.fillStyle = 'rgba(23,58,99,0.75)';
  g.fillText('BACK LINE', x0 + 8, BACK_Y + 17);
  g.textAlign = 'right';
  g.fillText('TEE LINE', x1 - 8, TEE_Y - 8);
  // Free guard zone tint between hog and tee, outside the rings.
  g.fillStyle = 'rgba(255,201,77,0.07)';
  g.fillRect(x0, TEE_Y, x1 - x0, HOG_Y - TEE_Y);
  g.fillStyle = 'rgba(150,105,10,0.8)';
  g.textAlign = 'right';
  g.font = '700 12px system-ui, sans-serif';
  g.fillText('FREE GUARD ZONE', x1 - 8, HOG_Y - 12);
}

function paintHack(g) {
  // The rubber hack the thrower pushes out of, plus foothold marks.
  g.fillStyle = '#22314f';
  roundRect(g, SHEET.cx - 34, HACK_Y - 7, 68, 14, 6);
  g.fill();
  g.fillStyle = '#3d5a8f';
  roundRect(g, SHEET.cx - 30, HACK_Y - 4, 60, 4, 2);
  g.fill();
  g.fillStyle = 'rgba(23,58,99,0.75)';
  g.font = '700 12px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('HACK', SHEET.cx, HACK_Y + 24);
}

function line(g, x0, y0, x1, y1) {
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
