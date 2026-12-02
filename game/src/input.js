// Keyboard + mouse input, kept apart from the simulation so tests can drive
// the world with a fake input object of the same shape.
// Shape: { up, down, left, right, fire, aimX, aimY, pause, mute, restart,
//          confirm, anyKey } — aim is in field coordinates.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    aimX: 640,
    aimY: 300,
    pause: false,
    mute: false,
    restart: false,
    confirm: false,
    anyKey: false,
  };
}

/** Movement vector from the held keys, normalised. */
export function moveVector(input) {
  const x = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const y = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'fire',
};

/**
 * Wire DOM keyboard/mouse events into `input`. `toField` converts a client
 * point to field coordinates (the renderer owns the scale). Returns a
 * function that removes the listeners.
 */
export function bindInput(input, canvas, toField) {
  const onKeyDown = (event) => {
    const field = KEYMAP[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') input.pause = true;
    if (event.code === 'KeyM') input.mute = true;
    if (event.code === 'KeyR') input.restart = true;
    if (event.code === 'Enter') input.confirm = true;
    input.anyKey = true;
  };
  const onKeyUp = (event) => {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  };
  const onMouseMove = (event) => {
    const p = toField(event.clientX, event.clientY);
    input.aimX = p.x;
    input.aimY = p.y;
  };
  const onMouseDown = (event) => {
    if (event.button !== 0) return;
    const p = toField(event.clientX, event.clientY);
    input.aimX = p.x;
    input.aimY = p.y;
    input.fire = true;
    input.anyKey = true;
  };
  const onMouseUp = (event) => {
    if (event.button === 0) input.fire = false;
  };
  const onBlur = () => {
    input.up = input.down = input.left = input.right = input.fire = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onBlur);
  };
}
