// NOVA SALVAGE — the simulation. Pure logic, no DOM, no Math.random: every
// roll comes from the seeded rng, so a headless test can replay a game.
// The renderer and the sound synth read this state; main.js owns the loop.
//
// stepWorld(world, input, dt) advances the world and returns event names
// the sound layer plays: shoot, explosion, hit, playerHit, shard, pickup,
// powerup, wave, boss, life, gameover.

import {
  FIELD, STEP, PLAYER, LIVES_START, LIVES_MAX, ENEMY, ORB, SHARD,
  POWERUP_DROP_CHANCE, POWERUP_LIFE_CHANCE, COMBO, WAVE, POOL,
} from './config.js';
import { makeRandom, range, pick } from './random.js';
import { moveVector } from './input.js';

export function createWorld(seed = 1, best = 0) {
  const rng = makeRandom(seed);
  const world = {
    rng,
    seed,
    time: 0,
    phase: 'title', // title | playing | over
    score: 0,
    best,
    combo: 1,
    comboTimer: 0,
    lives: LIVES_START,
    wave: 0,
    waveState: 'idle', // idle | banner | fighting | clear
    waveTimer: 0,
    spawnQueue: 0,
    spawnTimer: 0,
    shake: 0,
    player: null,
    enemies: [],
    bolts: [],
    orbs: [],
    shards: [],
    powerups: [],
    particles: [],
    popups: [],
    boss: null,
    stars: [],
    nebulas: [],
  };
  for (let i = 0; i < 110; i++) {
    world.stars.push({
      x: rng() * FIELD.width,
      y: rng() * FIELD.height,
      z: 0.3 + rng() * 0.7,
      tw: rng() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 5; i++) {
    world.nebulas.push({
      x: rng() * FIELD.width,
      y: rng() * FIELD.height,
      r: 180 + rng() * 220,
      hue: pick(rng, ['#1b1040', '#0b2a3a', '#2a0f33']),
    });
  }
  resetPlayer(world);
  // A few drifters wander behind the title screen (attract mode).
  for (let i = 0; i < 4; i++) spawnEnemy(world, 'drifter', true);
  return world;
}

function resetPlayer(world) {
  world.player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fireCooldown: 0,
    invuln: 0,
    shield: false,
    tripleUntil: 0,
    magnetUntil: 0,
    overdriveUntil: 0,
    trailTimer: 0,
    alive: true,
  };
}

export function startGame(world) {
  world.phase = 'playing';
  world.score = 0;
  world.combo = 1;
  world.comboTimer = 0;
  world.lives = LIVES_START;
  world.wave = 0;
  world.enemies = [];
  world.bolts = [];
  world.orbs = [];
  world.shards = [];
  world.powerups = [];
  world.particles = [];
  world.popups = [];
  world.boss = null;
  resetPlayer(world);
  beginWave(world);
}

function beginWave(world) {
  world.wave += 1;
  world.waveState = 'banner';
  world.waveTimer = 1.6;
  world.spawnQueue = WAVE.baseEnemies + WAVE.perWave * world.wave;
  world.spawnTimer = 0.6;
  if (world.wave % WAVE.bossEvery === 0) world.spawnQueue += 2;
}

function waveComposition(world) {
  const w = world.wave;
  const kinds = ['drifter', 'drifter', 'drifter'];
  if (w >= 2) kinds.push('dart', 'dart', 'spinner');
  if (w >= 3) kinds.push('hulk');
  if (w >= 4) kinds.push('dart', 'spinner');
  if (w >= 6) kinds.push('hulk', 'spinner');
  return pick(world.rng, kinds);
}

function edgeSpawn(world) {
  const p = world.player;
  for (let tries = 0; tries < 12; tries++) {
    const side = Math.floor(world.rng() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = range(world.rng, 40, FIELD.width - 40); y = 30; }
    if (side === 1) { x = range(world.rng, 40, FIELD.width - 40); y = FIELD.height - 30; }
    if (side === 2) { x = 30; y = range(world.rng, 40, FIELD.height - 40); }
    if (side === 3) { x = FIELD.width - 30; y = range(world.rng, 40, FIELD.height - 40); }
    if (Math.hypot(x - p.x, y - p.y) > 240) return { x, y };
  }
  return { x: 40, y: 40 };
}

export function spawnEnemy(world, kind, anywhere = false) {
  const def = ENEMY[kind];
  const pos = anywhere
    ? { x: range(world.rng, 60, FIELD.width - 60), y: range(world.rng, 60, FIELD.height - 60) }
    : edgeSpawn(world);
  const scale = 1 + Math.min(0.5, (world.wave - 1) * 0.05);
  const enemy = {
    kind,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    score: def.score,
    speed: def.speed * scale,
    colour: def.colour,
    t: range(world.rng, 0, 10),
    orbit: range(world.rng, 0, Math.PI * 2),
    shootCooldown: range(world.rng, 1.5, 3),
    flash: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

function spawnBoss(world) {
  const boss = spawnEnemy(world, 'leviathan');
  boss.shootCooldown = 2.0;
  world.boss = boss;
  return boss;
}

function addScore(world, base, x, y, label) {
  const gained = base * world.combo;
  world.score += gained;
  addPopup(world, x, y, `+${gained}`, '#ffd166');
  if (label) addPopup(world, x, y + 18, label, '#8b93a3');
  return gained;
}

function addPopup(world, x, y, text, colour) {
  if (world.popups.length >= POOL.popups) world.popups.shift();
  world.popups.push({ x, y, text, colour, life: 0.9, maxLife: 0.9 });
}

function burst(world, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= POOL.particles) world.particles.shift();
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.4 + world.rng() * 0.5,
      maxLife: 0.9,
      size: 2 + world.rng() * 4,
      colour,
    });
  }
}

