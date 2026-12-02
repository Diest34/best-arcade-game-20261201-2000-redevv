// NOVA SALVAGE — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  accel: 1500,
  maxSpeed: 340,
  drag: 2.6,
  fireInterval: 0.14,
  overdriveInterval: 0.08,
  boltSpeed: 640,
  boltRadius: 5,
  boltDamage: 1,
  invulnerable: 2.0,
  trailEvery: 0.03,
};

export const LIVES_START = 3;
export const LIVES_MAX = 5;

/** Enemy kinds: hit points, score, speed, radius, shard drops. */
export const ENEMY = {
  drifter: { hp: 1, score: 50, speed: 70, radius: 18, shards: 1, colour: '#ff7a59' },
  dart: { hp: 1, score: 100, speed: 230, radius: 13, shards: 2, colour: '#ff4d6d' },
  spinner: { hp: 2, score: 150, speed: 90, radius: 20, shards: 2, colour: '#c77dff' },
  hulk: { hp: 5, score: 300, speed: 45, radius: 30, shards: 4, colour: '#ffa62b' },
  leviathan: { hp: 40, score: 2000, speed: 38, radius: 58, shards: 12, colour: '#ff2e63' },
};

/** Enemy orbs (spinner shots and boss bursts). */
export const ORB = { speed: 170, radius: 7, damage: 1 };

/** Salvage shards: score each, and how long they live on the field. */
export const SHARD = { score: 25, radius: 8, life: 12, magnetRadius: 220 };

/** Power-ups: kind, colour, duration in seconds (0 = instant). */
export const POWERUP = {
  shield: { colour: '#4fc3f7', duration: 0 },
  triple: { colour: '#ffd166', duration: 10 },
  magnet: { colour: '#06d6a0', duration: 10 },
  overdrive: { colour: '#f72585', duration: 8 },
  life: { colour: '#ff5d8f', duration: 0 },
};
export const POWERUP_DROP_CHANCE = 0.09;
export const POWERUP_LIFE_CHANCE = 0.12; // of drops, how often it is a 1UP

/** Combo: each kill or shard pickup steps it up; it decays when idle. */
export const COMBO = { max: 5, decayAfter: 3.0, perStep: 1 };

/** Waves: base count plus this many per wave; boss every 5th wave. */
export const WAVE = {
  baseEnemies: 5,
  perWave: 3,
  spawnInterval: 0.9,
  minInterval: 0.35,
  clearBonus: 250,
  bossEvery: 5,
};

/** Player shots and enemy orbs share one pooled array each, allocated once. */
export const POOL = { bolts: 96, orbs: 128, particles: 512, popups: 48, shards: 128 };

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1b1040',
  nebulaB: '#0b2a3a',
  star: '#dfe8ff',
  grid: '#141a2e',
  player: '#4de8ff',
  playerCore: '#e8fbff',
  bolt: '#ffe66d',
  shard: '#7dffb2',
  panel: '#0d1226',
  panelEdge: '#2a3560',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff4d6d',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'nova-salvage.best';
