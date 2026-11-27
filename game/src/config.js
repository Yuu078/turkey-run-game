// GOBBLE OR GONE — tuning constants and the three stages.
// One clear job: every number the rules use lives here, so balancing is one file.
// Logical field is 1280 x 720, top-down. The turkey escapes the farmyard, the
// barn and the kitchen in order; the farmer hunts in four states.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const BEST_KEY = 'gobble-or-gone-best';

export const PLAYER = {
  radius: 16,
  speed: 235,
  dashSpeed: 540,
  dashTime: 0.18,
  dashCooldown: 1.15,
  invulnerable: 2.0,
  // A dash is loud: the farmer hears it this far away and comes to look.
  dashNoise: 330,
};

export const FARMER = {
  radius: 20,
  patrolSpeed: 96,
  searchSpeed: 132,
  chaseSpeed: 238,
  // Vision cone: how far and how wide the farmer sees.
  sightRange: 285,
  sightHalfAngle: 0.62,
  // Closer than this, the farmer notices the turkey even out of the cone.
  nearSense: 72,
  // Seconds of no sight before a chase downgrades to searching the last seen spot.
  loseSightTime: 2.4,
  searchTime: 4.5,
  distractedTime: 1.4,
  // A tossed corn within this distance of the farmer breaks off a chase.
  decoyLureRange: 170,
  // How far a decoy pulls a patrolling or searching farmer.
  decoySmellRange: 310,
};

export const LIVES = 3;
export const DECOYS_PER_STAGE = 3;
export const CORN_POINTS = 50;
export const FEATHER_POINTS = 150;
export const STAGE_BONUS = 500;
// The oven hurts on touch; the carving knives patrol their lines.
export const KNIFE_RADIUS = 24;
export const HIDE_RADIUS = 48;

export const ALARM = { rise: 34, fall: 9, max: 100 };

// Stage layouts: walls are solid rectangles, hays are hiding spots (circles),
// ovens are hot rectangles, knives patrol straight lines, exit is the gate out.
export const STAGES = [
  {
    name: 'THE FARMYARD',
    sub: 'Stage 1 of 3 — slip past the farmer',
    floor: '#8aa653',
    floorAlt: '#7d9849',
    wallColor: '#8a6a42',
    farmerSpeed: 1.0,
    patrol: [
      { x: 200, y: 160 },
      { x: 1080, y: 160 },
      { x: 1080, y: 560 },
      { x: 200, y: 560 },
    ],
    walls: [
      { x: 0, y: 0, w: 1280, h: 26 },
      { x: 0, y: 694, w: 1280, h: 26 },
      { x: 0, y: 0, w: 26, h: 720 },
      { x: 1254, y: 0, w: 26, h: 720 },
      { x: 330, y: 220, w: 180, h: 26 },
      { x: 770, y: 220, w: 180, h: 26 },
      { x: 330, y: 470, w: 180, h: 26 },
      { x: 770, y: 470, w: 180, h: 26 },
      { x: 600, y: 330, w: 80, h: 80 },
    ],
    hays: [
      { x: 150, y: 620 },
      { x: 1130, y: 620 },
      { x: 640, y: 130 },
    ],
    ovens: [],
    knives: [],
    corn: [
      { x: 420, y: 130 }, { x: 860, y: 130 }, { x: 180, y: 370 },
      { x: 1100, y: 370 }, { x: 640, y: 560 }, { x: 420, y: 620 },
    ],
    feather: { x: 640, y: 370 },
    playerStart: { x: 640, y: 640 },
    farmerStart: { x: 640, y: 160 },
    exit: { x: 1150, y: 26, w: 104, h: 30 },
    exitLabel: 'GATE TO THE BARN',
  },
  {
    name: 'THE BARN',
    sub: 'Stage 2 of 3 — darker, faster, closer walls',
    floor: '#6b4f2e',
    floorAlt: '#5f4627',
    wallColor: '#4a3520',
    farmerSpeed: 1.14,
    patrol: [
      { x: 180, y: 200 },
      { x: 640, y: 120 },
      { x: 1100, y: 200 },
      { x: 1100, y: 560 },
      { x: 640, y: 620 },
      { x: 180, y: 560 },
    ],
    walls: [
      { x: 0, y: 0, w: 1280, h: 26 },
      { x: 0, y: 694, w: 1280, h: 26 },
      { x: 0, y: 0, w: 26, h: 720 },
      { x: 1254, y: 0, w: 26, h: 720 },
      { x: 260, y: 150, w: 26, h: 200 },
      { x: 994, y: 150, w: 26, h: 200 },
      { x: 260, y: 420, w: 26, h: 170 },
      { x: 994, y: 420, w: 26, h: 170 },
      { x: 480, y: 300, w: 320, h: 26 },
      { x: 480, y: 470, w: 120, h: 26 },
      { x: 680, y: 470, w: 120, h: 26 },
    ],
    hays: [
      { x: 130, y: 130 },
      { x: 1150, y: 130 },
    ],
    ovens: [],
    knives: [],
    corn: [
      { x: 400, y: 120 }, { x: 880, y: 120 }, { x: 640, y: 250 },
      { x: 180, y: 470 }, { x: 1100, y: 470 }, { x: 640, y: 640 },
    ],
    feather: { x: 940, y: 600 },
    playerStart: { x: 640, y: 640 },
    farmerStart: { x: 640, y: 120 },
    exit: { x: 26, y: 26, w: 104, h: 30 },
    exitLabel: 'DOOR TO THE KITCHEN',
  },
  {
    name: 'THE KITCHEN',
    sub: 'Final stage — ovens burn, knives patrol, the door is open',
    floor: '#b8a88f',
    floorAlt: '#ab9a80',
    wallColor: '#7d7468',
    farmerSpeed: 1.26,
    patrol: [
      { x: 300, y: 300 },
      { x: 980, y: 300 },
      { x: 980, y: 560 },
      { x: 300, y: 560 },
    ],
    walls: [
      { x: 0, y: 0, w: 1280, h: 26 },
      { x: 0, y: 694, w: 1280, h: 26 },
      { x: 0, y: 0, w: 26, h: 720 },
      { x: 1254, y: 0, w: 26, h: 720 },
      { x: 26, y: 380, w: 300, h: 26 },
      { x: 954, y: 380, w: 300, h: 26 },
      { x: 560, y: 430, w: 160, h: 26 },
    ],
    hays: [
      { x: 640, y: 600 },
    ],
    ovens: [
      { x: 120, y: 26, w: 220, h: 90 },
      { x: 940, y: 26, w: 220, h: 90 },
    ],
    knives: [
      { x1: 420, y1: 200, x2: 860, y2: 200, speed: 0.55, phase: 0 },
      { x1: 860, y1: 520, x2: 420, y2: 520, speed: 0.7, phase: 0.5 },
    ],
    corn: [
      { x: 200, y: 220 }, { x: 1080, y: 220 }, { x: 640, y: 300 },
      { x: 380, y: 620 }, { x: 900, y: 620 }, { x: 640, y: 480 },
    ],
    feather: { x: 640, y: 180 },
    playerStart: { x: 640, y: 640 },
    farmerStart: { x: 640, y: 300 },
    exit: { x: 588, y: 26, w: 104, h: 30 },
    exitLabel: 'FREEDOM — THE BACK DOOR',
  },
];
