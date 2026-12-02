// NOVA SALVAGE — everything the eye sees, drawn on one canvas.
// The renderer only reads world state; it never changes it. All art is drawn
// in code: no images, no fonts from the network.

import { FIELD, PLAYER, PALETTE, FONT, SHARD, ORB } from './config.js';
import { enemiesLeft } from './world.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shipPath(ctx, x, y, angle, radius) {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * radius * 1.25, y + Math.sin(angle) * radius * 1.25);
  ctx.lineTo(x + Math.cos(angle + 2.5) * radius, y + Math.sin(angle + 2.5) * radius);
  ctx.lineTo(x + Math.cos(angle + Math.PI) * radius * 0.55, y + Math.sin(angle + Math.PI) * radius * 0.55);
  ctx.lineTo(x + Math.cos(angle - 2.5) * radius, y + Math.sin(angle - 2.5) * radius);
  ctx.closePath();
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  const body = flash ? '#ffffff' : e.colour;
  ctx.fillStyle = body;
  ctx.strokeStyle = body;
  ctx.lineWidth = 2;
  if (e.kind === 'drifter') {
    // Jagged rock shard.
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2 + e.t * 0.4;
      const r = e.radius * (0.75 + 0.25 * Math.sin(i * 2.7 + e.t));
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(-e.radius * 0.25, -e.radius * 0.2, e.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'dart') {
    const a = Math.atan2(e.vy, e.vx);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(e.radius * 1.3, 0);
    ctx.lineTo(-e.radius * 0.8, e.radius * 0.8);
    ctx.lineTo(-e.radius * 0.4, 0);
    ctx.lineTo(-e.radius * 0.8, -e.radius * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(e.radius * 0.4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'spinner') {
    ctx.rotate(e.t * 1.8);
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(e.radius, 0);
      ctx.lineTo(-e.radius * 0.5, e.radius * 0.55);
      ctx.lineTo(-e.radius * 0.5, -e.radius * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#0d1226';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'hulk') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + e.t * 0.25;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0d1226';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'leviathan') {
    // The boss: a ringed maw with rotating teeth.
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff8fa3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(e.t * 0.7);
    ctx.fillStyle = '#0d1226';
    for (let i = 0; i < 8; i++) {
      ctx.rotate((Math.PI * 2) / 8);
      ctx.beginPath();
      ctx.moveTo(e.radius * 0.82, -7);
      ctx.lineTo(e.radius * 0.55, 0);
      ctx.lineTo(e.radius * 0.82, 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(-e.t * 0.7);
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d1226';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hit points pips for tough enemies.
  if (e.maxHp > 2 && e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const w = e.radius * 1.6;
    ctx.fillRect(-w / 2, -e.radius - 12, w * (e.hp / e.maxHp), 4);
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const p = world.player;
  ctx.save();
  // Top bar.
  ctx.fillStyle = 'rgba(7,10,24,0.72)';
  ctx.fillRect(0, 0, FIELD.width, 64);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 64.5);
  ctx.lineTo(FIELD.width, 64.5);
  ctx.stroke();

  // Lives, top-left: little ships + shield pip.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVES', 20, 20);
  for (let i = 0; i < world.lives; i++) {
    ctx.save();
    ctx.translate(34 + i * 30, 44);
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-7, 7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, -7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (p.shield) {
    ctx.strokeStyle = '#4fc3f7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(34 + world.lives * 30 + 12, 44, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#4fc3f7';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('SHIELD', 34 + world.lives * 30 + 28, 44);
  }

  // Score, top centre, with the combo riding beside it on the same line.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('SCORE', FIELD.width / 2, 18);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 30px ${FONT}`;
  const scoreText = String(world.score).padStart(6, '0');
  const scoreW = ctx.measureText(scoreText).width;
  ctx.fillText(scoreText, FIELD.width / 2, 42);
  if (world.combo > 1) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`COMBO x${world.combo}`, FIELD.width / 2 + scoreW / 2 + 14, 42);
    ctx.textAlign = 'center';
  }

  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('WAVE', FIELD.width - 20, 18);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(String(world.wave).padStart(2, '0'), FIELD.width - 20, 42);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(`${enemiesLeft(world)} hostiles left`, FIELD.width - 20, 58);

  // Boss bar.
  if (world.boss) {
    const b = world.boss;
    const w = 420;
    const x = (FIELD.width - w) / 2;
    ctx.fillStyle = 'rgba(7,10,24,0.8)';
    rr(ctx, x - 12, 74, w + 24, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ff2e63';
    ctx.fillRect(x, 84, w * Math.max(0, b.hp / b.maxHp), 8);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x, 84, w, 8);
    ctx.fillStyle = '#ff8fa3';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('LEVIATHAN HULK', FIELD.width / 2, 80);
  }

  // Active power-up timers, bottom-left.
  const timers = [];
  if (world.time < p.tripleUntil) timers.push(`TRIPLE ${Math.ceil(p.tripleUntil - world.time)}s`);
  if (world.time < p.magnetUntil) timers.push(`MAGNET ${Math.ceil(p.magnetUntil - world.time)}s`);
  if (world.time < p.overdriveUntil) timers.push(`OVERDRIVE ${Math.ceil(p.overdriveUntil - world.time)}s`);
  if (timers.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dffb2';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(timers.join('   '), 20, FIELD.height - 18);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,10,24,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4de8ff';
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('NOVA SALVAGE', FIELD.width / 2, 218);
  ctx.fillStyle = '#ffd166';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('Pilot the Kestrel-9 · blast the rogue drones · bank the salvage', FIELD.width / 2, 264);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `500 19px ${FONT}`;
  ctx.fillText('WASD / arrows — fly      Mouse — aim      Hold click / Space — fire', FIELD.width / 2, 340);
  ctx.fillText('Grab shards to raise your combo · every 5th wave wakes the Leviathan', FIELD.width / 2, 372);
  ctx.fillStyle = '#7dffb2';
  ctx.font = `800 26px ${FONT}`;
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER or click to launch', FIELD.width / 2, 448);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`BEST  ${String(world.best).padStart(6, '0')}`, FIELD.width / 2, 500);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 14px ${FONT}`;
  ctx.fillText('P pause · M mute · R restart', FIELD.width / 2, 560);
  ctx.restore();
}

function drawGameOver(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,10,24,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText('GAME OVER', FIELD.width / 2, 240);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(String(world.score).padStart(6, '0'), FIELD.width / 2, 356);
  const isBest = world.score > 0 && world.score >= world.best;
  ctx.fillStyle = isBest ? '#ffd166' : PALETTE.muted;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${String(world.best).padStart(6, '0')}`, FIELD.width / 2, 404);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `500 19px ${FONT}`;
  ctx.fillText(`You reached WAVE ${String(world.wave).padStart(2, '0')} in the debris field.`, FIELD.width / 2, 448);
  ctx.fillStyle = '#7dffb2';
  ctx.font = `800 24px ${FONT}`;
  const blink = 0.6 + 0.4 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('Press R or ENTER to fly again', FIELD.width / 2, 512);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (world.waveState === 'banner') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.globalAlpha = Math.min(1, world.waveTimer * 2);
    ctx.fillText(`WAVE ${String(world.wave).padStart(2, '0')}`, FIELD.width / 2, FIELD.height / 2 - 20);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(world.wave % 5 === 0 ? '⚠ LEVIATHAN HULK INBOUND ⚠' : `${world.spawnQueue} hostiles incoming`, FIELD.width / 2, FIELD.height / 2 + 18);
    ctx.restore();
  } else if (world.waveState === 'clear') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dffb2';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('WAVE CLEAR', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.restore();
  }
}

function drawPaused(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,10,24,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 18px ${FONT}`;
  ctx.fillText('Press P or Esc to keep flying', FIELD.width / 2, FIELD.height / 2 + 40);
  ctx.restore();
}

export function render(ctx, world, paused) {
  ctx.save();
  const shx = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const shy = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  ctx.translate(shx, shy);

  // Backdrop: deep space, nebulas, drifting stars, faint grid.
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  for (const n of world.nebulas) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.hue);
    g.addColorStop(1, 'rgba(7,10,24,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); }
  for (let y = 0; y <= FIELD.height; y += 80) { ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); }
  ctx.stroke();
  for (const s of world.stars) {
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(s.x, s.y, s.z * 2.4, s.z * 2.4);
  }
  ctx.globalAlpha = 1;

  // Salvage shards.
  for (const s of world.shards) {
    const pulse = 0.75 + 0.25 * Math.sin(world.time * 6 + s.x);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(world.time * 2 + s.x);
    ctx.globalAlpha = Math.min(1, s.life < 2 ? s.life / 2 : 1) * pulse;
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    ctx.moveTo(0, -SHARD.radius);
    ctx.lineTo(SHARD.radius * 0.7, 0);
    ctx.lineTo(0, SHARD.radius);
    ctx.lineTo(-SHARD.radius * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Power-ups.
  for (const pu of world.powerups) {
    const def = { shield: '#4fc3f7', triple: '#ffd166', magnet: '#06d6a0', overdrive: '#f72585', life: '#ff5d8f' }[pu.kind];
    ctx.save();
    ctx.translate(pu.x, pu.y);
    ctx.fillStyle = 'rgba(13,18,38,0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = def;
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText({ shield: 'S', triple: '3×', magnet: 'M', overdrive: 'O', life: '♥' }[pu.kind], 0, 1);
    ctx.restore();
  }

  // Enemy orbs.
  for (const o of world.orbs) {
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath();
    ctx.arc(o.x, o.y, ORB.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,143,163,0.35)';
    ctx.beginPath();
    ctx.arc(o.x, o.y, ORB.radius + 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemies.
  for (const e of world.enemies) drawEnemy(ctx, e);

  // Player bolts.
  for (const b of world.bolts) {
    ctx.strokeStyle = PALETTE.bolt;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Player ship.
  const p = world.player;
  if (p.alive && world.phase !== 'title') {
    const blink = p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(p.x, p.y);
      // Shield ring.
      if (p.shield) {
        ctx.strokeStyle = 'rgba(79,195,247,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, PLAYER.radius + 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Engine glow.
      const back = p.angle + Math.PI;
      const fl = 10 + Math.random() * 8;
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(Math.cos(back + 0.4) * 10, Math.sin(back + 0.4) * 10);
      ctx.lineTo(Math.cos(back) * (10 + fl), Math.sin(back) * (10 + fl));
      ctx.lineTo(Math.cos(back - 0.4) * 10, Math.sin(back - 0.4) * 10);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(p.angle);
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.moveTo(PLAYER.radius * 1.25, 0);
      ctx.lineTo(-PLAYER.radius * 0.8, PLAYER.radius * 0.85);
      ctx.lineTo(-PLAYER.radius * 0.45, 0);
      ctx.lineTo(-PLAYER.radius * 0.8, -PLAYER.radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.playerCore;
      ctx.beginPath();
      ctx.arc(PLAYER.radius * 0.25, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Aim reticle at the mouse.
    ctx.save();
    ctx.strokeStyle = 'rgba(238,241,245,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.angle) * 44, p.y + Math.sin(p.angle) * 44, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.5 + pt.life / pt.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating score popups.
  ctx.textAlign = 'center';
  for (const pp of world.popups) {
    ctx.globalAlpha = Math.min(1, pp.life / 0.4);
    ctx.fillStyle = pp.colour;
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;

  // HUD + overlays.
  if (world.phase !== 'title') drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'over') drawGameOver(ctx, world);
  if (paused) drawPaused(ctx, world);
  ctx.restore();

  // Vignette.
  const v = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}
