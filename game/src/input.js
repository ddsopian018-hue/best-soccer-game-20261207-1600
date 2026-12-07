// Keyboard and mouse input. Held keys give a steering direction; one-shot presses
// (shoot charge, pass, tackle, pause, confirm) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted twice.
// A mouse click on the pitch shoots toward the click point.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_TACKLE = 8;
export const ACTION_SWITCH = 16;
export const ACTION_MUTE = 32;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX', 'KeyQ']);
const TACKLE = new Set(['KeyC', 'KeyF']);
const SWITCH = new Set(['Tab']);
const MUTE = new Set(['KeyM']);
const DIFFICULTY = new Set(['Digit1', 'Digit2', 'Digit3']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let sprint = false;
  let shootHeld = false;
  let actions = 0;
  let click = null; // {x, y} in field coordinates, taken once
  let difficultyPick = 0; // 1..3 when a difficulty key was pressed
  let pointer = { x: 0, y: 0 }; // latest pointer position, field coordinates

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_CONFIRM;
        shootHeld = true;
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (TACKLE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_TACKLE;
    } else if (SWITCH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWITCH;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (DIFFICULTY.has(event.code)) {
      difficultyPick = Number(event.code.slice(-1));
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (SPRINT.has(event.code)) sprint = false;
    else if (CONFIRM.has(event.code)) shootHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    sprint = false;
    shootHeld = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = toField(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const at = toField(event.clientX, event.clientY);
    pointer = at;
    click = at;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering direction as a unit-ish {x, y} (0,0 when no key is held). */
    direction() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.sqrt(x * x + y * y);
      return { x: x / len, y: y / len };
    },
    isSprinting() {
      return sprint;
    },
    isShootHeld() {
      return shootHeld;
    },
    pointer() {
      return pointer;
    },
    /** The latest click on the pitch, taken once (null when there was none). */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** A difficulty key 1..3 pressed since the last call (0 when none). */
    takeDifficulty() {
      const taken = difficultyPick;
      difficultyPick = 0;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
