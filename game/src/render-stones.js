// Stones and everything that moves on the ice: granite bodies with coloured
// handles that rotate as they curl, the aim preview, brooms and the polished
// brush trail they leave, ice spray on impacts, and counting badges when an
// end is scored.

import { STONE_R, TEAMS, COLORS } from './config.js';

export function drawStones(ctx, stones, opts = {}) {
  const sorted = [...stones].filter((s) => s.inPlay).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, opts);
}

export function drawStone(ctx, s, opts = {}) {
  const team = TEAMS[s.team];
  // Contact shadow, offset down-sheet like arena light from above.
  ctx.fillStyle = 'rgba(25,50,90,0.35)';
  ctx.beginPath();
  ctx.ellipse(s.x + 3, s.y + 6, STONE_R * 1.02, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Granite body: cool grey with a darker running band.
  const body = ctx.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_R);
  body.addColorStop(0, '#f4f7fa');
  body.addColorStop(0.55, '#c9d4e0');
  body.addColorStop(1, '#8fa2b8');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,65,100,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Coloured top cap in team colours — readable from across the arena.
  const cap = ctx.createRadialGradient(s.x - 4, s.y - 5, 2, s.x, s.y, STONE_R * 0.78);
  cap.addColorStop(0, team.stoneLight);
  cap.addColorStop(0.6, team.stone);
  cap.addColorStop(1, team.stoneDark);
  ctx.fillStyle = cap;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // The handle: a bar across the cap that visibly rotates with the turn.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = 'rgba(20,26,38,0.85)';
  roundBar(ctx, -STONE_R * 0.52, -3, STONE_R * 1.04, 6, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundBar(ctx, -STONE_R * 0.52, -3, STONE_R * 1.04, 2.2, 1.1);
  ctx.restore();

  // Specular glint.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(s.x - 6, s.y - 8, 4.2, 2.4, -0.6, 0, Math.PI * 2);
  ctx.fill();

  if (opts.highlightIds && opts.highlightIds.has(s.id)) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (opts.shotId === s.id) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ SHOT', s.x, s.y - STONE_R - 9);
  }
}

function roundBar(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

// Numbered badges on the counting stones while an end is being scored.
export function drawCountingBadges(ctx, counting) {
  counting.forEach((s, i) => {
    const x = s.x + STONE_R * 0.85;
    const y = s.y - STONE_R * 0.85;
    ctx.fillStyle = COLORS.gold;
    ctx.strokeStyle = '#7a5200';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2a00';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), x, y + 0.5);
    ctx.textBaseline = 'alphabetic';
  });
}

// Aim preview: dotted predicted path that visibly bends with the curl, an
// impact ring where it would first strike, and a ghost at the resting spot.
export function drawAimPreview(ctx, preview, team) {
  if (!preview || preview.path.length < 2) return;
  const color = TEAMS[team].stone;
  preview.path.forEach((p, i) => {
    const t = i / preview.path.length;
    ctx.globalAlpha = 0.95 - t * 0.4;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.4 - t * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
  const end = preview.path[preview.path.length - 1];
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (preview.firstHit) {
    const h = preview.firstHit;
    ctx.strokeStyle = '#ff4757';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(h.x, h.y, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4757';
    ctx.fillText('HIT!', h.x, h.y - 18);
  }
}

// The brush trail: a polished, brighter lane the brooms have scrubbed into
// the ice ahead of the stone, with cross-hatch stroke marks. It fades slowly
// as the pebble frosts back over.
export function drawBrushTrail(ctx, trail) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const alpha = Math.max(0, b.life) * 0.5;
    if (alpha <= 0.01) continue;
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 34;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = `rgba(170,210,245,${alpha * 0.8})`;
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Scrub marks across the lane, angled like broom strokes.
  ctx.lineWidth = 2.4;
  for (const p of trail) {
    if (p.life <= 0.05) continue;
    ctx.strokeStyle = `rgba(255,255,255,${p.life * 0.75})`;
    const sway = Math.sin(p.phase) * 13;
    ctx.beginPath();
    ctx.moveTo(p.x - 17, p.y + sway * 0.4);
    ctx.lineTo(p.x + 17, p.y - sway * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

// Two brooms working the ice in front of a swept stone, heads scrubbing
// side to side, handles angled back toward the sweepers.
export function drawBrooms(ctx, stone, time, intensity = 1) {
  if (!stone) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 0;
  const uy = speed > 1 ? stone.vy / speed : -1;
  const px = -uy;
  const py = ux;
  for (const side of [-1, 1]) {
    const scrub = Math.sin(time * 16 + side * 2.1) * 15 * intensity;
    const hx = stone.x + ux * (STONE_R + 20) + px * (side * 17 + scrub);
    const hy = stone.y + uy * (STONE_R + 20) + py * (side * 17 + scrub);
    // Handle trailing back and out.
    const tx = hx - ux * 58 + px * side * 30;
    const ty = hy - uy * 58 + py * side * 30;
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#c98d4b';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    // Brush head: dark pad with bright bristles.
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2 + Math.sin(time * 16 + side) * 0.14);
    ctx.fillStyle = '#1d2b45';
    ctx.fillRect(-19, -6, 38, 12);
    ctx.fillStyle = '#ffd94d';
    for (let i = -16; i <= 16; i += 4) ctx.fillRect(i, 4, 2.4, 5);
    ctx.restore();
  }
}

// Ice spray and sparkle particles kicked up by impacts and hard sweeping.
export class Particles {
  constructor() { this.items = []; }

  burst(x, y, power) {
    const n = Math.min(26, 6 + Math.floor(power / 9));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * power * 0.55;
      this.items.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 24,
        life: 0.55 + Math.random() * 0.4, size: 1.6 + Math.random() * 2.6,
      });
    }
  }

  spray(x, y) {
    this.items.push({
      x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 46, vy: 26 + Math.random() * 40,
      life: 0.4, size: 1.4 + Math.random() * 2,
    });
  }

  update(dt) {
    for (const p of this.items) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 130 * dt; // spray arcs and settles
      p.life -= dt;
    }
    this.items = this.items.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.items) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
