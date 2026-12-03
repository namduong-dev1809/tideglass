// Light and water: day and night with lamp glow, air motes riding the air gradient, and the
// look of each season (plankton glow, silt fog, falling grit and red-veined glass).
import { TILE as S, T } from './config.js';
import { liveBuildings } from './world.js';
import { hash } from './sprites.js';
import { hourOf, season } from './sim.js';

export function paintLight(r, game, t) {
  const h = hourOf(game);
  // 0 at midday, up to 0.62 deep at night, easing through dusk and dawn
  const night = h < 5 || h > 21 ? 1 : h < 7 ? (7 - h) / 2 : h > 19 ? (h - 19) / 2 : 0;
  const c = r.ctx;
  // sunlight shafts by day
  if (night < 1) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) {
      const x = ((k * 230 + t * 0.15) % 1400) - 200;
      const g = c.createLinearGradient(x, 0, x + 160, 624);
      g.addColorStop(0, `rgba(160,230,255,${0.07 * (1 - night)})`); g.addColorStop(1, 'rgba(160,230,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x + 260, 624); c.lineTo(x + 140, 624); c.fill();
    }
    c.restore();
  }
  if (night <= 0) return;
  const l = r.light.getContext('2d');
  l.globalCompositeOperation = 'source-over';
  l.clearRect(0, 0, r.light.width, r.light.height);
  l.fillStyle = `rgba(4,10,30,${0.74 * night})`;
  l.fillRect(0, 0, r.light.width, r.light.height);
  l.globalCompositeOperation = 'destination-out';
  const hole = (x, y, rad, a = 1) => { const g = l.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); l.fillStyle = g; l.beginPath(); l.arc(x, y, rad, 0, 6.3); l.fill(); };
  const glows = [];
  for (const b of liveBuildings(game.world)) {
    if (!b.built) continue;
    const cx = (b.x + b.w / 2) * S, cy = (b.y + b.h / 2) * S;
    if (b.kind === 'lamp') { hole(cx, cy, 90); glows.push([cx, cy, 70, '255,200,110']); }
    else if (b.kind === 'vat' && b.burn > 0) { hole(cx, cy, 70, 0.8); glows.push([cx, cy, 45, '120,255,170']); }
    else if (b.kind === 'kiln') { hole(cx, cy, 60, 0.7); glows.push([cx, cy, 40, '255,140,60']); }
    else if (b.kind === 'beacon') { hole(cx, cy, 160); glows.push([cx, cy, 90, '255,245,190']); }
  }
  for (const d of game.divers) if (d.alive && d.state !== 'sleep') hole(d.x * S + 12, d.y * S + 6, 34, 0.9);
  c.drawImage(r.light, 0, 0);
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const [x, y, rad, rgb] of glows) { const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(${rgb},${0.22 * night})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 6.3); c.fill(); }
  c.restore();
}

/** Air you can see: motes ride the fresh-air gradient, from the vats through open hatches toward
 *  thin air and cracks, so "air spreads tile by tile" shows even with the overlay off. */
