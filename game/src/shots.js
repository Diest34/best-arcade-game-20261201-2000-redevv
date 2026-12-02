// NOVA SALVAGE — deterministic screenshot scenes. main.js reads
// ?shot=<name>&seed=<n> and calls stageShot before the first frame, so the
// screenshots are real renders of the game's own code, replayable exactly.
// Scenes: start (title), play (mid-fight), boss (Leviathan + HUD), end
// (game over with a final score).

import { FIELD } from './config.js';
import { createWorld, startGame, stepWorld, spawnEnemy } from './world.js';
import { createInput } from './input.js';

function playFor(world, seconds, input) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) stepWorld(world, input, 1 / 60);
}

function fightingInput(world) {
  const input = createInput();
  input.fire = true;
  // Aim at the nearest enemy so bolts fly somewhere interesting.
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) { input.aimX = best.x; input.aimY = best.y; }
  // Drift toward the centre so the ship is not glued to a wall.
  input.left = p.x > FIELD.width / 2 + 60;
  input.right = p.x < FIELD.width / 2 - 60;
  input.up = p.y > FIELD.height / 2 + 60;
  input.down = p.y < FIELD.height / 2 - 60;
  return input;
}

/** Stage one named scene on a fresh world. Returns the world. */
export function stageShot(name, seed = 7) {
  const world = createWorld(seed, 12500);
  if (name === 'start') {
    world.phase = 'title';
    // Let the attract drifters wander a little so the field feels alive.
    const input = createInput();
    playFor(world, 2, input);
    return world;
  }
  startGame(world);
  if (name === 'play') {
    // Skip the wave banner, fight wave 1 for a few seconds with shards and
    // a power-up on the field.
    world.waveState = 'fighting';
    world.waveTimer = 0;
    for (let i = 0; i < 6; i++) spawnEnemy(world, i % 2 === 0 ? 'drifter' : 'dart');
    spawnEnemy(world, 'spinner');
    world.powerups.push({ kind: 'triple', x: 880, y: 300, vx: 0, vy: 20, life: 10 });
    world.shards.push(
      { x: 700, y: 420, vx: 30, vy: -20, life: 12, value: 25 },
      { x: 740, y: 450, vx: -40, vy: 10, life: 12, value: 25 },
      { x: 660, y: 460, vx: 20, vy: 30, life: 12, value: 25 },
    );
    world.score = 1840;
    world.combo = 3;
    world.comboTimer = 2.5;
    for (let f = 0; f < 150; f++) {
      const input = fightingInput(world);
      stepWorld(world, input, 1 / 60);
      if (world.phase !== 'playing') break;
    }
    return world;
  }
  if (name === 'boss') {
    world.wave = 5; // jump to the first boss wave.
    world.waveState = 'fighting';
    world.waveTimer = 0;
    world.spawnQueue = 0;
    const boss = spawnEnemy(world, 'leviathan');
    boss.x = 880;
    boss.y = 220;
    world.boss = boss;
    spawnEnemy(world, 'dart');
    spawnEnemy(world, 'spinner');
    world.score = 12850;
    world.combo = 4;
    world.comboTimer = 2.0;
    world.lives = 2;
    for (let f = 0; f < 120; f++) {
      const input = fightingInput(world);
      input.aimX = boss.x;
      input.aimY = boss.y;
      stepWorld(world, input, 1 / 60);
      if (world.phase !== 'playing') break;
    }
    return world;
  }
  if (name === 'end') {
    world.waveState = 'fighting';
    world.waveTimer = 0;
    for (let i = 0; i < 5; i++) spawnEnemy(world, 'drifter');
    world.score = 9475;
    world.wave = 4;
    world.lives = 1;
    // Drive the ship into a drifter to end the run for real.
    const p = world.player;
    const e = world.enemies[0];
    e.x = p.x + 10;
    e.y = p.y;
    e.vx = 0;
    e.vy = 0;
    stepWorld(world, createInput(), 1 / 60);
    return world;
  }
  return world;
}