function stepCombo(world, dt) {
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 1;
  }
}

function fireBolts(world) {
  const p = world.player;
  const interval = world.time < p.overdriveUntil ? PLAYER.overdriveInterval : PLAYER.fireInterval;
  if (p.fireCooldown > 0) return [];
  p.fireCooldown = interval;
  const angles = world.time < p.tripleUntil ? [-0.16, 0, 0.16] : [0];
  for (const off of angles) {
    if (world.bolts.length >= POOL.bolts) break;
    const a = p.angle + off;
    world.bolts.push({
      x: p.x + Math.cos(a) * (PLAYER.radius + 6),
      y: p.y + Math.sin(a) * (PLAYER.radius + 6),
      vx: Math.cos(a) * PLAYER.boltSpeed + p.vx * 0.4,
      vy: Math.sin(a) * PLAYER.boltSpeed + p.vy * 0.4,
      life: 1.1,
    });
  }
  return ['shoot'];
}

function damagePlayer(world, events) {
  const p = world.player;
  if (p.invuln > 0 || world.phase !== 'playing') return;
  if (p.shield) {
    p.shield = false;
    p.invuln = 1.2;
    burst(world, p.x, p.y, '#4fc3f7', 18, 260);
    world.shake = Math.max(world.shake, 8);
    events.push('hit');
    return;
  }
  world.lives -= 1;
  world.combo = 1;
  world.comboTimer = 0;
  burst(world, p.x, p.y, '#ff4d6d', 26, 320);
  world.shake = 14;
  events.push('playerHit');
  if (world.lives <= 0) {
    p.alive = false;
    world.phase = 'over';
    if (world.score > world.best) world.best = world.score;
    events.push('gameover');
    return;
  }
  p.x = FIELD.width / 2;
  p.y = FIELD.height / 2;
  p.vx = 0;
  p.vy = 0;
  p.invuln = PLAYER.invulnerable;
  // Shove nearby enemies away so the respawn is not an instant second hit.
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < 180 && d > 1) {
      e.x += ((e.x - p.x) / d) * (180 - d);
      e.y += ((e.y - p.y) / d) * (180 - d);
    }
  }
}

