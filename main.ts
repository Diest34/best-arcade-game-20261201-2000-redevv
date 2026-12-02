// NOVA SALVAGE — the entrypoint (Node 22, standard library only).
// The game is this directory's game/ folder, plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request), and this program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. It also runs a headless self-check of the simulation
// (world.js) before writing anything, so a broken game never ships.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import { createWorld, startGame, stepWorld, spawnEnemy } from './game/src/world.js';
import { createInput } from './game/src/input.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- Headless self-check: play the simulation without a browser. ----
// A fresh run must reach wave 2 (wave 1 cleared), score points, and end in
// a game over when the ship is rammed; a world that cannot do that is not
// handed in. Every failure below names itself and exits 1.
function selfCheck() {
  const failures = [];
  const world = createWorld(7, 0);
  startGame(world);
  const input = createInput();
  input.fire = true;
  // Skip the banner, fight wave 1 head-on for up to 40 simulated seconds.
  world.waveState = 'fighting';
  world.waveTimer = 0;
  let steps = 0;
  let sawScore = false;
  let sawWave2 = false;
  while (steps < 40 * 60) {
    // Aim at the nearest enemy; drift toward the centre.
    const p = world.player;
    let target = null;
    let bestD = Infinity;
    for (const e of world.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) { bestD = d; target = e; }
    }
    if (target) { input.aimX = target.x; input.aimY = target.y; }
    input.left = p.x > 700;
    input.right = p.x < 580;
    input.up = p.y > 420;
    input.down = p.y < 300;
    stepWorld(world, input, 1 / 60);
    steps += 1;
    if (world.score > 0) sawScore = true;
    if (world.wave >= 2) { sawWave2 = true; break; }
    if (world.phase === 'over') break;
  }
  if (!sawScore) failures.push('self-check: no points scored in 40 s of wave 1');
  if (!sawWave2) failures.push('self-check: wave 1 was never cleared (no wave 2)');
  // A ram ends the run: one life left, an enemy on top of the ship.
  const doomed = createWorld(11, 0);
  startGame(doomed);
  doomed.lives = 1;
  doomed.waveState = 'fighting';
  const ram = spawnEnemy(doomed, 'drifter');
  const p = doomed.player;
  ram.x = p.x + 5;
  ram.y = p.y;
  ram.vx = 0;
  ram.vy = 0;
  stepWorld(doomed, createInput(), 1 / 60);
  if (doomed.phase !== 'over') failures.push('self-check: a ram at 1 life did not end the game');
  if (failures.length > 0) {
    for (const f of failures) console.error(f);
    process.exit(1);
  }
  console.log(`self-check ok: wave 1 cleared, score ${world.score}, game over on ram verified`);
}

selfCheck();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all,
// or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isPngOrJpeg(path) {
  const head = readFileSync(path).subarray(0, 8);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.equals(png) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

/** Every refusal the entry would meet, in plain words, before buildDossier. */
function localRefusals() {
  const found = [];
  const gameDir = join(out, 'game');
  if (!existsSync(gameDir)) found.push('dossier: game/ is missing');
  else {
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing');
    else if (statSync(index).size > 1024 * 1024) found.push('dossier cap: game/index.html is over 1 MiB');
    let entries = 0;
    let bytes = 0;
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        const st = statSync(p);
        entries += 1;
        if (st.isDirectory()) walk(p);
        else bytes += st.size;
      }
    };
    walk(gameDir);
    if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${entries} entries (max ${caps.game_max_files})`);
    if (bytes > caps.game_max_bytes) found.push(`dossier cap: game/ is ${bytes} bytes (max ${caps.game_max_bytes})`);
  }
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) found.push('dossier: screenshots/ is missing');
  else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > caps.screenshots.max) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots.max})`);
    for (const name of shots) {
      const p = join(shotsDir, name);
      if (statSync(p).size > caps.screenshots.max_bytes) found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
      if (!isPngOrJpeg(p)) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}

const refused = localRefusals();
if (refused.length > 0) {
  for (const line of refused) console.error(line);
  process.exit(1);
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written: ${out}/dossier.json`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
