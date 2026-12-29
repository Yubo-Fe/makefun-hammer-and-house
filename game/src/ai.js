// The Teal skip: a shot planner that actually reads the house. It builds a
// menu of real curling shots — draws, guards, freezes, take-outs, peels —
// simulates every one on the same physics the player slides on, scores the
// resulting position, and calls the best. A little execution wobble keeps it
// human: it can miss, and late in a match it plays braver with the hammer.

import { HOUSE, WEIGHT, clamp } from './config.js';
import { simulateShot } from './physics.js';
import { scoreEnd, stonesInHouse, distanceToButton, inHouse } from './rules.js';

// Value of a position from `team`'s point of view, in rough "points".
// Shot stone and counting stones dominate; guards in front of your own
// counters and stones buried behind cover add a little; opponent stones
// sitting open in the rings subtract.
export function evaluatePosition(stones, team) {
  const { team: scorer, points } = scoreEnd(stones);
  let value = 0;
  if (scorer === team) value += points * 1.0;
  else if (scorer !== -1) value -= points * 1.0;

  for (const s of stones) {
    if (!s.inPlay) continue;
    const d = distanceToButton(s);
    const mine = s.team === team;
    if (inHouse(s)) {
      const closeness = 1 - d / (HOUSE.ring12 + 15);
      value += (mine ? 1 : -1) * (0.12 + closeness * 0.3);
    } else if (s.y > HOUSE.cy && s.y < HOUSE.cy + 260 && Math.abs(s.x - HOUSE.cx) < 95) {
      // A guard on the centre line in front of the house.
      value += (mine ? 1 : -1) * 0.16;
    }
  }
  return value;
}

function aimForTarget(targetX, targetY, speed, turn) {
  // Invert the curl: a stone bends sideways late, so aim off to the side the
  // turn will bring it back from. Slower (draw) weight curls more.
  const travel = Math.max(0, 692 - targetY);
  // Measured on this ice: a draw bends ~46px, hit weight runs almost straight.
  const curlAmount = clamp(46 * Math.pow(262 / speed, 7), 2, 54) * (travel / 540);
  return (targetX - HOUSE.cx) - turn * curlAmount;
}

function candidateShots(stones, team, ctx) {
  const shots = [];
  const ranked = stonesInHouse(stones);
  const oppBest = ranked.find((s) => s.team !== team);
  const myBest = ranked.find((s) => s.team === team);
  const iAmShot = ranked.length && ranked[0].team === team;

  const add = (kind, targetX, targetY, speed, label) => {
    for (const turn of [1, -1]) {
      shots.push({ kind, turn, speed, label, aim: aimForTarget(targetX, targetY, speed, turn) });
    }
  };

  // Draws: to the button, or buried behind a guard / beside shot stone.
  add('draw', HOUSE.cx, HOUSE.cy, WEIGHT.draw, 'draw to the button');
  add('draw', HOUSE.cx - 34, HOUSE.cy + 26, WEIGHT.draw + 6, 'draw top four');
  add('draw', HOUSE.cx + 34, HOUSE.cy + 26, WEIGHT.draw + 6, 'draw top four');
  add('draw', HOUSE.cx, HOUSE.cy - 44, WEIGHT.draw + 14, 'draw back of the house');
  if (myBest) add('freeze', myBest.x, myBest.y + 34, WEIGHT.draw - 4, 'freeze to shot stone');

  // Guards: centre line in front of the house, or corner guards for a split.
  add('guard', HOUSE.cx, HOUSE.cy + 168, WEIGHT.guard, 'centre guard');
  add('guard', HOUSE.cx - 78, HOUSE.cy + 128, WEIGHT.guard + 8, 'corner guard');
  add('guard', HOUSE.cx + 78, HOUSE.cy + 128, WEIGHT.guard + 8, 'corner guard');

  // Hits on the opponent's best stone: nose hit to remove, or peel weight.
  if (oppBest) {
    add('takeout', oppBest.x, oppBest.y, WEIGHT.hit, 'take-out');
    add('takeout', oppBest.x, oppBest.y, WEIGHT.hit + 42, 'hit and roll');
    add('peel', oppBest.x, oppBest.y, WEIGHT.peel, 'peel');
    // Runback / raise through a guard sitting in front of it.
    const guardInFront = stones.find((s) => s.inPlay && s.team !== team &&
      Math.abs(s.x - oppBest.x) < 26 && s.y > oppBest.y && s.y < oppBest.y + 190);
    if (guardInFront) add('raise', guardInFront.x, guardInFront.y, WEIGHT.hit + 18, 'raise take-out');
  }

  // Clearing a centre guard when we are lying shot and want the path open,
  // or when the opponent is hiding behind one.
  const centreGuard = stones.find((s) => s.inPlay && s.team !== team && !inHouse(s) &&
    Math.abs(s.x - HOUSE.cx) < 40 && s.y > HOUSE.cy + 60 && s.y < HOUSE.cy + 280);
  if (centreGuard && (iAmShot || ctx.stonesLeft <= 3)) {
    add('peel', centreGuard.x, centreGuard.y, WEIGHT.peel - 30, 'clear the guard');
  }

  return shots;
}

// Plan one AI delivery. ctx: { stonesLeft, hammerMine, scoreDiff, end }.
export function planAiShot(stones, team, ctx) {
  const base = evaluatePosition(stones, team);
  const candidates = candidateShots(stones, team, ctx);
  let best = null;

  for (const shot of candidates) {
    const sim = simulateShot(stones, shot.aim, shot.speed, shot.turn, { team });
    const result = sim.stones.filter((s) => s.id !== -1 || true);
    let value = evaluatePosition(result, team);

    // Situational taste: with hammer and last stone, chase the deuce; without
    // hammer late, a steal matters more than a blank; never give up a big end
    // by leaving the house wide open when a peel keeps it clean.
    const { team: scorer, points } = scoreEnd(result);
    if (ctx.stonesLeft === 1 && ctx.hammerMine && scorer === team) value += points * 0.22;
    if (ctx.stonesLeft === 1 && !ctx.hammerMine && scorer === team) value += 0.35;
    if (scorer !== -1 && scorer !== team && points >= 3) value -= 0.5;
    if (shot.kind === 'guard' && ctx.stonesLeft <= 2) value -= 0.25;
    // Prefer keeping our thrown stone in play on draws and hits.
    if (sim.thrown.inPlay && inHouse(sim.thrown)) value += 0.08;

    value += (Math.random() - 0.5) * 0.05; // tie-break variety
    if (!best || value > best.value) best = { ...shot, value, base };
  }

  // Execution wobble: the skip calls it right, the thrower is only human.
  const wobble = ctx.pressure ? 5.5 : 3.6;
  best.aim += (Math.random() - 0.5) * 2 * wobble;
  best.speed += (Math.random() - 0.5) * 2 * wobble * 1.15;
  return best;
}
