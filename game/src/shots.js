// Deterministic screenshot scenes. Loading the game with ?shot=cover (or
// aim / sweep / scoring) freezes a composed mid-match position so the maker
// can photograph real renders: a crowded house with the brush trail down, the
// delivery call with its predicted curl, hard sweeping, and an end being
// counted. Normal play never touches this file's scenes.

import { WEIGHT } from './config.js';
import { stonesInHouse } from './rules.js';

function place(state, team, x, y, angle = 0.4) {
  const stone = state.stones.find((s) => s.team === team && !s.delivered);
  if (!stone) return null;
  stone.delivered = true;
  stone.inPlay = true;
  stone.x = x; stone.y = y;
  stone.angle = angle;
  return stone;
}

function removed(state, team) {
  const stone = state.stones.find((s) => s.team === team && !s.delivered);
  if (stone) { stone.delivered = true; stone.inPlay = false; }
}

// A polished brush trail curving up the sheet behind a swept stone.
function layTrail(state, points) {
  state.trail = [];
  const steps = 46;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Quadratic blend through the three control points.
    const [a, b, c] = points;
    const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * b.x + t * t * c.x;
    const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * b.y + t * t * c.y;
    state.trail.push({ x, y, life: 0.35 + t * 0.65, phase: i * 0.9 });
  }
}

function baseMatch(state, api, { end, hammer, endScores, totals }) {
  api.startMatch();
  state.end = end;
  state.hammer = hammer;
  state.endScores = endScores;
  state.totals = totals;
  state.banner = null;
}

function markShotStone(state) {
  const ranked = stonesInHouse(state.stones);
  state.shotId = ranked.length ? ranked[0].id : -1;
}

function coverScene(state, api) {
  baseMatch(state, api, {
    end: 3, hammer: 0,
    endScores: [[3, 0], [0, 2]], totals: [3, 2],
  });
  // A crowded house in end 3: Amber lying two, Teal guards up, and Amber's
  // sixth stone sliding in under the brooms with the hammer still to come.
  place(state, 0, 626, 144, -0.5);   // Amber shot stone, top of the button
  place(state, 1, 664, 136, 0.7);    // Teal second
  place(state, 0, 602, 184, 0.2);    // Amber counting second
  place(state, 1, 650, 198, -0.9);   // Teal in the four-foot
  place(state, 0, 682, 172, 1.1);    // Amber on the eight-foot edge
  place(state, 1, 594, 118, 0.4);    // Teal back of the house
  place(state, 1, 616, 302, -0.3);   // Teal centre guard
  place(state, 0, 668, 356, 0.8);    // Amber corner guard
  place(state, 1, 706, 128, -1.2);   // Teal wide in the twelve
  removed(state, 1);                 // a Teal stone already taken out
  const sliding = place(state, 0, 634, 474, -0.55);
  sliding.vx = 7; sliding.vy = -168; sliding.moving = true; sliding.turn = 1;
  state.currentStone = sliding;
  state.thrownCount = 11;
  state.turnTeam = 0;
  state.phase = 'sliding';
  state.sweeping = true;
  state.sweepPower = 0.92;
  state.fgzActive = false;
  state.weight = WEIGHT.draw + 4;
  state.turn = 1;
  state.aimOffset = -44;
  layTrail(state, [{ x: 618, y: 664 }, { x: 606, y: 566 }, { x: 632, y: 500 }]);
  state.message = 'SWEEP! Amber lying 2 in end 3, hammer in hand — hold the line straight.';
  markShotStone(state);
}

