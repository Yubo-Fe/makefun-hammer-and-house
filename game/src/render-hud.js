// Heads-up display: the big readable scoreboard on the left (end, hammer,
// per-end scores, total, stones left), the shot controls on the right
// (weight meter with called-shot zones, turn selector, keys), banners for
// big moments, and the title / match-result screens.

import { VIEW_W, VIEW_H, TEAMS, COLORS, WEIGHT, weightLabel, MATCH_ENDS, clamp } from './config.js';
import { roundRect } from './render-sheet.js';

export const LEFT_PANEL = { x: 18, y: 16, w: 398, h: 662 };
export const RIGHT_PANEL = { x: 864, y: 16, w: 398, h: 662 };

function panel(ctx, p) {
  ctx.fillStyle = 'rgba(20,30,52,0.92)';
  roundRect(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// ---- left: title + scoreboard ---------------------------------------------

export function drawScoreboard(ctx, state) {
  const p = LEFT_PANEL;
  panel(ctx, p);
  const cx = p.x + p.w / 2;

  text(ctx, 'HAMMER', cx, p.y + 52, 44, COLORS.gold, 'center', 900);
  text(ctx, '& HOUSE', cx, p.y + 96, 44, COLORS.ink, 'center', 900);
  text(ctx, 'A FOUR-END CURLING MATCH vs THE TEAL SKIP', cx, p.y + 122, 14.5, COLORS.inkDim, 'center', 600);

  // End / hammer status strip.
  const stripY = p.y + 142;
  ctx.fillStyle = '#0e1730';
  roundRect(ctx, p.x + 18, stripY, p.w - 36, 54, 10);
  ctx.fill();
  const endLabel = state.end > MATCH_ENDS ? `EXTRA END` : `END ${state.end} OF ${MATCH_ENDS}`;
  text(ctx, endLabel, p.x + 36, stripY + 36, 26, COLORS.ink, 'left', 900);
  const hammerTeam = TEAMS[state.hammer];
  drawHammerIcon(ctx, p.x + p.w - 198, stripY + 15, hammerTeam.stone);
  text(ctx, `${hammerTeam.name} HAMMER`, p.x + p.w - 32, stripY + 36, 17.5, hammerTeam.stone, 'right', 900);

  drawScoreTable(ctx, state, p.x + 18, stripY + 74);
  drawStonesRemaining(ctx, state, p.x + 18, stripY + 262);

  // Status / call line: whose throw, what the skip is calling.
  const msgY = p.y + p.h - 108;
  ctx.fillStyle = '#0e1730';
  roundRect(ctx, p.x + 18, msgY, p.w - 36, 92, 10);
  ctx.fill();
  wrapText(ctx, state.message || '', p.x + 36, msgY + 34, p.w - 72, 20.5, COLORS.ink);
}

function drawScoreTable(ctx, state, x, y) {
  const ends = Math.max(MATCH_ENDS, state.endScores[0].length);
  const nameW = 118;
  const colW = 44;
  const totalW = 58;
  const w = nameW + ends * colW + totalW;
  // Header
  text(ctx, 'TEAM', x + 10, y + 22, 15, COLORS.inkDim, 'left', 800);
  for (let e = 0; e < ends; e++) {
    text(ctx, String(e + 1), x + nameW + e * colW + colW / 2, y + 22, 16, COLORS.inkDim, 'center', 800);
  }
  text(ctx, 'TOTAL', x + nameW + ends * colW + totalW / 2, y + 22, 15, COLORS.gold, 'center', 900);

  TEAMS.forEach((team, t) => {
    const rowY = y + 34 + t * 62;
    ctx.fillStyle = t === state.turnTeam && state.phase !== 'matchOver' ? 'rgba(255,201,77,0.13)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, x, rowY, w, 54, 9);
    ctx.fill();
    // Team chip + name (+ YOU tag for the player).
    ctx.fillStyle = team.stone;
    ctx.beginPath(); ctx.arc(x + 24, rowY + 27, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
    text(ctx, team.name, x + 46, rowY + 26, 21, COLORS.ink, 'left', 900);
    text(ctx, team.isPlayer ? 'YOU' : 'AI SKIP', x + 46, rowY + 45, 12.5, COLORS.inkDim, 'left', 700);
    for (let e = 0; e < ends; e++) {
      const v = state.endScores[t][e];
      const isCurrent = e === state.end - 1 && state.phase !== 'matchOver';
      text(ctx, v === undefined ? '·' : String(v),
        x + nameW + e * colW + colW / 2, rowY + 38, 26,
        isCurrent ? COLORS.gold : COLORS.ink, 'center', 900);
    }
    text(ctx, String(state.totals[t]), x + nameW + ends * colW + totalW / 2, rowY + 40, 32, COLORS.gold, 'center', 900);
  });
}

function drawStonesRemaining(ctx, state, x, y) {
  text(ctx, 'STONES LEFT THIS END', x + 2, y + 18, 14.5, COLORS.inkDim, 'left', 800);
  TEAMS.forEach((team, t) => {
    const rowY = y + 34 + t * 34;
    text(ctx, team.short, x + 2, rowY + 16, 16, team.stone, 'left', 900);
    const left = state.stones.filter((s) => s.team === t && !s.delivered).length;
    for (let i = 0; i < 8; i++) {
      const px = x + 62 + i * 34;
      ctx.beginPath(); ctx.arc(px, rowY + 10, 12, 0, Math.PI * 2);
      if (i < left) {
        ctx.fillStyle = team.stone; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
        ctx.fillStyle = 'rgba(20,26,38,0.8)';
        ctx.fillRect(px - 7, rowY + 8, 14, 4);
      } else {
        ctx.strokeStyle = 'rgba(157,178,212,0.4)';
        ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
  });
  if (state.fgzActive) {
    text(ctx, 'FREE GUARD ZONE IN FORCE — guards are protected', x + 2, y + 118, 14, COLORS.gold, 'left', 800);
  }
}

export function drawHammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = color;
  ctx.fillRect(-4, -2, 8, 22);          // handle
  roundRect(ctx, -13, -13, 26, 13, 3);  // head
  ctx.fill();
  ctx.restore();
}

// ---- right: shot controls ---------------------------------------------------

export function drawControls(ctx, state) {
  const p = RIGHT_PANEL;
  panel(ctx, p);
  const x = p.x + 24;
  const w = p.w - 48;

  text(ctx, 'SHOT CALL', x, p.y + 46, 28, COLORS.ink, 'left', 900);
  const turnTeam = TEAMS[state.turnTeam];
  text(ctx, state.phase === 'aim' && state.turnTeam === 0 ? 'YOUR THROW' :
    state.phase === 'aiAim' ? 'TEAL IS CALLING…' :
    state.phase === 'sliding' ? (state.sweeping ? 'SWEEPING!' : 'STONE AWAY') :
    state.phase === 'scoring' ? 'SCORING THE END' : '—',
    p.x + p.w - 24, p.y + 46, 19, turnTeam.stone, 'right', 900);

  drawWeightMeter(ctx, state, x, p.y + 78, w);
  drawTurnSelector(ctx, state, x, p.y + 218, w);
  drawAimReadout(ctx, state, x, p.y + 322, w);
  drawSweepMeter(ctx, state, x, p.y + 408, w);
  drawKeys(ctx, state, x, p.y + 478, w);
}

function drawWeightMeter(ctx, state, x, y, w) {
  text(ctx, 'WEIGHT  (mouse wheel / ↑ ↓)', x, y + 4, 15, COLORS.inkDim, 'left', 800);
  const barY = y + 22;
  const barH = 34;
  const zones = [
    { to: 238, label: 'GUARD', color: '#3d5a8f' },
    { to: 288, label: 'DRAW', color: '#2e9e6b' },
    { to: 335, label: 'RAISE', color: '#c9a227' },
    { to: 435, label: 'TAKE-OUT', color: '#d64550' },
    { to: WEIGHT.max, label: 'PEEL', color: '#8e2f8f' },
  ];
  let from = WEIGHT.min;
  for (const z of zones) {
    const zx = x + ((from - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * w;
    const zw = ((z.to - from) / (WEIGHT.max - WEIGHT.min)) * w;
    ctx.fillStyle = z.color;
    ctx.fillRect(zx, barY, zw, barH);
    text(ctx, z.label, zx + zw / 2, barY + barH + 19, 13.5, COLORS.ink, 'center', 800);
    from = z.to;
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, barY, w, barH);
  // Marker for the called weight.
  const mx = x + ((clamp(state.weight, WEIGHT.min, WEIGHT.max) - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * w;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mx - 9, barY - 12); ctx.lineTo(mx + 9, barY - 12); ctx.lineTo(mx, barY - 1);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(mx - 2, barY, 4, barH);
  text(ctx, weightLabel(state.weight), x + w, y + 4, 19, COLORS.gold, 'right', 900);
}

function drawTurnSelector(ctx, state, x, y, w) {
  text(ctx, 'TURN  (A / D) — the handle bends the stone late', x, y + 4, 15, COLORS.inkDim, 'left', 800);
  const bw = (w - 14) / 2;
  const options = [
    { turn: -1, label: '◀ CURL LEFT', sub: 'out-turn' },
    { turn: 1, label: 'CURL RIGHT ▶', sub: 'in-turn' },
  ];
  options.forEach((opt, i) => {
    const bx = x + i * (bw + 14);
    const active = state.turn === opt.turn;
    ctx.fillStyle = active ? '#f5a623' : '#0e1730';
    roundRect(ctx, bx, y + 18, bw, 56, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd27a' : COLORS.panelEdge;
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, opt.label, bx + bw / 2, y + 46, 19, active ? '#2a1a02' : COLORS.ink, 'center', 900);
    text(ctx, opt.sub, bx + bw / 2, y + 66, 13, active ? '#5a3d08' : COLORS.inkDim, 'center', 700);
  });
}

function drawAimReadout(ctx, state, x, y, w) {
  text(ctx, 'AIM  (move mouse / ← →)', x, y + 4, 15, COLORS.inkDim, 'left', 800);
  ctx.fillStyle = '#0e1730';
  roundRect(ctx, x, y + 16, w, 40, 9);
  ctx.fill();
  // Mini line: centre tick, aim tick offset by the called line.
  const cx = x + w / 2;
  ctx.strokeStyle = COLORS.inkDim;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 16, y + 36); ctx.lineTo(x + w - 16, y + 36); ctx.stroke();
  ctx.fillStyle = COLORS.inkDim;
  ctx.fillRect(cx - 1.5, y + 24, 3, 24);
  const aimX = cx + clamp(state.aimOffset, -170, 170) * (w / 2 - 24) / 170;
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath(); ctx.arc(aimX, y + 36, 9, 0, Math.PI * 2); ctx.fill();
  text(ctx, state.aimOffset === 0 ? 'CENTRE LINE' :
    `${Math.abs(Math.round(state.aimOffset))} ${state.aimOffset < 0 ? 'LEFT' : 'RIGHT'} OF CENTRE`,
    cx, y + 76, 14.5, COLORS.ink, 'center', 800);
}

function drawSweepMeter(ctx, state, x, y, w) {
  const active = state.phase === 'sliding' && state.sweeping;
  text(ctx, active ? 'SWEEPING — line straightens, stone runs farther!' : 'SWEEP: hold mouse or SPACE while it slides',
    x, y + 4, 14.5, active ? COLORS.gold : COLORS.inkDim, 'left', 800);
  ctx.fillStyle = '#0e1730';
  roundRect(ctx, x, y + 16, w, 22, 8);
  ctx.fill();
  if (state.phase === 'sliding') {
    const frac = clamp(state.sweepPower, 0, 1);
    ctx.fillStyle = active ? '#ffd94d' : '#3d5a8f';
    roundRect(ctx, x + 3, y + 19, Math.max(8, (w - 6) * frac), 16, 6);
    ctx.fill();
  }
}

function drawKeys(ctx, state, x, y, w) {
  const lines = [
    ['CLICK / SPACE', 'deliver the stone'],
    ['HOLD MOUSE / SPACE', 'sweep while it slides'],
    ['WHEEL / ↑ ↓', 'set the weight'],
    ['A / D', 'choose the turn'],
    ['← →', 'fine aim'],
    ['P pause · M mute · R restart', state.muted ? '(muted)' : ''],
  ];
  text(ctx, 'CONTROLS', x, y + 4, 15, COLORS.inkDim, 'left', 800);
  lines.forEach(([k, v], i) => {
    const ly = y + 34 + i * 27;
    text(ctx, k, x, ly, 15.5, COLORS.gold, 'left', 800);
    text(ctx, v, x + 196, ly, 15.5, COLORS.ink, 'left', 600);
  });
}

// ---- banners & overlays -----------------------------------------------------

export function drawBanner(ctx, banner) {
  if (!banner) return;
  const { title, sub, color } = banner;
  ctx.save();
  ctx.fillStyle = 'rgba(8,13,26,0.78)';
  roundRect(ctx, VIEW_W / 2 - 330, 318, 660, sub ? 118 : 88, 18);
  ctx.fill();
  ctx.strokeStyle = color || COLORS.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, VIEW_W / 2, 318 + 58, 46, color || COLORS.gold, 'center', 900);
  if (sub) text(ctx, sub, VIEW_W / 2, 318 + 96, 21, COLORS.ink, 'center', 700);
  ctx.restore();
}

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  text(ctx, 'HAMMER & HOUSE', cx, 168, 76, COLORS.gold, 'center', 900);
  text(ctx, 'Four ends. Eight stones each. Last stone wins arguments.', cx, 212, 24, COLORS.ink, 'center', 600);
  const lines = [
    'You are AMBER. Teal’s AI skip calls the other side.',
    'Aim with the mouse, set weight with the wheel, pick a turn with A / D.',
    'Click to deliver — then HOLD to sweep: sweeping straightens the line',
    'and carries the stone farther. Guards are protected early (free guard zone).',
    'Closest stone scores; every stone beating their best counts.',
    'Win an end and the hammer passes — blank it and you keep last stone.',
  ];
  lines.forEach((l, i) => text(ctx, l, cx, 282 + i * 36, 22, COLORS.ink, 'center', 600));
  ctx.fillStyle = '#f5a623';
  roundRect(ctx, cx - 210, 530, 420, 64, 14);
  ctx.fill();
  text(ctx, 'CLICK OR PRESS ENTER TO PLAY', cx, 572, 24, '#2a1a02', 'center', 900);
  void state;
}

export function drawMatchOver(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,20,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  const [a, t] = state.totals;
  const winner = a === t ? null : TEAMS[a > t ? 0 : 1];
  text(ctx, winner ? `${winner.name} WINS THE MATCH` : 'MATCH DRAWN', cx, 250, 58,
    winner ? winner.stone : COLORS.ink, 'center', 900);
  text(ctx, `AMBER ${a}  —  ${t} TEAL`, cx, 322, 44, COLORS.ink, 'center', 900);
  const perEnd = state.endScores[0].map((v, i) => `${v}-${state.endScores[1][i]}`).join('   ·   ');
  text(ctx, `Ends:  ${perEnd}`, cx, 374, 24, COLORS.inkDim, 'center', 700);
  text(ctx, winner && winner.isPlayer ? 'The hammer was yours and you spent it well.' :
    winner ? 'The Teal skip read the ice better today. Run it back.' : 'Honours even on the sheet.',
    cx, 428, 23, COLORS.ink, 'center', 600);
  ctx.fillStyle = '#f5a623';
  roundRect(ctx, cx - 190, 480, 380, 60, 14);
  ctx.fill();
  text(ctx, 'PRESS R OR CLICK FOR A REMATCH', cx, 519, 22, '#2a1a02', 'center', 900);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2, 54, COLORS.ink, 'center', 900);
  text(ctx, 'Press P to resume', VIEW_W / 2, VIEW_H / 2 + 44, 22, COLORS.inkDim, 'center', 600);
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => text(ctx, l, x, y + i * (size + 6), size, color, 'left', 700));
}