function killEnemy(world, enemy, events) {
  const idx = world.enemies.indexOf(enemy);
  if (idx !== -1) world.enemies.splice(idx, 1);
  if (world.boss === enemy) world.boss = null;
  burst(world, enemy.x, enemy.y, enemy.colour, enemy.kind === 'leviathan' ? 60 : 16, 300);
  world.shake = Math.max(world.shake, enemy.kind === 'leviathan' ? 16 : 5);
  addScore(world, enemy.score, enemy.x, enemy.y);
  world.combo = Math.min(COMBO.max, world.combo + 1);
  world.comboTimer = COMBO.decayAfter;
  const def = ENEMY[enemy.kind];
  for (let i = 0; i < def.shards; i++) {
    if (world.shards.length >= POOL.shards) break;
    const a = world.rng() * Math.PI * 2;
    world.shards.push({
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(a) * range(world.rng, 40, 140),
      vy: Math.sin(a) * range(world.rng, 40, 140),
      life: SHARD.life,
      value: SHARD.score,
    });
  }
  if (world.rng() < POWERUP_DROP_CHANCE) {
    const kind = world.rng() < POWERUP_LIFE_CHANCE ? 'life' : pick(world.rng, ['shield', 'triple', 'magnet', 'overdrive']);
    world.powerups.push({ kind, x: enemy.x, y: enemy.y, vx: 0, vy: 20, life: 10 });
  }
  events.push('explosion');
}

function fireOrb(world, enemy, angle, speed = ORB.speed) {
  if (world.orbs.length >= POOL.orbs) return;
  world.orbs.push({
    x: enemy.x + Math.cos(angle) * (enemy.radius + 8),
    y: enemy.y + Math.sin(angle) * (enemy.radius + 8),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 5,
  });
}

function stepEnemy(world, e, dt, events) {
  const p = world.player;
  e.t += dt;
  if (e.flash > 0) e.flash -= dt;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (e.kind === 'drifter') {
    e.vx += (dx / dist) * e.speed * dt * 2.2;
    e.vy += (dy / dist) * e.speed * dt * 2.2;
  } else if (e.kind === 'dart') {
    // Lunge in bursts: stalk, then dash.
    const lunging = (e.t % 2.2) > 1.4;
    const s = lunging ? e.speed * 2.1 : e.speed * 0.45;
    e.vx += (dx / dist) * s * dt * 3;
    e.vy += (dy / dist) * s * dt * 3;
  } else if (e.kind === 'spinner') {
    e.orbit += dt * 1.4;
    const ox = p.x + Math.cos(e.orbit) * 190;
    const oy = p.y + Math.sin(e.orbit) * 190;
    e.vx += ((ox - e.x) / Math.max(1, Math.hypot(ox - e.x, oy - e.y))) * e.speed * dt * 3;
    e.vy += ((oy - e.y) / Math.max(1, Math.hypot(ox - e.x, oy - e.y))) * e.speed * dt * 3;
    e.shootCooldown -= dt;
    if (e.shootCooldown <= 0 && dist < 520) {
      e.shootCooldown = 2.4 + world.rng() * 1.2;
      fireOrb(world, e, Math.atan2(dy, dx));
      events.push('shoot');
    }
  } else if (e.kind === 'hulk') {
    e.vx += (dx / dist) * e.speed * dt * 1.6;
    e.vy += (dy / dist) * e.speed * dt * 1.6;
  } else if (e.kind === 'leviathan') {
    e.vx += (dx / dist) * e.speed * dt * 1.4;
    e.vy += (dy / dist) * e.speed * dt * 1.4;
    e.shootCooldown -= dt;
    if (e.shootCooldown <= 0) {
      e.shootCooldown = 2.6;
      for (let i = 0; i < 10; i++) fireOrb(world, e, (i / 10) * Math.PI * 2 + e.t, ORB.speed * 0.85);
      events.push('boss');
    }
  }
  const sp = Math.hypot(e.vx, e.vy);
  const max = e.speed * (e.kind === 'dart' ? 2.2 : 1.4);
  if (sp > max) { e.vx = (e.vx / sp) * max; e.vy = (e.vy / sp) * max; }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.x = Math.max(e.radius, Math.min(FIELD.width - e.radius, e.x));
  e.y = Math.max(e.radius, Math.min(FIELD.height - e.radius, e.y));
}

