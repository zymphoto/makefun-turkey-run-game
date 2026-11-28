// The world: the turkey, the farmer, the obstacles and the farmyard scrolling
// past. The simulation runs in fixed 1/60 s steps and knows nothing about the
// screen — the renderer paints `state`. Everything the game does is seeded, so
// the same seed plays the same farmyard every time.
import {
  GOAL_M,
  GROUND_Y,
  LIVES,
  PLAYER,
  PLAYER_X,
  PX_PER_M,
  SCORE,
  STEP,
  VIEW,
} from './config.js';
import { intBetween, pick } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_ESCAPED = 4;
export const EVENT_PICKUP = 8;
export const EVENT_FEATHER = 16;
export const EVENT_JUMP = 32;

export const KIND_OVEN = 'oven';
export const KIND_FENCE = 'fence';
export const KIND_BALE = 'bale';
export const KIND_BRANCH = 'branch';
export const KIND_KNIFE = 'knife';
export const KIND_CORN = 'corn';
export const KIND_FEATHER = 'feather';

/** How far behind the turkey the farmer starts, in pixels. */
const FARMER_GAP_START = 150;
/** How much closer the farmer gets on every hit. */
const FARMER_GAIN_ON_HIT = 45;
/** How fast the gap opens back up while the turkey runs clean, px/s. */
const FARMER_FALL_BEHIND = 14;
/** Knife telegraph time before it falls, seconds. */
const KNIFE_TELEGRAPH = 0.55;
/** How long a stuck knife stays in the ground, seconds. */
const KNIFE_STUCK = 1.4;

function makePlayer() {
  return {
    /** Feet y, in logical pixels (GROUND_Y when running). */
    y: GROUND_Y,
    vy: 0,
    /** Jumps used since leaving the ground (0, 1 or 2). */
    jumps: 0,
    /** Seconds of slide left. */
    slide: 0,
    /** Seconds of invulnerability left. */
    invulnerable: 0,
    /** Run-cycle phase, for the legs. */
    phase: 0,
    /** Seconds since the last dust puff. */
    dust: 0,
  };
}

