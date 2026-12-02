// NOVA SALVAGE — every sound is synthesised with WebAudio. No audio files,
// no network. The synth is created lazily on the first user gesture (the
// browser's autoplay rule) and stays silent until then; `muted` kills it.

export function createSound() {
  const sound = {
    ctx: null,
    master: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
  };
  return sound;
}

function ensure(sound) {
  if (sound.ctx) return true;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    sound.ctx = new Ctor();
    sound.master = sound.ctx.createGain();
    sound.master.gain.value = 0.35;
    sound.master.connect(sound.ctx.destination);
  } catch {
    return false;
  }
  return true;
}

export function resumeSound(sound) {
  if (ensure(sound) && sound.ctx.state === 'suspended') sound.ctx.resume().catch(() => {});
}

export function setMuted(sound, muted) {
  sound.muted = muted;
  if (sound.master) sound.master.gain.value = muted ? 0 : 0.35;
}

function tone(sound, freq, dur, type, vol, slideTo) {
  if (!sound.ctx || sound.muted) return;
  const t0 = sound.ctx.currentTime;
  const osc = sound.ctx.createOscillator();
  const gain = sound.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(sound.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(sound, dur, vol, lowpass) {
  if (!sound.ctx || sound.muted) return;
  const t0 = sound.ctx.currentTime;
  const len = Math.max(1, Math.floor(sound.ctx.sampleRate * dur));
  const buf = sound.ctx.createBuffer(1, len, sound.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = sound.ctx.createBufferSource();
  src.buffer = buf;
  const filter = sound.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = sound.ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(sound.master);
  src.start(t0);
}

/** Play one named game event. Unknown names are ignored. */
export function playEvent(sound, name) {
  if (!ensure(sound) || sound.muted) return;
  switch (name) {
    case 'shoot':
      tone(sound, 720, 0.09, 'square', 0.12, 240);
      break;
    case 'hit':
      tone(sound, 180, 0.07, 'triangle', 0.16, 90);
      break;
    case 'explosion':
      noise(sound, 0.35, 0.5, 900);
      tone(sound, 120, 0.3, 'sine', 0.3, 40);
      break;
    case 'playerHit':
      noise(sound, 0.5, 0.6, 700);
      tone(sound, 220, 0.5, 'sawtooth', 0.25, 55);
      break;
    case 'shard':
      tone(sound, 1180, 0.08, 'sine', 0.14, 1560);
      break;
    case 'powerup':
      tone(sound, 523, 0.1, 'sine', 0.2);
      setTimeout(() => tone(sound, 784, 0.12, 'sine', 0.2), 90);
      break;
    case 'wave':
      tone(sound, 392, 0.16, 'triangle', 0.22);
      setTimeout(() => tone(sound, 587, 0.2, 'triangle', 0.22), 140);
      break;
    case 'boss':
      tone(sound, 98, 0.5, 'sawtooth', 0.28, 65);
      setTimeout(() => tone(sound, 98, 0.5, 'sawtooth', 0.28, 65), 420);
      break;
    case 'life':
      tone(sound, 660, 0.12, 'sine', 0.2);
      setTimeout(() => tone(sound, 880, 0.18, 'sine', 0.2), 110);
      break;
    case 'gameover':
      tone(sound, 392, 0.3, 'triangle', 0.25, 370);
      setTimeout(() => tone(sound, 311, 0.3, 'triangle', 0.25, 294), 260);
      setTimeout(() => tone(sound, 233, 0.7, 'triangle', 0.25, 220), 520);
      break;
    default:
      break;
  }
}

/** A quiet bass arpeggio loop: two bars of A minor, one tick per 8th note. */
const BASS = [110, 0, 130.8, 0, 164.8, 0, 130.8, 0, 98, 0, 123.5, 0, 146.8, 0, 123.5, 0];

export function startMusic(sound) {
  if (!ensure(sound) || sound.musicTimer) return;
  sound.musicTimer = setInterval(() => {
    if (sound.muted || !sound.ctx) return;
    const note = BASS[sound.musicStep % BASS.length];
    sound.musicStep += 1;
    if (note) tone(sound, note, 0.22, 'triangle', 0.07);
  }, 210);
}

export function stopMusic(sound) {
  if (sound.musicTimer) {
    clearInterval(sound.musicTimer);
    sound.musicTimer = null;
  }
}
