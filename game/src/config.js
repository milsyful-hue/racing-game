// Laras' Sunset Grand Prix — every tuning number, colour, track and rival in one place.
// The race is a top-down view of the whole circuit on a fixed 1280x720 field, so the track
// shape, the car, the lap counter, the speed and the finish line are all visible at once.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a Grand Prix race. */
export const LAPS = 5;

/** Half the road's width in pixels; the racing line is the track centreline. */
export const ROAD_HALF = 34;

/** How far past the road edge a car may run before the barrier stops it. */
export const RUNOFF = 12;

/** The player's car: an orange coupe, the Comet Coupe, number 7. */
export const PLAYER_CAR = {
  length: 30,
  width: 16,
  accel: 380,
  brake: 700,
  reverseTop: 140,
  topSpeed: 450,
  nitroTop: 570,
  turnRate: 2.9,
  grip: 6.5,
};

/** Nitro Boost: Shift burns the meter for extra top speed and acceleration. */
export const NITRO = {
  max: 100,
  drain: 42,
  gainDrift: 14,
  gainDraft: 7,
  gainWrench: 35,
  minToFire: 12,
};

/** Drift Slide: brake + steer at speed slides the tail out, throws smoke and charges nitro. */
export const DRIFT = { minSpeed: 220, smokeEvery: 0.05 };

/** Slipstream Draft: tuck in close behind a rival and the air pulls you along. */
export const DRAFT = { range: 110, angle: 0.45, bonus: 46 };

/** Wrench Pickup: a golden wrench on the road repairs damage and refills nitro. */
export const WRENCH = { count: 6, respawn: 12, repair: 25 };

/** Scrapes and bumps: damage slows the car's top speed until a wrench repairs it. */
export const DAMAGE = { scrape: 5, bump: 9, maxPenalty: 0.22 };

export const PALETTE = {
  backdrop: '#1c2b1e',
  grass: '#3f7a3a',
  grassDark: '#356b31',
  sand: '#e8c98a',
  sea: '#2f7fa8',
  road: '#3a3f46',
  roadEdge: '#f5f0e1',
  centreDash: '#ffd94d',
  kerbRed: '#d23b2e',
  kerbWhite: '#f5f0e1',
  player: '#ff7a1a',
  playerDark: '#c85a00',
  text: '#fff8e7',
  muted: '#d8cdb4',
  panel: '#20242bdd',
  panelEdge: '#ffb347',
  gold: '#ffd94d',
  nitro: '#37c8ff',
  danger: '#ff5346',
  ok: '#7ee787',
};

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'laras-sunset-grand-prix.best';

/**
 * The three circuits. Each is a loop of control points the track builder smooths into a
 * closed racing line; the start/finish straight is the stretch leaving the first point.
 * Shapes you can remember: a coastal oval, a twisty palm grove, a ridge with a chicane.
 */
export const TRACKS = [
  {
    id: 'sunset-bay',
    name: 'Sunset Bay Circuit',
    blurb: 'Coastal oval, two hairpins, sea breeze on the back straight',
    points: [
      [320, 168], [620, 132], [930, 168], [1085, 350], [960, 545],
      [620, 582], [320, 545], [185, 350],
    ],
  },
  {
    id: 'palm-grove',
    name: 'Palm Grove Loop',
    blurb: 'Twisty S-curves through the palms — brake early, drift often',
    points: [
      [300, 215], [520, 138], [760, 215], [985, 158], [1075, 355],
      [885, 425], [985, 555], [640, 580], [420, 480], [200, 555], [185, 355],
    ],
  },
  {
    id: 'volcano-ridge',
    name: 'Volcano Ridge Run',
    blurb: 'Long straights and a sharp chicane under the old volcano',
    points: [
      [245, 200], [640, 128], [1045, 200], [1105, 420], [825, 560],
      [640, 438], [455, 560], [180, 420],
    ],
  },
];

/**
 * The Rival Field: five named drivers, each with a colour, a silhouette, a racing style
 * and a base pace. They are not clones — Bimo storms the straights, Nadia owns the
 * corners, Dimas wobbles, Sinta is metronomic and Agus wakes up on the last lap.
 */
export const RIVALS = [
  { name: 'Bimo "Badai" Pratama', short: 'BIMO', color: '#e5322d', dark: '#8f1d18', number: 11, pace: 0.95, corner: 0.92, wobble: 0.10, late: 1.00, body: 'muscle' },
  { name: 'Nadia "Kilau" Rahma', short: 'NADIA', color: '#19b8a6', dark: '#0d6e64', number: 22, pace: 0.94, corner: 1.06, wobble: 0.05, late: 1.00, body: 'sleek' },
  { name: 'Dimas "Bebek" Santoso', short: 'DIMAS', color: '#ffd21f', dark: '#a88600', number: 33, pace: 0.92, corner: 0.97, wobble: 0.28, late: 1.00, body: 'boxy' },
  { name: 'Sinta "Pelangi" Dewi', short: 'SINTA', color: '#9b59d0', dark: '#5e2f86', number: 44, pace: 0.93, corner: 1.00, wobble: 0.06, late: 1.04, body: 'sleek' },
  { name: 'Agus "Kura" Hidayat', short: 'AGUS', color: '#58b368', dark: '#2f6b3a', number: 55, pace: 0.90, corner: 0.96, wobble: 0.08, late: 1.10, body: 'muscle' },
];

/** Laras Wijaya, 24, mechanic-driver of Bengkel Senja, and her grandfather's Comet Coupe. */
export const HERO = {
  name: 'Laras Wijaya',
  car: 'Komet Jingga — the Comet Coupe',
  number: 7,
  story: 'Her grandfather built the Comet Coupe by hand. Tonight Laras races it in the Sunset Bay Grand Prix to save the family garage, Bengkel Senja, from being sold.',
};

/**
 * The Trophy Case: twelve achievements the race can award, checked at the finish and
 * whenever the moment happens. Each has a short name the finish screen can show.
 */
export const TROPHIES = [
  { id: 'podium', name: 'Sunset Podium', test: (r) => r.position <= 3 },
  { id: 'winner', name: 'Grand Prix Winner', test: (r) => r.position === 1 },
  { id: 'clean', name: 'Clean Lap', test: (r) => r.cleanLap },
  { id: 'draft', name: 'Draft Master', test: (r) => r.draftSeconds >= 5 },
  { id: 'drifter', name: 'Smoke Show', test: (r) => r.driftSeconds >= 6 },
  { id: 'nitro', name: 'Nitro Finish', test: (r) => r.finishedOnNitro },
  { id: 'overtake', name: 'Overtake Artist', test: (r) => r.overtakes >= 5 },
  { id: 'wrench', name: 'Pit Crew Friend', test: (r) => r.wrenches >= 4 },
  { id: 'fastlap', name: 'Fastest Lap', test: (r) => r.bestLapMs > 0 && r.bestLapMs <= 9000 },
  { id: 'flawless', name: 'Flawless — No Damage', test: (r) => r.maxDamage === 0 },
  { id: 'comeback', name: 'Last-to-First', test: (r) => r.wasLast && r.position === 1 },
  { id: 'hat-trick', name: 'Hat-Trick — 3 Tracks Won', test: () => false },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
