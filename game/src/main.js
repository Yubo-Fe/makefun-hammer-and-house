// Hammer & House — game state machine and frame loop. Phases: title, aim
// (player calling the shot), aiAim (Teal skip thinking), sliding (stone away,
// sweeping live), scoring (counting the end), matchOver. Physics, rules, AI
// and rendering live in their own modules; this file conducts them.

import { SHEET, TEAMS, WEIGHT, MATCH_ENDS, STONES_PER_END, clamp, weightLabel } from './config.js';
import { makeStone, launchStone, stepPhysics, anyMoving, markOutOfPlay, removeHoggedStone, simulateShot, stoneSpeed } from './physics.js';
import { scoreEnd, hammerAfterEnd, teamToThrow, shotTeam, stonesInHouse, guardViolation, snapshotStones, restoreStones, freeGuardZoneActive } from './rules.js';
import { planAiShot } from './ai.js';
import { drawArena, drawSheet } from './render-sheet.js';
import { drawStones, drawStone, drawAimPreview, drawBrushTrail, drawBrooms, drawCountingBadges, Particles } from './render-stones.js';
import { drawScoreboard, drawControls, drawBanner, drawTitleScreen, drawMatchOver, drawPaused } from './render-hud.js';
import { bindInput } from './input.js';
import * as sound from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export const state = {
  phase: 'title',
  paused: false,
  muted: false,
  time: 0,
  end: 1,
  hammer: 0,
  totals: [0, 0],
  endScores: [[], []],
  stones: [],
  thrownCount: 0,
  turnTeam: 1,
  aimOffset: -38,
  weight: WEIGHT.draw,
  turn: 1,
  message: '',
  banner: null,
  bannerTimer: 0,
  sweeping: false,
  sweepPower: 0,
  mouseHeld: false,
  spaceHeld: false,
  trail: [],
  trailTimer: 0,
  particles: new Particles(),
  currentStone: null,
  snapshotBefore: null,
  aiTimer: 0,
  scoreTimer: 0,
  counting: [],
  shotId: -1,
  fgzActive: true,
  preview: null,
  previewKey: '',
  aiCall: null,
  shotMode: false,
};

function freshStones() {
  const stones = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < STONES_PER_END; i++) stones.push(makeStone(t, -100, -100));
  }
  return stones;
}

export function startMatch() {
  state.end = 1;
  state.hammer = 0; // player holds hammer in the first end
  state.totals = [0, 0];
  state.endScores = [[], []];
  startEnd();
}

export function startEnd() {
  state.stones = freshStones();
  state.thrownCount = 0;
  state.counting = [];
  state.shotId = -1;
  state.trail = [];
  state.currentStone = null;
  state.fgzActive = true;
  state.turnTeam = teamToThrow(state.hammer, 0);
  state.phase = state.turnTeam === 0 ? 'aim' : 'aiAim';
  state.aiTimer = 1.1;
  state.message = state.end === 1
    ? 'End 1. Teal leads off, you hold the hammer — last stone is yours.'
    : `End ${state.end}. ${TEAMS[1 - state.hammer].name} leads, ${TEAMS[state.hammer].name} has hammer.`;
  invalidatePreview();
}

function nextStoneFor(team) {
  return state.stones.find((s) => s.team === team && !s.delivered);
}

export function deliver(team, aimOffset, speed, turn, callLabel) {
  const stone = nextStoneFor(team);
  if (!stone) return;
  state.snapshotBefore = snapshotStones(state.stones);
  launchStone(stone, aimOffset, speed, turn);
  state.currentStone = stone;
  state.phase = 'sliding';
  state.sweepPower = 0;
  state.message = callLabel || `${TEAMS[team].name} delivers — ${weightLabel(speed).toLowerCase()} weight.`;
  sound.initAudio();
  sound.releaseWhoosh();
  sound.startRumble();
  invalidatePreview();
}

