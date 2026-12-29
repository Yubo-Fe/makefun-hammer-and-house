// Hammer & House — shared constants: sheet geometry, teams, physics tuning.
// The sheet is drawn top-down: hack at the bottom, house at the top, exactly
// the way a skip reads the ice from the far end.

export const VIEW_W = 1280;
export const VIEW_H = 752;

// Sheet outline in view pixels. The playing surface sits between two dark
// arena panels that carry the scoreboard (left) and the shot controls (right).
export const SHEET = {
  left: 448,
  right: 832,
  top: 14,
  bottom: 738,
  get cx() { return (this.left + this.right) / 2; },
  get width() { return this.right - this.left; },
};

// The house: four concentric rings around the button, tee line through it.
export const HOUSE = {
  cx: SHEET.cx,
  cy: 158,
  ring12: 120, // outer ring radius (the "12-foot")
  ring8: 80,
  ring4: 42,
  button: 15,
};

export const TEE_Y = HOUSE.cy;
export const BACK_Y = HOUSE.cy - HOUSE.ring12 - 14; // back line, stones past it are out
export const HOG_Y = 552;                          // far hog line: a stone must cross it to stay
export const HACK_Y = 706;                         // delivery hack at the near end
export const DELIVERY = { x: SHEET.cx, y: 692 };   // where a thrown stone starts sliding

export const STONE_R = 15;
export const STONES_PER_END = 8;   // per team, alternating throws
export const MATCH_ENDS = 4;

// Ice physics, tuned so a draw-weight stone travels hack -> button in about
// four seconds and curls roughly a stone-and-a-half sideways on the way.
export const ICE = {
  friction: 62,        // px/s^2 of deceleration on clean ice
  curlAccel: 42,       // peak sideways acceleration from the turn, px/s^2
  curlFadeSpeed: 330,  // above this speed the stone barely curls; curl is late
  restitution: 0.93,   // stone-on-stone bounciness (granite is lively)
  stopSpeed: 4,        // below this a stone is at rest
  sweepFrictionMul: 0.52, // sweeping melts a film of water: far less drag
  sweepCurlMul: 0.3,      // ...and the line straightens while you sweep
};

// Delivery weight: initial speed in px/s. The meter the player sets maps onto
// this range; the labelled zones are the shots curlers actually call.
export const WEIGHT = {
  min: 150,
  max: 520,
  guard: 213,   // stops in front of the house, between hog and rings
  draw: 262,    // settles on the button
  hit: 372,     // take-out weight
  peel: 470,    // clears everything, including your own stone
};

export function weightLabel(speed) {
  if (speed < 198) return 'SHORT GUARD';
  if (speed < 238) return 'GUARD';
  if (speed < 288) return 'DRAW';
  if (speed < 335) return 'RAISE';
  if (speed < 435) return 'TAKE-OUT';
  return 'PEEL';
}

export const TEAMS = [
  {
    id: 0,
    name: 'AMBER',
    short: 'AMB',
    isPlayer: true,
    stone: '#f5a623',
    stoneDark: '#b97a10',
    stoneLight: '#ffd27a',
    ink: '#3a2403',
    panel: '#f5a623',
  },
  {
    id: 1,
    name: 'TEAL',
    short: 'TEA',
    isPlayer: false,
    stone: '#12b5a5',
    stoneDark: '#0a7a6e',
    stoneLight: '#7fe8db',
    ink: '#04332e',
    panel: '#12b5a5',
  },
];

export const COLORS = {
  arena: '#101827',
  arenaDeep: '#0a0f1a',
  panel: '#182238',
  panelEdge: '#2b3a5e',
  ice: '#eaf3fb',
  iceShade: '#d7e7f5',
  lineRed: '#d64550',
  lineBlue: '#2f6fd0',
  ringBlue: '#2f6fd0',
  ringRed: '#d64550',
  ink: '#eef4ff',
  inkDim: '#9db2d4',
  gold: '#ffc94d',
};

// Small deterministic RNG so the ice texture and crowd look the same on every
// load (and in every screenshot) without storing any image assets.
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
