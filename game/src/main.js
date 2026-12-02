// NOVA SALVAGE — the browser shell: fixed-timestep loop, state machine
// (title / playing / paused / game over), canvas scaling, status line for
// screen readers, and the ?shot= staging hook for screenshots.

import { FIELD, STEP, BEST_KEY } from './config.js';
import { createWorld, startGame, stepWorld } from './world.js';
import { createInput, bindInput } from './input.js';
import { render } from './render.js';
import { createSound, resumeSound, setMuted, playEvent, startMusic, stopMusic } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7');

let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  best = 0;
}

const world = shotName ? stageShot(shotName, seed) : createWorld((Date.now() % 2147483647) || 1, best);
const input = createInput();
const sound = createSound();
let paused = false;
let announced = '';

function scaleCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const w = Math.floor(FIELD.width * scale);
  const h = Math.floor(FIELD.height * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.width = Math.floor(FIELD.width * dpr);
  canvas.height = Math.floor(FIELD.height * dpr);
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}

function toField(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

bindInput(input, canvas, toField);
window.addEventListener('resize', scaleCanvas);
scaleCanvas();

function saveBest() {
  try {
    if (world.best > best) {
      best = world.best;
      window.localStorage.setItem(BEST_KEY, String(best));
    }
  } catch {
    // Private mode or blocked storage: the score still shows this session.
  }
}

function announce(text) {
  if (text !== announced) {
    announced = text;
    statusEl.textContent = text;
  }
}

function handleEdgeKeys() {
  if (input.pause) {
    input.pause = false;
    if (world.phase === 'playing') {
      paused = !paused;
      if (paused) stopMusic(sound);
      else startMusic(sound);
    }
  }
  if (input.mute) {
    input.mute = false;
    setMuted(sound, !sound.muted);
  }
  if (input.restart) {
    input.restart = false;
    if (world.phase === 'over') {
      startGame(world);
      paused = false;
      startMusic(sound);
    }
  }
  if (input.confirm) {
    input.confirm = false;
    resumeSound(sound);
    if (world.phase === 'title') {
      startGame(world);
      startMusic(sound);
    } else if (world.phase === 'over') {
      startGame(world);
      paused = false;
      startMusic(sound);
    }
  }
  if (input.anyKey) {
    input.anyKey = false;
    resumeSound(sound);
  }
}

canvas.addEventListener('mousedown', () => {
  resumeSound(sound);
  if (world.phase === 'title') {
    startGame(world);
    startMusic(sound);
  }
});

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  handleEdgeKeys();
  if (!paused && !shotName) {
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 5) {
      const events = stepWorld(world, input, STEP);
      for (const e of events) playEvent(sound, e);
      if (world.phase === 'over') saveBest();
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 5) accumulator = 0;
  }
  render(ctx, world, paused);
  if (world.phase === 'title') announce('NOVA SALVAGE. Press Enter to launch. Best score ' + best + '.');
  else if (world.phase === 'over') announce('Game over. Final score ' + world.score + '. Press R to fly again.');
  else if (paused) announce('Paused. Score ' + world.score + ', wave ' + world.wave + '.');
  else announce('Score ' + world.score + ', wave ' + world.wave + ', lives ' + world.lives + '.');
}

requestAnimationFrame(frame);
