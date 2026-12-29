// Stone physics: friction, late curl from the turn, sweeping, and elastic
// stone-on-stone collisions. One integrator drives the live game, the aim
// preview dots, and the AI's shot search, so what you preview is what slides.

import { ICE, STONE_R, SHEET, BACK_Y, HOG_Y, DELIVERY, clamp } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    turn: 1,          // +1 curls right (clockwise handle), -1 curls left
    angle: 0,         // handle orientation, rotates as the stone curls
    spin: 0,
    moving: false,
    inPlay: true,
    delivered: false, // has this stone been thrown this end?
    justThrown: false,
    crossedHog: false,
  };
}

export function cloneStone(s) {
  return { ...s };
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

// Launch a stone from the hack: aimX is the lateral offset of the aim line at
// the house, speed is the called weight, turn picks the curl direction.
export function launchStone(stone, aimOffsetX, speed, turn) {
  const targetX = DELIVERY.x + aimOffsetX;
  const targetY = DELIVERY.y - 540;
  const dx = targetX - DELIVERY.x;
  const dy = targetY - DELIVERY.y;
  const len = Math.hypot(dx, dy);
  stone.x = DELIVERY.x;
  stone.y = DELIVERY.y;
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.turn = turn;
  stone.angle = turn > 0 ? -0.6 : 0.6;
  stone.spin = turn * 0.55;
  stone.moving = true;
  stone.inPlay = true;
  stone.delivered = true;
  stone.justThrown = true;
  stone.crossedHog = false;
}

// Advance every moving stone by dt seconds. `sweeping` applies to the stone
// currently being delivered (the one the brooms are working on): less drag,
// straighter line. Returns impact events for sound and spray particles.
export function stepPhysics(stones, dt, sweeping, sweptStone) {
  const impacts = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (!s.inPlay || !s.moving) continue;
      integrateStone(s, h, sweeping && s === sweptStone);
    }
    resolveCollisions(stones, impacts);
  }
  for (const s of stones) {
    if (s.inPlay && s.moving && stoneSpeed(s) < ICE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false; s.spin = 0;
    }
    if (s.inPlay && s.justThrown && s.y < HOG_Y) s.crossedHog = true;
  }
  return impacts;
}

function integrateStone(s, dt, swept) {
  const speed = stoneSpeed(s);
  if (speed <= 0) { s.moving = false; return; }
  const ux = s.vx / speed;
  const uy = s.vy / speed;

  // Curl: the turn bites harder as the stone slows, which is why a curling
  // stone runs straight early and bends late, near the house.
  const lateFactor = clamp(1 - speed / ICE.curlFadeSpeed, 0, 1);
  let curl = ICE.curlAccel * lateFactor * lateFactor * s.turn;
  if (swept) curl *= ICE.sweepCurlMul;
  // Sideways acceleration, perpendicular to travel. Travelling up-sheet
  // (uy < 0), a positive turn bends the stone to the right.
  s.vx += -uy * curl * dt;
  s.vy += ux * curl * dt;

  // Friction opposes motion; sweeping cuts it roughly in half.
  let drag = ICE.friction * (swept ? ICE.sweepFrictionMul : 1);
  const newSpeed = Math.max(0, speed - drag * dt);
  const scale = speed > 0 ? newSpeed / speed : 0;
  s.vx *= scale;
  s.vy *= scale;

  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * clamp(speed / 200, 0.25, 1);
}

function resolveCollisions(stones, impacts) {
  const minDist = STONE_R * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      // Separate the overlap so stones never interpenetrate.
      const push = (minDist - d) / 2 + 0.01;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = (rel * (1 + ICE.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) >= ICE.stopSpeed;
      b.moving = stoneSpeed(b) >= ICE.stopSpeed;
      // A struck stone keeps a whisper of the shooter's turn.
      b.turn = a.turn;
      b.spin = a.spin * 0.4;
      if (rel > 18) impacts.push({ x: a.x + nx * STONE_R, y: a.y + ny * STONE_R, power: rel });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving);
}

// A stone is out of play when it leaves the sheet sideways, passes the back
// line, or (for the thrown stone) fails to cross the far hog line. Stones
// still sliding are judged only once everything stops, except side exits.
export function markOutOfPlay(stones) {
  const removed = [];
  for (const s of stones) {
    if (!s.inPlay) continue;
    const sideOut = s.x < SHEET.left - 6 || s.x > SHEET.right + 6;
    const backOut = s.y < BACK_Y - STONE_R;
    if (sideOut || backOut) {
      s.inPlay = false; s.moving = false; s.vx = 0; s.vy = 0;
      removed.push(s);
    }
  }
  return removed;
}

export function removeHoggedStone(stones) {
  // The thrown stone must fully cross the far hog line and stay in play.
  for (const s of stones) {
    if (s.inPlay && s.justThrown && s.y - STONE_R > HOG_Y) {
      s.inPlay = false;
      return s;
    }
  }
  return null;
}

// Simulate a delivery without touching the real stones: used for the aim
// preview dots and by the AI. Stops at the first collision for the preview
// (the honest part of the shot), or runs to rest for the AI.
export function simulateShot(stones, aimOffsetX, speed, turn, options = {}) {
  const ghost = stones.filter((s) => s.inPlay).map(cloneStone);
  const thrown = makeStone(options.team ?? 0, DELIVERY.x, DELIVERY.y);
  thrown.id = -1;
  launchStone(thrown, aimOffsetX, speed, turn);
  ghost.push(thrown);
  const path = [];
  const dt = 1 / 120;
  let firstHit = null;
  let t = 0;
  while (t < 14) {
    const before = ghost.map((s) => ({ x: s.x, y: s.y }));
    const impacts = stepPhysics(ghost, dt, false, null);
    markOutOfPlay(ghost);
    t += dt;
    if (path.length === 0 || dist2(path[path.length - 1], thrown) > 17 * 17) {
      path.push({ x: thrown.x, y: thrown.y });
    }
    if (impacts.length && !firstHit) {
      firstHit = impacts[0];
      if (options.stopAtHit) break;
    }
    if (!anyMoving(ghost)) break;
    void before;
  }
  return { path, stones: ghost, thrown, firstHit };
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}
