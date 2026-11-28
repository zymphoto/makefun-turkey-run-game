// The screenshot scenes behind ?shot=start|play|end|escape. Each one plays the
// real rules forward from a fresh world, steered by an autopilot, so the frame
// is what a real game looks like and the same seed always gives the same frame.
// The play pilot jumps obstacles and slides branches; the end pilot is reckless
// and gets caught; the escape pilot runs the whole 1,500 m.
import { GROUND_Y, PLAYER_X, STEP } from './config.js';
import { EVENT_OVER, KIND_BRANCH, KIND_KNIFE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const ESCAPE_LIMIT_SECONDS = 1200;
const SAMPLE = 1 / 30;

/** The next obstacle the turkey will meet, if any. */
function nextThreat(state) {
  let best = null;
  for (const ob of state.obstacles) {
    // A knife still telegraphing or falling will be a stuck blade by the
    // time the turkey reaches it; only a stuck one is a threat.
    if (ob.kind === KIND_KNIFE && ob.state !== 'stuck') continue;
    if (ob.x + ob.w < PLAYER_X - 20) continue;
    if (best === null || ob.x < best.x) best = ob;
  }
  return best;
}

/** Decide jump/slide for this step. `reckless` ignores knives and jumps late. */
export function autopilot(state, reckless) {
  const p = state.player;
  const onGround = p.y >= GROUND_Y;
  const threat = nextThreat(state);
  if (!threat) return { jump: false, slide: false };
  const gap = threat.x - PLAYER_X;
  if (threat.kind === KIND_BRANCH) {
    // Slide under the branch once it is close; jumping into it hurts.
    if (onGround && gap < 190 && gap > -40) return { jump: false, slide: true };
    return { jump: false, slide: false };
  }
  // Jumpable obstacle: jump so the apex (0.41 s after take-off) is over the
  // obstacle — jump distance grows with speed. A reckless pilot jumps far too
  // late and clips everything.
  const jumpAt = reckless ? 35 : (state.speed || 260) * 0.45;
  if (onGround && gap < jumpAt && gap > -30) return { jump: true, slide: false };
  // Still airborne and another obstacle is coming up fast: spend the double
  // jump to stay up over the chain instead of landing on it.
  if (!onGround && p.jumps === 1 && !reckless && p.vy > -100 && gap < 280 && gap > -30) {
    return { jump: true, slide: false };
  }
  return { jump: false, slide: false };
}

/**
 * Set `world` to the named scene (start, play, end or escape; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end' && name !== 'escape') {
    // The title scene: the turkey runs along dodging, so the backdrop is a
    // live game, not a turkey standing in a fence.
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, false));
      if (world.state.over) break;
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const reckless = name === 'end';
  const limit = name === 'escape' ? ESCAPE_LIMIT_SECONDS : name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, reckless));
    if (events & EVENT_OVER) break;
    // The play scene is a slice of a good run, not the whole race.
    if (name === 'play' && index >= PLAY_SECONDS / STEP) break;
  }
  // Let an end scene settle: confetti falls into view on an escape, dust
  // settles on a catch, before the screenshot is taken.
  if (world.state.over) {
    for (let index = 0; index < 90; index += 1) {
      world.step(STEP, { jump: false, slide: false });
    }
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