export function drawMotes(r, c, game) {
  const { world } = game, { fresh } = world.air, W = world.w;
  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < world.h && isOpenTile(world.tiles[y * W + x]);
  const vats = liveBuildings(world).filter((b) => b.kind === 'vat' && b.built && b.burn > 0);
  while (r.motes.length < 110) {
    const v = vats.length && Math.random() < 0.35 ? vats[(Math.random() * vats.length) | 0] : null;
    const x = v ? v.x + Math.random() * 2 : Math.random() * W, y = v ? v.y + Math.random() * 2 : Math.random() * world.h;
    r.motes.push({ x, y, px: x, py: y, life: 60 + Math.random() * 120 });
  }
  c.lineCap = 'round';
  for (const m of r.motes) {
    const tx = m.x | 0, ty = m.y | 0;
    if (!open(tx, ty)) { m.life = 0; continue; }
    const i = ty * W + tx, f = fresh[i];
    const at = (x, y) => (open(x, y) ? fresh[y * W + x] : f);
    const gx = at(tx + 1, ty) - at(tx - 1, ty), gy = at(tx, ty + 1) - at(tx, ty - 1);
    let vx = -gx * 1.6 + (Math.random() - 0.5) * 0.01, vy = -gy * 1.6 + (Math.random() - 0.5) * 0.01;
    const sp = Math.hypot(vx, vy);
    if (sp > 0.09) { vx *= 0.09 / sp; vy *= 0.09 / sp; }
    m.px = m.x; m.py = m.y; m.x += vx; m.y += vy;
    m.life -= sp < 0.004 ? 3 : 1;
    const a = Math.min(1, m.life / 40) * Math.min(0.6, 0.1 + f * 0.45);
    c.strokeStyle = `rgba(215,248,255,${a})`; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(m.px * S - vx * S * 3, m.py * S - vy * S * 3); c.lineTo(m.x * S, m.y * S); c.stroke();
  }
  c.lineCap = 'butt';
  r.motes = r.motes.filter((m) => m.life > 0);
}

/** Each season changes the water: plankton glow in Bloom Tide, silt fog in the Murk, falling
 *  grit and red-veined glass in the Quake Season. */
export function drawSeason(r, c, game, t) {
  const s = season(game), W = c.canvas.width, H = c.canvas.height;
  const kind = s.name.startsWith('Murk') ? 'murk' : s.name.startsWith('Quake') ? 'quake' : 'bloom';
  if (kind === 'murk') { c.fillStyle = 'rgba(120,95,50,0.13)'; c.fillRect(0, 0, W, H); }
  if (kind === 'quake') {
    // red fissure veins on the dome glass, pulsing
    const a = 0.35 + Math.sin(t * 0.08) * 0.15;
    c.strokeStyle = `rgba(255,80,70,${a})`; c.lineWidth = 1.5;
    for (let k = 0; k < 9; k++) {
      const ang = k * 0.7 + 0.3, ex = W / 2 + Math.cos(ang) * (18.6 * S + 4), ey = H / 2 + Math.sin(ang) * (12.2 * S + 4);
      c.beginPath(); c.moveTo(ex, ey);
      for (let j = 1; j < 4; j++) c.lineTo(ex - Math.cos(ang) * j * 9 + hash(k, j) * 10 - 5, ey - Math.sin(ang) * j * 9 + hash(j, k) * 10 - 5);
      c.stroke();
    }
  }
  while (r.drift.length < 70) r.drift.push({ x: Math.random() * W, y: Math.random() * H, v: 0.2 + Math.random() * 0.5, s: Math.random() });
  for (const p of r.drift) {
    if (kind === 'bloom') { p.y -= p.v * 0.6; p.x += Math.sin((t + p.s * 100) * 0.03) * 0.3; c.fillStyle = `rgba(140,255,190,${0.25 + p.s * 0.35})`; c.beginPath(); c.arc(p.x, p.y, 1.2 + p.s * 1.6, 0, 6.3); c.fill(); }
    else if (kind === 'murk') { p.x += p.v * 0.5; p.y += Math.sin((t + p.s * 50) * 0.02) * 0.2; c.fillStyle = `rgba(170,140,90,${0.25 + p.s * 0.3})`; c.fillRect(p.x, p.y, 2 + p.s * 2, 1.5); }
    else { p.y += p.v * 2.2; c.fillStyle = `rgba(230,200,180,${0.3 + p.s * 0.3})`; c.fillRect(p.x, p.y, 1.5, 3); }
    if (p.y < 0) p.y = H; if (p.y > H) p.y = 0; if (p.x > W) p.x = 0;
  }
}
const isOpenTile = (tt) => tt === T.SAND || tt === T.DOOR || tt === T.CRACK;