export function createWorld(random) {
  const state = {
    /** Pixels scrolled since the start of the run. */
    distancePx: 0,
    /** Seconds since the run started. */
    time: 0,
    score: 0,
    lives: LIVES,
    /** Pixels between the farmer and the turkey. */
    farmerGap: FARMER_GAP_START,
    /** True once the run has ended (caught or escaped). */
    over: false,
    /** 'caught' | 'escaped' | null. */
    ending: null,
    /** Seconds the end screen has been showing (for the confetti). */
    endTime: 0,
    player: makePlayer(),
    obstacles: [],
    pickups: [],
    particles: [],
    /** Ambient leaves drifting across the scene. */
    leaves: [],
    /** World-x of the next spawn. */
    nextSpawn: 900,
  };

  function speed() {
    const metres = state.distancePx / PX_PER_M;
    return Math.min(PLAYER.maxSpeed, PLAYER.baseSpeed + metres * PLAYER.speedPerMetre);
  }

  function playerBox() {
    const p = state.player;
    const sliding = p.slide > 0;
    const height = sliding ? 30 : PLAYER.height;
    // A little forgiveness: the box is inset from the drawn turkey, so a
    // jump that clears an obstacle by a feather reads as a clear.
    return {
      x: PLAYER_X + 8,
      y: p.y - height + 4,
      width: PLAYER.width - 16,
      height: height - 10,
    };
  }

  function spawnPattern(atX) {
    // atX is in world space (distance travelled); obstacles live in screen
    // space, so convert once here.
    const sx = atX - state.distancePx;
    const metres = state.distancePx / PX_PER_M;
    const roll = random();
    // Corn arcs often ride over a jumpable obstacle; knives appear once the
    // run is under way; branches need a slide and show up later.
    if (roll < 0.34) {
      const kind = pick(random, [KIND_OVEN, KIND_FENCE, KIND_BALE]);
      addObstacle(kind, sx);
      addCornArc(sx - 10);
      state.nextSpawn = atX + intBetween(random, 380, 560);
    } else if (roll < 0.52 && metres > 120) {
      // Knives land well ahead of the turkey (they need ~1.2 s to telegraph
      // and fall; at top speed the turkey covers ~650 px in that time), so
      // they are a stuck blade to jump, never a bolt from the blue.
      addObstacle(KIND_KNIFE, Math.max(sx, 700));
      state.nextSpawn = atX + intBetween(random, 420, 600);
    } else if (roll < 0.66 && metres > 260) {
      addObstacle(KIND_BRANCH, sx);
      addCornArc(sx + 60);
      state.nextSpawn = atX + intBetween(random, 400, 560);
    } else if (roll < 0.82) {
      addObstacle(pick(random, [KIND_FENCE, KIND_BALE]), sx);
      addObstacle(pick(random, [KIND_OVEN, KIND_FENCE]), sx + intBetween(random, 330, 420));
      state.nextSpawn = atX + intBetween(random, 640, 800);
    } else {
      // A breather: just corn, low and easy.
      addCornArc(sx);
      state.nextSpawn = atX + intBetween(random, 300, 420);
    }
    // A golden feather now and then, high up, worth a jump.
    if (random() < 0.12) {
      state.pickups.push({ kind: KIND_FEATHER, x: sx + intBetween(random, 0, 200), y: GROUND_Y - 190, taken: false });
    }
  }

  function addObstacle(kind, x) {
    if (kind === KIND_OVEN) state.obstacles.push({ kind, x, w: 84, h: 112, t: 0 });
    else if (kind === KIND_FENCE) state.obstacles.push({ kind, x, w: 70, h: 54, t: 0 });
    else if (kind === KIND_BALE) state.obstacles.push({ kind, x, w: 78, h: 66, t: 0 });
    else if (kind === KIND_BRANCH) state.obstacles.push({ kind, x, w: 90, h: 24, t: 0, y: GROUND_Y - 62 });
    else if (kind === KIND_KNIFE) {
      state.obstacles.push({ kind, x, w: 26, h: 86, t: 0, y: -140, state: 'telegraph', vy: 0 });
    }
  }

  function addCornArc(x) {
    // Three cobs in a little arc, the middle one high enough to jump for.
    const ys = [GROUND_Y - 60, GROUND_Y - 120, GROUND_Y - 60];
    for (let i = 0; i < 3; i += 1) {
      state.pickups.push({ kind: KIND_CORN, x: x + i * 52, y: ys[i], taken: false });
    }
  }

  function overlaps(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function obstacleBox(ob) {
    // Forgiving tops: clearing an obstacle by a feather counts as clearing it.
    if (ob.kind === KIND_KNIFE) {
      if (ob.state !== 'stuck') return null;
      return { x: ob.x, y: GROUND_Y - 56, width: ob.w, height: 56 };
    }
    if (ob.kind === KIND_BRANCH) return { x: ob.x, y: ob.y + 4, width: ob.w, height: ob.h - 4 };
    return { x: ob.x + 4, y: GROUND_Y - ob.h + 8, width: ob.w - 8, height: ob.h - 8 };
  }

  function hit() {
    const p = state.player;
    if (p.invulnerable > 0 || state.over) return EVENT_NONE;
    state.lives -= 1;
    state.farmerGap = Math.max(0, state.farmerGap - FARMER_GAIN_ON_HIT);
    p.invulnerable = PLAYER.invulnerableTime;
    p.vy = -260;
    if (p.y >= GROUND_Y) p.y = GROUND_Y - 1;
    if (state.lives <= 0 || state.farmerGap <= 0) {
      state.over = true;
      state.ending = 'caught';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    state.distancePx = 0;
    state.time = 0;
    state.score = 0;
    state.lives = LIVES;
    state.farmerGap = FARMER_GAP_START;
    state.over = false;
    state.ending = null;
    state.endTime = 0;
    state.player = makePlayer();
    state.obstacles = [];
    state.pickups = [];
    state.particles = [];
    state.leaves = [];
    state.nextSpawn = 900;
    for (let i = 0; i < 14; i += 1) {
      state.leaves.push({ x: random() * VIEW.width, y: random() * 260, s: 0.4 + random() * 0.8, drift: 12 + random() * 20 });
    }
  }

  /**
   * Advance the world one fixed step. `intent` is { jump: boolean, slide: boolean }.
   * Returns an EVENT_* bitmask.
   */
  function step(dt, intent) {
    let events = EVENT_NONE;
    const p = state.player;
    if (state.over) {
      state.endTime += dt;
      updateParticles(dt);
      return EVENT_NONE;
    }
    state.time += dt;
    const v = speed();
    state.speed = v;
    state.distancePx += v * dt;
    state.score += (v * dt) / PX_PER_M;

    // --- Player vertical motion -------------------------------------------
    const onGround = p.y >= GROUND_Y;
    if (intent.jump) {
      if (onGround) {
        p.vy = PLAYER.jumpVelocity;
        p.jumps = 1;
        p.slide = 0;
        p.y = GROUND_Y - 1;
        events |= EVENT_JUMP;
      } else if (p.jumps < 2) {
        p.vy = PLAYER.doubleJumpVelocity;
        p.jumps = 2;
        events |= EVENT_JUMP;
      }
    }
    if (intent.slide && onGround) {
      // Holding slide keeps the turkey low; it ends shortly after release.
      p.slide = PLAYER.slideTime;
    }
    if (p.slide > 0) p.slide -= dt;
    p.vy += PLAYER.gravity * dt;
    p.y += p.vy * dt;
    if (p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      p.vy = 0;
      p.jumps = 0;
    }
    if (p.invulnerable > 0) p.invulnerable -= dt;
    p.phase += dt * (onGround ? v / 34 : 4);
    p.dust -= dt;
    if (onGround && p.dust <= 0) {
      p.dust = 0.16;
      state.particles.push({ kind: 'dust', x: PLAYER_X + 6, y: GROUND_Y - 2, vx: -40 - random() * 30, vy: -20 - random() * 25, life: 0.5, max: 0.5, size: 5 + random() * 4 });
    }

    // --- The farmer --------------------------------------------------------
    if (state.farmerGap < FARMER_GAP_START) {
      state.farmerGap = Math.min(FARMER_GAP_START, state.farmerGap + FARMER_FALL_BEHIND * dt);
    }

    // --- Spawning ----------------------------------------------------------
    const ahead = state.distancePx + VIEW.width + 260;
    while (state.nextSpawn < ahead) spawnPattern(state.nextSpawn);

    // --- Obstacles: scroll, knives fall, collisions -----------------------
    const box = playerBox();
    for (let i = state.obstacles.length - 1; i >= 0; i -= 1) {
      const ob = state.obstacles[i];
      ob.x -= v * dt;
      ob.t += dt;
      if (ob.kind === KIND_KNIFE) {
        if (ob.state === 'telegraph' && ob.t >= KNIFE_TELEGRAPH) {
          ob.state = 'falling';
          ob.vy = 0;
        } else if (ob.state === 'falling') {
          ob.vy += 2600 * dt;
          ob.y += ob.vy * dt;
          if (ob.y >= GROUND_Y - 64) {
            ob.y = GROUND_Y - 64;
            ob.state = 'stuck';
            ob.t = 0;
            state.particles.push({ kind: 'dust', x: ob.x + 13, y: GROUND_Y - 2, vx: 0, vy: -30, life: 0.4, max: 0.4, size: 8 });
          }
        } else if (ob.state === 'stuck' && ob.t >= KNIFE_STUCK) {
          ob.state = 'gone';
        }
        // Landing on the turkey's head while it falls.
        if (ob.state === 'falling') {
          const fallingBox = { x: ob.x + 2, y: ob.y, width: ob.w - 4, height: 86 };
          if (overlaps(box, fallingBox)) {
            events |= hit();
            ob.state = 'stuck';
            ob.y = GROUND_Y - 64;
            ob.t = 0;
          }
        }
      }
      const obBox = obstacleBox(ob);
      if (obBox && overlaps(box, obBox)) {
        events |= hit();
        // Knock the turkey clear of a solid obstacle so it is not hit twice
        // by the same fence in one frame.
        if (ob.kind !== KIND_KNIFE) state.obstacles.splice(i, 1);
        if (state.over) break;
        continue;
      }
      if (ob.x < -160 || ob.state === 'gone') state.obstacles.splice(i, 1);
    }
    if (state.over) return events;

    // --- Pickups ------------------------------------------------------------
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pk = state.pickups[i];
      pk.x -= v * dt;
      if (pk.taken || pk.x < -60) {
        state.pickups.splice(i, 1);
        continue;
      }
      const pkBox = { x: pk.x - 16, y: pk.y - 16, width: 32, height: 32 };
      if (overlaps(box, pkBox)) {
        pk.taken = true;
        if (pk.kind === KIND_CORN) {
          state.score += SCORE.corn;
          events |= EVENT_PICKUP;
        } else {
          state.score += SCORE.feather;
          p.invulnerable = Math.max(p.invulnerable, 1.2);
          events |= EVENT_FEATHER;
        }
        state.pickups.splice(i, 1);
      }
    }

    // --- Escape? ------------------------------------------------------------
    if (state.distancePx / PX_PER_M >= GOAL_M) {
      state.over = true;
      state.ending = 'escaped';
      const par = 150;
      const bonus = SCORE.escapeBonus + Math.max(0, Math.round((par - state.time) * SCORE.escapePerSecond));
      state.score += bonus;
      for (let i = 0; i < 90; i += 1) {
        state.particles.push({
          kind: 'confetti',
          x: random() * VIEW.width,
          y: -20 - random() * 60,
          vx: (random() - 0.5) * 60,
          vy: 180 + random() * 160,
          life: 2.5 + random(),
          max: 3,
          size: 5 + random() * 5,
          color: pick(random, ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#e67e22']),
        });
      }
      events |= EVENT_ESCAPED | EVENT_OVER;
      return events;
    }

    updateParticles(dt);
    updateLeaves(dt, v);
    return events;
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.kind === 'confetti') pt.vy += 30 * dt;
      if (pt.life <= 0 || pt.y > VIEW.height + 20) state.particles.splice(i, 1);
    }
  }

  function updateLeaves(dt, v) {
    for (const leaf of state.leaves) {
      leaf.x -= (v * 0.12 + leaf.drift) * dt;
      leaf.y += 14 * dt + Math.sin((state.time + leaf.x) * 0.02) * 8 * dt;
      if (leaf.x < -20) {
        leaf.x = VIEW.width + 10;
        leaf.y = random() * 240;
      }
      if (leaf.y > 320) leaf.y = 10;
    }
  }

  reset();

  return {
    state,
    step,
    reset,
    speed,
    playerBox,
    /** Metres run so far. */
    metres() {
      return state.distancePx / PX_PER_M;
    },
    /** 0..1 progress toward the forest gate. */
    progress() {
      return Math.min(1, state.distancePx / (GOAL_M * PX_PER_M));
    },
  };
}
