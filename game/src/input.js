// Keyboard and mouse input. Held keys give throttle, brake, steering and nitro; one-shot
// presses (start, pause, mute, track choice) are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice. Clicks land
// on the title screen's buttons and on the pause corner, and the same confirm action
// starts and restarts the race.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const NITRO = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const TRACK_KEYS = new Set(['Digit1', 'Digit2', 'Digit3']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let nitro = false;
  let actions = 0;
  let trackChoice = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (NITRO.has(event.code)) nitro = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (TRACK_KEYS.has(event.code)) {
      trackChoice = Number(event.code.slice(-1));
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (NITRO.has(event.code)) nitro = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    nitro = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The driving state this frame: throttle, brake, steer in [-1, 1], nitro held. */
    drive() {
      return {
        throttle: up,
        brake: down,
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        nitro,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A 1, 2 or 3 key pressed since the last call (track choice), else 0. */
    takeTrackChoice() {
      const taken = trackChoice;
      trackChoice = 0;
      return taken;
    },
    /** The last click in canvas pixels (logical 1280x720 space), or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** Mouse position in logical pixels, for button hover highlights. */
    mouse() {
      return click;
    },
  };
}
