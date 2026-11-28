// Gobble Dash — the great turkey escape.
// Tuning constants for the runner. The turkey runs in place at a fixed x while
// the farmyard scrolls past; distance is measured in metres (10 px = 1 m).
// The run ends in freedom at the forest gate, GOAL_M, or in the farmer's pot.

/** Logical canvas size; the renderer scales this to the window. */
export const VIEW = { width: 960, height: 540 };
/** Ground line (top of the dirt track) in logical pixels. */
export const GROUND_Y = 452;
/** The turkey's fixed x position on screen. */
export const PLAYER_X = 170;
/** How far the turkey has to run to reach the forest gate and escape. */
export const GOAL_M = 1500;
/** Lives: three hits and the farmer catches the turkey. */
export const LIVES = 3;
/** Best score key in localStorage. */
export const BEST_KEY = 'gobble-dash-best';
/** Fixed simulation step, seconds. */
export const STEP = 1 / 60;
/** Pixels per metre, for the distance readout. */
export const PX_PER_M = 10;

/** The turkey's body, in logical pixels, and its movement. */
export const PLAYER = {
  width: 64,
  height: 58,
  /** Starting scroll speed, px/s; grows with distance. */
  baseSpeed: 260,
  /** Speed gained per metre of distance, px/s per m. */
  speedPerMetre: 0.11,
  /** Speed cap, px/s. */
  maxSpeed: 460,
  /** Jump take-off velocity, px/s (up is negative). */
  jumpVelocity: -950,
  /** Second jump in the air, a little weaker. */
  doubleJumpVelocity: -780,
  /** Gravity, px/s^2. */
  gravity: 2300,
  /** How long a slide lasts, seconds (re-triggered while held). */
  slideTime: 0.9,
  /** Invulnerable seconds after a hit. */
  invulnerableTime: 1.6,
};

/** Points. */
export const SCORE = {
  /** Per metre run. */
  perMetre: 1,
  /** Per corn cob eaten. */
  corn: 25,
  /** Per golden feather. */
  feather: 100,
  /** Bonus on escaping, plus this per second under par (par 150 s). */
  escapeBonus: 500,
  escapePerSecond: 10,
};