function resolveShot() {
  sound.stopRumble();
  sound.stopSweepSound();
  state.sweeping = false;
  const thrown = state.currentStone;
  const hogged = removeHoggedStone(state.stones);
  const violation = guardViolation(state.snapshotBefore, state.stones, thrown.team, state.thrownCount);
  if (violation) {
    // Free guard zone: restore everything, the thrown stone is removed.
    restoreStones(state.stones, state.snapshotBefore);
    thrown.inPlay = false;
    showBanner('FREE GUARD ZONE!', 'That guard was protected — stones restored, throw removed.', '#ffc94d');
    state.message = 'Free guard zone violation: guard restored, thrown stone removed.';
  } else if (hogged) {
    state.message = `${TEAMS[thrown.team].name} hogged it — short of the hog line, stone removed.`;
  }
  if (thrown) thrown.justThrown = false;
  state.currentStone = null;
  state.thrownCount += 1;
  state.fgzActive = freeGuardZoneActive(state.thrownCount);
  updateShotMarker();
  invalidatePreview();

  if (state.thrownCount >= STONES_PER_END * 2) {
    beginScoring();
    return;
  }
  state.turnTeam = teamToThrow(state.hammer, state.thrownCount);
  if (!violation && !hogged) state.message = positionSummary();
  if (state.turnTeam === 0) {
    state.phase = 'aim';
  } else {
    state.phase = 'aiAim';
    state.aiTimer = 1.0;
  }
}

function positionSummary() {
  const ranked = stonesInHouse(state.stones);
  const stonesLeft = STONES_PER_END * 2 - state.thrownCount;
  if (!ranked.length) {
    return `House is empty. ${TEAMS[state.turnTeam].name} to throw, ${stonesLeft} stones left in the end.`;
  }
  const { team, points } = scoreEnd(state.stones);
  const who = team === 0 ? 'You are' : 'Teal is';
  return `${who} lying ${points}. ${TEAMS[state.turnTeam].name} to throw — ${stonesLeft} stones left.`;
}

function updateShotMarker() {
  const ranked = stonesInHouse(state.stones);
  state.shotId = ranked.length ? ranked[0].id : -1;
}

function beginScoring() {
  state.phase = 'scoring';
  state.scoreTimer = 3.6;
  const { team, points, counting } = scoreEnd(state.stones);
  state.counting = counting;
  state.endScores[0][state.end - 1] = team === 0 ? points : 0;
  state.endScores[1][state.end - 1] = team === 1 ? points : 0;
  if (team !== -1) state.totals[team] += points;
  if (team === -1) {
    showBanner('BLANK END', `${TEAMS[state.hammer].name} keeps the hammer.`, '#9db2d4');
    state.message = 'Blank end — nobody home. Hammer stays put.';
  } else {
    const label = points === 1 ? '1 point' : `${points} points`;
    showBanner(`${TEAMS[team].name} SCORES ${points}!`,
      `${label} in end ${state.end}. Hammer passes to ${TEAMS[1 - team].name}.`,
      TEAMS[team].stone);
    state.message = `${TEAMS[team].name} takes ${label}. Score: Amber ${state.totals[0]} — ${state.totals[1]} Teal.`;
    sound.crowdCheer(points);
  }
}

function finishScoring() {
  const { team } = scoreEnd(state.stones);
  state.hammer = hammerAfterEnd(state.hammer, team);
  const matchDone = state.end >= MATCH_ENDS && state.totals[0] !== state.totals[1];
  if (matchDone) {
    state.phase = 'matchOver';
    state.banner = null;
    sound.crowdCheer(3);
  } else {
    state.end += 1;
    startEnd();
    if (state.end > MATCH_ENDS) {
      state.message = 'Tied after four ends — extra end decides it. Hammer still counts.';
    }
  }
}

export function showBanner(title, sub, color) {
  state.banner = { title, sub, color };
  state.bannerTimer = 3.4;
}

function invalidatePreview() {
  state.previewKey = '';
}

function refreshPreview() {
  if (state.phase !== 'aim') { state.preview = null; return; }
  const key = [Math.round(state.aimOffset), Math.round(state.weight), state.turn, state.thrownCount].join('|');
  if (key === state.previewKey) return;
  state.previewKey = key;
  state.preview = simulateShot(state.stones, state.aimOffset, state.weight, state.turn,
    { team: 0, stopAtHit: true });
}

