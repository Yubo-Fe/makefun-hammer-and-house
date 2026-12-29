// Curling rules: who is counting, how an end is scored, who holds the hammer
// next, and the free guard zone that protects early guards from take-outs.

import { HOUSE, STONE_R, TEE_Y, HOG_Y } from './config.js';

export function distanceToButton(s) {
  return Math.hypot(s.x - HOUSE.cx, s.y - HOUSE.cy);
}

// A stone counts as "in the house" if any part of it touches the 12-foot ring.
export function inHouse(s) {
  return s.inPlay && distanceToButton(s) <= HOUSE.ring12 + STONE_R;
}

export function stonesInHouse(stones) {
  return stones
    .filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

// The team sitting shot stone (closest to the button), or -1 for a blank house.
export function shotTeam(stones) {
  const ranked = stonesInHouse(stones);
  return ranked.length ? ranked[0].team : -1;
}

// Score an end: the team with shot stone scores one point for every stone of
// theirs closer to the button than the opponent's best. A blank end (nobody
// in the house) scores nothing and the hammer stays where it is.
export function scoreEnd(stones) {
  const ranked = stonesInHouse(stones);
  if (!ranked.length) return { team: -1, points: 0, counting: [] };
  const winner = ranked[0].team;
  const counting = [];
  for (const s of ranked) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Hammer for the next end: it passes to the team that did not score. On a
// blank end the hammer is retained — the reward for blanking on purpose.
export function hammerAfterEnd(currentHammer, scoredTeam) {
  if (scoredTeam === -1) return currentHammer;
  return 1 - scoredTeam;
}

// Free guard zone: the ice between the far hog line and the tee line, outside
// the house. Until the fifth stone of the end is delivered, an opponent's
// guard sitting there may not be removed from play.
export function inFreeGuardZone(s) {
  return s.inPlay && !inHouse(s) && s.y < HOG_Y && s.y > TEE_Y;
}

export function freeGuardZoneActive(stonesDeliveredThisEnd) {
  return stonesDeliveredThisEnd < 4;
}

// Did this delivery illegally remove a protected guard? `before` is a snapshot
// of stone positions taken before the throw; a guard that was in the zone and
// is now out of play means the shot is void and the stones are restored.
export function guardViolation(before, stones, throwingTeam, deliveredCount) {
  if (!freeGuardZoneActive(deliveredCount)) return null;
  for (const snap of before) {
    if (snap.team === throwingTeam || !snap.inPlay) continue;
    const wasGuard = !snap.inHouse && snap.y < HOG_Y && snap.y > TEE_Y;
    if (!wasGuard) continue;
    const now = stones.find((s) => s.id === snap.id);
    if (now && !now.inPlay) return now;
  }
  return null;
}

export function snapshotStones(stones) {
  return stones.map((s) => ({
    id: s.id, team: s.team, x: s.x, y: s.y,
    inPlay: s.inPlay, inHouse: inHouse(s),
  }));
}

export function restoreStones(stones, snapshot) {
  for (const snap of snapshot) {
    const s = stones.find((st) => st.id === snap.id);
    if (!s) continue;
    s.x = snap.x; s.y = snap.y;
    s.vx = 0; s.vy = 0; s.moving = false;
    s.inPlay = snap.inPlay;
  }
}

// Whose throw is it? The team without the hammer leads off each end, then
// they alternate; the hammer team always throws the last stone.
export function teamToThrow(hammer, stonesThrownThisEnd) {
  const lead = 1 - hammer;
  return stonesThrownThisEnd % 2 === 0 ? lead : hammer;
}

export function stonesRemaining(stones, team) {
  return stones.filter((s) => s.team === team && !s.delivered).length;
}
