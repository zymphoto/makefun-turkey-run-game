// Keyboard and pointer input. One-shot presses (jump, slide, start, pause,
// restart) are consumed once, so holding space does not keep jumping forever.
// Mouse and touch: a tap / click on the canvas jumps (and starts or restarts
// the game from the title and end screens).
export const ACTION_JUMP = 1;
export const ACTION_SLIDE = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_PAUSE = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;

const KEY_ACTIONS = {
  Space: ACTION_JUMP,
  ArrowUp: ACTION_JUMP,
  KeyW: ACTION_JUMP,
  ArrowDown: ACTION_SLIDE,
  KeyS: ACTION_SLIDE,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  let pressed = 0;
  let slideHeld = false;
  let pointerJump = false;

  function onKeyDown(event) {
    const action = KEY_ACTIONS[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (event.repeat) return;
    pressed |= action;
    if (action === ACTION_SLIDE) slideHeld = true;
  }
  function onKeyUp(event) {
    if (event.code === 'ArrowDown' || event.code === 'KeyS') slideHeld = false;
  }
  function onPointerDown(event) {
    // A tap anywhere on the canvas is a jump; buttons handle themselves.
    if (event.target === canvas) {
      pointerJump = true;
      pressed |= ACTION_JUMP;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    consume() {
      const out = pressed;
      pressed = 0;
      pointerJump = false;
      return out;
    },
    /** Whether the slide key is held right now. */
    slideHeld() {
      return slideHeld;
    },
    /** Whether the last press came from the pointer (for touch hints). */
    wasPointerJump() {
      return pointerJump;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