export function stepWorld(world, input, dt = STEP) {
  const events = [];
  world.time += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  for (const s of world.stars) {
    s.tw += dt * 2;
    s.x -= s.z * 6 * dt;
    if (s.x < 0) s.x += FIELD.width;
  }
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - 2.4 * dt;
    pt.vy *= 1 - 2.4 * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const pp of world.popups) {
    pp.life -= dt;
    pp.y -= 34 * dt;
  }
  world.popups = world.popups.filter((pp) => pp.life > 0);

  if (world.phase === 'title') {
    for (const e of world.enemies) {
      e.t += dt;
      e.x += Math.sin(e.t * 0.6) * 24 * dt;
      e.y += Math.cos(e.t * 0.45) * 18 * dt;
    }
    return events;
  }
  if (world.phase !== 'playing') return events;

  const p = world.player;
  stepCombo(world, dt);
  if (p.fireCooldown > 0) p.fireCooldown -= dt;
  if (p.invuln > 0) p.invuln -= dt;

  // Movement with inertia.
  const mv = moveVector(input);
  p.vx += mv.x * PLAYER.accel * dt;
  p.vy += mv.y * PLAYER.accel * dt;
  const dragF = Math.max(0, 1 - PLAYER.drag * dt);
  p.vx *= dragF;
  p.vy *= dragF;
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > PLAYER.maxSpeed) { p.vx = (p.vx / spd) * PLAYER.maxSpeed; p.vy = (p.vy / spd) * PLAYER.maxSpeed; }
  p.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, p.x + p.vx * dt));
  p.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, p.y + p.vy * dt));
  p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  p.trailTimer -= dt;
  if (spd > 60 && p.trailTimer <= 0) {
    p.trailTimer = PLAYER.trailEvery;
    if (world.particles.length < POOL.particles) {
      world.particles.push({
        x: p.x - Math.cos(p.angle) * PLAYER.radius,
        y: p.y - Math.sin(p.angle) * PLAYER.radius,
        vx: -p.vx * 0.2, vy: -p.vy * 0.2,
        life: 0.35, maxLife: 0.35, size: 3, colour: '#2fb9d8',
      });
    }
  }
  if (input.fire && p.alive) events.push(...fireBolts(world));

  // Waves.
  if (world.waveState === 'banner') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.waveState = 'fighting';
      events.push('wave');
      if (world.wave % WAVE.bossEvery === 0) {
        spawnBoss(world);
        events.push('boss');
      }
    }
  } else if (world.waveState === 'fighting') {
    if (world.spawnQueue > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        world.spawnTimer = Math.max(WAVE.minInterval, WAVE.spawnInterval - world.wave * 0.04);
        spawnEnemy(world, waveComposition(world));
        world.spawnQueue -= 1;
      }
    } else if (world.enemies.length === 0) {
      world.waveState = 'clear';
      world.waveTimer = 2.0;
      const bonus = WAVE.clearBonus * world.wave;
      world.score += bonus;
      addPopup(world, FIELD.width / 2, FIELD.height / 2 - 40, `WAVE BONUS +${bonus}`, '#7dffb2');
      events.push('wave');
    }
  } else if (world.waveState === 'clear') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) beginWave(world);
  }

  for (const e of [...world.enemies]) stepEnemy(world, e, dt, events);

  // Bolts.
  for (const b of world.bolts) {
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  world.bolts = world.bolts.filter((b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20);
  for (const b of [...world.bolts]) {
    for (const e of [...world.enemies]) {
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + PLAYER.boltRadius) {
        e.hp -= PLAYER.boltDamage;
        e.flash = 0.12;
        burst(world, b.x, b.y, '#ffe66d', 3, 120);
        world.bolts.splice(world.bolts.indexOf(b), 1);
        if (e.hp <= 0) killEnemy(world, e, events);
        else events.push('hit');
        break;
      }
    }
  }

  // Enemy orbs.
  for (const o of world.orbs) {
    o.life -= dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
  }
  world.orbs = world.orbs.filter((o) => o.life > 0 && o.x > -20 && o.x < FIELD.width + 20 && o.y > -20 && o.y < FIELD.height + 20);
  for (const o of [...world.orbs]) {
    if (p.alive && Math.hypot(o.x - p.x, o.y - p.y) < PLAYER.radius + ORB.radius) {
      world.orbs.splice(world.orbs.indexOf(o), 1);
      damagePlayer(world, events);
      if (world.phase !== 'playing') return events;
    }
  }

  // Enemies touching the player.
  if (p.alive) {
    for (const e of [...world.enemies]) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + PLAYER.radius - 4) {
        killEnemy(world, e, events);
        damagePlayer(world, events);
        if (world.phase !== 'playing') return events;
        break;
      }
    }
  }

  // Shards: drift, decay, magnet pull, collect.
  const magnetOn = world.time < p.magnetUntil;
  for (const s of world.shards) {
    s.life -= dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (magnetOn && d < SHARD.magnetRadius) {
      s.vx += (dx / d) * 900 * dt;
      s.vy += (dy / d) * 900 * dt;
    } else {
      s.vx *= 1 - 1.8 * dt;
      s.vy *= 1 - 1.8 * dt;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
  world.shards = world.shards.filter((s) => s.life > 0);
  for (const s of [...world.shards]) {
    if (p.alive && Math.hypot(s.x - p.x, s.y - p.y) < PLAYER.radius + SHARD.radius + 8) {
      world.shards.splice(world.shards.indexOf(s), 1);
      addScore(world, s.value, s.x, s.y);
      world.combo = Math.min(COMBO.max, world.combo + 1);
      world.comboTimer = COMBO.decayAfter;
      events.push('shard');
    }
  }

  // Power-ups.
  for (const pu of world.powerups) {
    pu.life -= dt;
    pu.y += pu.vy * dt;
    if (pu.y > FIELD.height - 20) pu.vy = -Math.abs(pu.vy);
    if (pu.y < 20) pu.vy = Math.abs(pu.vy);
  }
  world.powerups = world.powerups.filter((pu) => pu.life > 0);
  for (const pu of [...world.powerups]) {
    if (p.alive && Math.hypot(pu.x - p.x, pu.y - p.y) < PLAYER.radius + 16) {
      world.powerups.splice(world.powerups.indexOf(pu), 1);
      applyPowerup(world, pu.kind);
      events.push('powerup');
    }
  }
  return events;
}

function applyPowerup(world, kind) {
  const p = world.player;
  if (kind === 'shield') p.shield = true;
  else if (kind === 'triple') p.tripleUntil = world.time + 10;
  else if (kind === 'magnet') p.magnetUntil = world.time + 10;
  else if (kind === 'overdrive') p.overdriveUntil = world.time + 8;
  else if (kind === 'life') world.lives = Math.min(LIVES_MAX, world.lives + 1);
  addPopup(world, p.x, p.y - 30, kind === 'life' ? '+1 LIFE' : kind.toUpperCase(), '#7dffb2');
}

/** How many enemies are left to clear this wave (alive + still to spawn). */
export function enemiesLeft(world) {
  return world.enemies.length + world.spawnQueue;
}
