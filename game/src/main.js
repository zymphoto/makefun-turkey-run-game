// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the farmyard. ?shot=start|play|end|escape (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_JUMP, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SLIDE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, audio.isMuted());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${LIVES} lives. Run 1500 metres to the forest.`);
  }

  function endGame(escaped) {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${Math.floor(world.state.score)}. Best ${best}.`);
    } else {
      audio.caught();
      announce(`Caught. Score ${Math.floor(world.state.score)}. Best ${best}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_JUMP) {
      if (world.state.player.jumps === 2) audio.doubleJump();
      else audio.jump();
    }
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Ouch! ${world.state.lives} ${world.state.lives === 1 ? 'life' : 'lives'} left. The farmer is closer!`);
    }
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const pressed = input.consume();
    if (pressed & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (pressed & (ACTION_JUMP | ACTION_CONFIRM | ACTION_RESTART)) startGame();
      // The title turkey runs along dodging, so the scene stays alive.
      world.step(STEP, autopilot(world.state, false));
      if (world.state.over || world.state.distancePx > 4000) world.reset();
    } else if (screen === SCREEN_PLAY) {
      if (pressed & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        accumulator += elapsed;
        let guard = 0;
        while (accumulator >= STEP && guard < 8) {
          const events = world.step(STEP, {
            jump: Boolean(pressed & ACTION_JUMP),
            slide: Boolean(pressed & ACTION_SLIDE) || input.slideHeld(),
          });
          pressed &= ~ACTION_JUMP;
          handleEvents(events);
          accumulator -= STEP;
          guard += 1;
          if (screen !== SCREEN_PLAY) break;
        }
        if (guard >= 8) accumulator = 0;
      }
    } else if (screen === SCREEN_PAUSED) {
      if (pressed & (ACTION_PAUSE | ACTION_JUMP | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        last = performance.now();
        announce('Playing.');
      }
    } else if (screen === SCREEN_OVER) {
      world.step(STEP, { jump: false, slide: false });
      if (pressed & (ACTION_JUMP | ACTION_CONFIRM | ACTION_RESTART)) startGame();
    }
    renderer.draw(world.state, screen, best, audio.isMuted());
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