function aiTakeTurn(dt) {
  state.aiTimer -= dt;
  if (state.aiTimer > 0) return;
  const stonesLeft = state.stones.filter((s) => s.team === 1 && !s.delivered).length;
  const plan = planAiShot(state.stones, 1, {
    stonesLeft,
    hammerMine: state.hammer === 1,
    scoreDiff: state.totals[1] - state.totals[0],
    end: state.end,
    pressure: state.end >= MATCH_ENDS && Math.abs(state.totals[0] - state.totals[1]) <= 1,
  });
  state.aimOffset = plan.aim;
  state.weight = plan.speed;
  state.turn = plan.turn;
  deliver(1, plan.aim, plan.speed, plan.turn,
    `Teal skip calls: ${plan.label}. ${plan.turn > 0 ? 'In-turn' : 'Out-turn'}, ${weightLabel(plan.speed).toLowerCase()} weight.`);
}

function updateSliding(dt) {
  const thrown = state.currentStone;
  const playerStone = thrown && thrown.team === 0;
  // Sweeping: the player holds mouse/space on their own stone; the AI sweeps
  // its draws through the middle of the sheet to hold the line.
  let sweeping = false;
  if (playerStone && thrown.moving) sweeping = state.mouseHeld || state.spaceHeld;
  if (thrown && thrown.team === 1 && thrown.moving) {
    sweeping = thrown.y < 560 && thrown.y > 240 && stoneSpeed(thrown) < 300;
  }
  if (sweeping && !state.sweeping) sound.startSweepSound();
  if (!sweeping && state.sweeping) sound.stopSweepSound();
  state.sweeping = sweeping;
  state.sweepPower = clamp(state.sweepPower + (sweeping ? dt * 1.6 : -dt * 2.2), 0, 1);

  const impacts = stepPhysics(state.stones, dt, sweeping, thrown);
  markOutOfPlay(state.stones);
  for (const hit of impacts) {
    sound.stoneClack(hit.power);
    state.particles.burst(hit.x, hit.y, hit.power);
  }
  if (thrown) sound.setRumble(thrown.moving ? stoneSpeed(thrown) : 0);

  // Lay the brush trail just ahead of the swept stone.
  state.trailTimer -= dt;
  if (sweeping && thrown && thrown.moving && state.trailTimer <= 0) {
    state.trailTimer = 0.028;
    const speed = stoneSpeed(thrown) || 1;
    state.trail.push({
      x: thrown.x + (thrown.vx / speed) * 26,
      y: thrown.y + (thrown.vy / speed) * 26,
      life: 1,
      phase: state.time * 16,
    });
    if (state.trail.length > 240) state.trail.shift();
    state.particles.spray(thrown.x, thrown.y - 18);
  }

  if (!anyMoving(state.stones)) resolveShot();
}

function update(dt) {
  state.time += dt;
  for (const p of state.trail) p.life -= dt * 0.09;
  state.trail = state.trail.filter((p) => p.life > 0);
  state.particles.update(dt);
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0 && state.phase !== 'scoring') state.banner = null;
  }
  if (state.phase === 'aiAim') aiTakeTurn(dt);
  else if (state.phase === 'sliding') updateSliding(dt);
  else if (state.phase === 'scoring') {
    state.scoreTimer -= dt;
    if (state.scoreTimer <= 0) finishScoring();
  }
  refreshPreview();
}

function render() {
  drawArena(ctx);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail);
  if (state.phase === 'aim') drawAimPreview(ctx, state.preview, 0);
  const highlightIds = state.phase === 'scoring'
    ? new Set(state.counting.map((s) => s.id)) : null;
  drawStones(ctx, state.stones, { highlightIds, shotId: state.shotId });
  if (state.phase === 'scoring') drawCountingBadges(ctx, state.counting);
  if (state.phase === 'sliding' && state.sweeping && state.currentStone) {
    drawBrooms(ctx, state.currentStone, state.time, 0.6 + state.sweepPower * 0.6);
  }
  // The stone about to be delivered sits in the hack while aiming.
  if (state.phase === 'aim' || state.phase === 'aiAim') {
    const next = nextStoneFor(state.turnTeam);
    if (next) {
      drawStone(ctx, { ...next, x: SHEET.cx, y: 692, angle: state.turn > 0 ? -0.6 : 0.6, inPlay: true }, {});
    }
  }
  state.particles.draw(ctx);
  drawScoreboard(ctx, state);
  drawControls(ctx, state);
  if (state.banner && state.phase !== 'title') drawBanner(ctx, state.banner);
  if (state.phase === 'title') drawTitleScreen(ctx, state);
  if (state.phase === 'matchOver') drawMatchOver(ctx, state);
  if (state.paused) drawPaused(ctx);
}

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.033, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!state.paused && !state.shotMode) update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---- input wiring -----------------------------------------------------------