function aimScene(state, api) {
  baseMatch(state, api, {
    end: 2, hammer: 1,
    endScores: [[2], [0]], totals: [2, 0],
  });
  // Calling a draw around the centre guard: aim left, in-turn bends it back
  // to the button. The dotted preview shows the late curl.
  place(state, 1, 648, 148, 0.6);    // Teal shot stone
  place(state, 0, 610, 170, -0.4);   // Amber second
  place(state, 1, 648, 316, 0.9);    // Teal centre guard
  place(state, 0, 674, 384, -0.8);   // Amber corner guard
  place(state, 1, 692, 126, 0.1);    // Teal in the eight
  place(state, 0, 562, 238, 1.3);    // Amber wide on the twelve
  state.thrownCount = 6;
  state.turnTeam = 0;
  state.phase = 'aim';
  state.fgzActive = false;
  state.weight = WEIGHT.draw + 4;
  state.turn = 1;
  state.aimOffset = -66;
  state.message = 'Your call: draw around the guard. Aim left, in-turn curls it back to the button.';
  markShotStone(state);
  api.refreshPreview();
}

function sweepScene(state, api) {
  baseMatch(state, api, {
    end: 4, hammer: 1,
    endScores: [[3, 0, 2], [0, 4, 0]], totals: [5, 4],
  });
  // Final end, one point in it: Amber's draw is on its way and the brooms
  // are working to straighten it past the guard.
  place(state, 1, 652, 142, -0.6);   // Teal shot stone
  place(state, 0, 612, 178, 0.5);    // Amber second
  place(state, 1, 678, 190, 1.0);    // Teal counting
  place(state, 0, 650, 288, -0.2);   // Amber guard
  place(state, 1, 598, 116, 0.8);    // Teal back house
  place(state, 0, 700, 156, -1.1);   // Amber wide
  removed(state, 0); removed(state, 1);
  const sliding = place(state, 0, 616, 486, -0.5);
  sliding.vx = 10; sliding.vy = -192; sliding.moving = true; sliding.turn = 1;
  state.currentStone = sliding;
  state.thrownCount = 13;
  state.turnTeam = 0;
  state.phase = 'sliding';
  state.sweeping = true;
  state.sweepPower = 1;
  state.fgzActive = false;
  state.weight = WEIGHT.draw;
  state.turn = 1;
  state.aimOffset = -52;
  layTrail(state, [{ x: 612, y: 676 }, { x: 594, y: 588 }, { x: 614, y: 514 }]);
  api.showBanner('SWEEP! HARD!', 'Straightening the line — draw weight to the button.', '#ffc94d');
  state.message = 'Final end, Amber up one. Sweeping straightens the line and carries it farther.';
  markShotStone(state);
}

function scoringScene(state, api) {
  baseMatch(state, api, {
    end: 3, hammer: 0,
    endScores: [[2, 0, 3], [0, 2, 0]], totals: [5, 2],
  });
  // End 3 counted: three Amber stones beat Teal's best, badges on the
  // counters, hammer about to change hands.
  const c1 = place(state, 0, 634, 150, -0.4);
  const c2 = place(state, 0, 606, 176, 0.6);
  const c3 = place(state, 0, 668, 178, 1.0);
  place(state, 1, 692, 128, -0.7);   // Teal best, beaten by all three
  place(state, 1, 588, 128, 0.3);
  place(state, 0, 640, 226, -1.0);   // Amber top house, not counting
  place(state, 1, 716, 196, 0.9);
  place(state, 0, 622, 318, 0.2);    // guards left standing
  place(state, 1, 664, 368, -0.5);
  place(state, 1, 580, 210, 1.2);
  place(state, 0, 706, 252, -0.3);
  removed(state, 0); removed(state, 0); removed(state, 1); removed(state, 1); removed(state, 1);
  state.counting = [c1, c2, c3];
  state.thrownCount = 16;
  state.turnTeam = 0;
  state.phase = 'scoring';
  state.fgzActive = false;
  state.weight = WEIGHT.draw;
  state.turn = 1;
  state.aimOffset = -30;
  api.showBanner('AMBER SCORES 3!', 'Three counters in end 3. Hammer passes to Teal.', '#f5a623');
  state.message = 'Amber takes three. Score: Amber 5 — 2 Teal, one end to play.';
  markShotStone(state);
}

export function applyShotScene(state, name, api) {
  const scenes = {
    cover: coverScene,
    aim: aimScene,
    sweep: sweepScene,
    scoring: scoringScene,
  };
  const scene = scenes[name];
  if (!scene) return false;
  scene(state, api);
  return true;
}