function primaryAction() {
  sound.initAudio();
  if (state.phase === 'title') { startMatch(); return; }
  if (state.phase === 'matchOver') { startMatch(); return; }
  if (state.phase === 'scoring') { state.scoreTimer = Math.min(state.scoreTimer, 0.05); return; }
  if (state.phase === 'aim' && state.turnTeam === 0) {
    deliver(0, state.aimOffset, state.weight, state.turn,
      `You deliver — ${weightLabel(state.weight).toLowerCase()} weight, ${state.turn > 0 ? 'curling right' : 'curling left'}. Hold to sweep!`);
  }
}

bindInput(canvas, {
  onAim(pos) {
    if (state.phase === 'aim') {
      state.aimOffset = clamp(pos.x - SHEET.cx, -175, 175);
      invalidatePreview();
    }
  },
  onPress() {
    state.mouseHeld = true;
    primaryAction();
  },
  onRelease() { state.mouseHeld = false; },
  onWeight(delta) {
    if (state.phase === 'aim') {
      state.weight = clamp(state.weight + delta, WEIGHT.min, WEIGHT.max);
      invalidatePreview();
    }
  },
  onKey(key) {
    sound.initAudio();
    if (key === ' ') {
      state.spaceHeld = true;
      if (state.phase !== 'sliding') primaryAction();
    } else if (key === 'enter') primaryAction();
    else if (key === 'a') { state.turn = -1; invalidatePreview(); sound.uiClick(); }
    else if (key === 'd') { state.turn = 1; invalidatePreview(); sound.uiClick(); }
    else if (key === 'arrowleft') { state.aimOffset = clamp(state.aimOffset - 3, -175, 175); invalidatePreview(); }
    else if (key === 'arrowright') { state.aimOffset = clamp(state.aimOffset + 3, -175, 175); invalidatePreview(); }
    else if (key === 'arrowup') { state.weight = clamp(state.weight + 3, WEIGHT.min, WEIGHT.max); invalidatePreview(); }
    else if (key === 'arrowdown') { state.weight = clamp(state.weight - 3, WEIGHT.min, WEIGHT.max); invalidatePreview(); }
    else if (key === 'p' || key === 'escape') state.paused = !state.paused;
    else if (key === 'm') { state.muted = sound.toggleMute(); }
    else if (key === 'r') { startMatch(); }
  },
  onKeyRepeat(key) {
    if (key === 'arrowleft') { state.aimOffset = clamp(state.aimOffset - 2, -175, 175); invalidatePreview(); }
    if (key === 'arrowright') { state.aimOffset = clamp(state.aimOffset + 2, -175, 175); invalidatePreview(); }
    if (key === 'arrowup') { state.weight = clamp(state.weight + 2, WEIGHT.min, WEIGHT.max); invalidatePreview(); }
    if (key === 'arrowdown') { state.weight = clamp(state.weight - 2, WEIGHT.min, WEIGHT.max); invalidatePreview(); }
  },
  onKeyUp(key) {
    if (key === ' ') state.spaceHeld = false;
  },
});

// Deterministic screenshot scenes (?shot=cover|aim|sweep|scoring) freeze the
// simulation on a composed position; normal play starts at the title screen.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName && applyShotScene(state, shotName, { startMatch, refreshPreview, showBanner })) {
  state.shotMode = true;
  state.time = 2.35;
  refreshPreview();
} else {
  startMatch();
  state.phase = 'title';
  state.message = 'Welcome to Hammer & House. Click to start the match.';
}
requestAnimationFrame(frame);
