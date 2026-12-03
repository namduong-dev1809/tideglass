// Draws the map canvas each frame: open sea and swaying kelp outside, the glass dome, seabed and
// coral, buildings, divers with name/task labels, the air field tint (or the full air overlay),
// room labels, the placement ghost, bubbles, and day/night light with lamps.
import { TILE as S, T, BUILDINGS, AIR, DAY_TICKS } from './config.js';
import { breathability } from './air.js';
import { liveBuildings, domeDist } from './world.js';
import { drawSand, drawRock, drawWall, drawDoor, drawHull, drawFloor, drawSeabedDetail, drawCrack, drawBuilding, drawDiver, hash, roundRect } from './sprites.js';
import { hourOf, season } from './sim.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const terrain = document.createElement('canvas');
  terrain.width = canvas.width; terrain.height = canvas.height;
  const light = document.createElement('canvas');
  light.width = canvas.width; light.height = canvas.height;
  return { canvas, ctx, terrain, light, sig: -1, bubbles: [], frame: 0 };
}

function tileSig(world) {
  let s = liveBuildings(world).filter((b) => b.built).length;
  for (let i = 0; i < world.tiles.length; i++) s = (s * 31 + world.tiles[i] + 1) | 0;
  return s;
}

function paintTerrain(r, world) {
  const c = r.terrain.getContext('2d');
  c.clearRect(0, 0, r.terrain.width, r.terrain.height);
  const at = (x, y) => (x < 0 || y < 0 || x >= world.w || y >= world.h ? T.SEA : world.tiles[y * world.w + x]);
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    const t = at(x, y), px = x * S, py = y * S;
    if (t === T.SAND || t === T.DOOR) {
      const room = world.roomOf[y * world.w + x] >= 0 ? world.rooms[world.roomOf[y * world.w + x]].name : 'Open Dome';
      if (t === T.SAND && room !== 'Open Dome') drawFloor(c, x, y, px, py, room);
      else { drawSand(c, x, y, px, py); if (t === T.SAND) drawSeabedDetail(c, x, y, px, py); }
    }
    else if (t === T.ROCK || t === T.ORE) drawRock(c, x, y, px, py, t === T.ORE);
    else if (t === T.WALL) {
      const isW = (xx, yy) => [T.WALL, T.HULL, T.DOOR].includes(at(xx, yy));
      drawWall(c, px, py, { u: isW(x, y - 1), d: isW(x, y + 1), l: isW(x - 1, y), r: isW(x + 1, y) });
    } else if (t === T.HULL) drawHull(c, px, py, x, y);
  }
  // soft shadow where seabed meets rock or wall
  c.fillStyle = 'rgba(30,10,30,0.18)';
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    if (at(x, y) !== T.SAND) continue;
    if ([T.ROCK, T.ORE, T.WALL].includes(at(x, y - 1))) c.fillRect(x * S, y * S, S, 5);
  }
}

function paintSea(c, w, h, t, s) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#16677f'); g.addColorStop(1, '#0a2b45');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = s.tint + '55'; c.fillRect(0, 0, w, h);
  // caustic ripples
  c.strokeStyle = 'rgba(160,230,255,0.07)'; c.lineWidth = 2;
  for (let k = 0; k < 14; k++) {
    c.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const y = k * 48 + Math.sin(x * 0.02 + t * 0.02 + k) * 10 + Math.sin(x * 0.05 - t * 0.03) * 4;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  }
}

function paintOutside(c, world, t) {
  // kelp forest and stones on the open sea floor around the dome
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    if (world.tiles[y * world.w + x] !== T.SEA || domeDist(x, y) < 1.05) continue;
    const v = hash(x, y, 3);
    const px = x * S + 12, py = y * S + 20;
    if (v < 0.22) {
      const sway = Math.sin(t * 0.03 + x * 0.7 + y) * 4;
      c.strokeStyle = v < 0.1 ? '#2f8a5a' : '#3d9a4f'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + sway, py - 14, px + sway * 2, py - 26 - v * 30); c.stroke();
      c.lineCap = 'butt';
    } else if (v < 0.3) {
      c.fillStyle = '#20364a'; c.beginPath(); c.ellipse(px, py - 6, 7 + v * 10, 5, 0, 0, 6.3); c.fill();
    } else if (v < 0.33) {
      c.fillStyle = '#e07a8a88'; c.beginPath(); c.arc(px, py - 8, 5, 0, 6.3); c.fill();
    }
  }
  // fish schools passing by
  for (let k = 0; k < 7; k++) {
    const fx = ((t * (0.4 + k * 0.07) + k * 260) % 1200) - 120, fy = 40 + ((k * 137) % 540);
    if (domeDist(fx / S, fy / S) < 1.05) continue;
    c.fillStyle = 'rgba(190,235,255,0.35)';
    c.beginPath(); c.ellipse(fx, fy, 6, 2.5, 0, 0, 6.3); c.fill();
    c.beginPath(); c.moveTo(fx - 6, fy); c.lineTo(fx - 10, fy - 3); c.lineTo(fx - 10, fy + 3); c.fill();
  }
}

/** Air colour for a breathability value: red when foul, amber when thin, sea-glass blue when good. */
function airColor(b, a) {
  if (b < 0.2) return `rgba(235,45,45,${a})`;
  if (b < 0.45) return `rgba(255,${Math.round(90 + (b - 0.2) * 400)},40,${a * 0.9})`;
  const t = Math.min(1, (b - 0.45) / 0.55);
  return `rgba(${Math.round(120 - t * 100)},${Math.round(230 - t * 60)},${Math.round(210 + t * 45)},${a * (0.55 + t * 0.25)})`;
}

export function render(r, game, ui) {
  const { ctx: c, canvas } = r;
  const { world } = game;
  const t = r.frame++;
  const W = canvas.width, H = canvas.height;
  const sig = tileSig(world);
  if (sig !== r.sig) { paintTerrain(r, world); r.sig = sig; }

  c.save();
  if (game.shake > 0) c.translate((Math.random() - 0.5) * game.shake * 0.3, (Math.random() - 0.5) * game.shake * 0.3);
  const s = season(game);
  paintSea(c, W, H, t, s);
  // camera: zoom about a world point (ui.cam), identity at zoom 1
  const cam = ui.cam ?? { z: 1, x: W / 2, y: H / 2 };
  c.save();
  c.translate(W / 2, H / 2); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
  paintOutside(c, world, t);
  c.drawImage(r.terrain, 0, 0);

  // dome rim highlight
  c.save();
  c.strokeStyle = 'rgba(170,235,255,0.16)'; c.lineWidth = 26;
  c.beginPath(); c.ellipse(W / 2, H / 2, 18.6 * S - 4, 12.2 * S - 4, 0, 0, 6.3); c.stroke();
  c.strokeStyle = 'rgba(200,245,255,0.5)'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(W / 2, H / 2, 18.6 * S + 6, 12.2 * S + 6, 0, 0, 6.3); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(W / 2, H / 2, 18.6 * S + 2, 12.2 * S + 2, 0, 3.6, 4.6); c.stroke();
  c.restore();

  // hatches and cracks change every frame
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    const i = y * world.w + x, tt = world.tiles[i];
    if (tt === T.DOOR) drawDoor(c, x * S, y * S, game.doorOpen[i] === 1, world.tiles[i - 1] === T.WALL || world.tiles[i + 1] === T.WALL ? false : true);
    else if (tt === T.CRACK) { drawCrack(c, x * S, y * S, t); if (t % 3 === 0) r.bubbles.push({ x: x * S + 12, y: y * S + 12, vx: (x - world.w / 2) * 0.05, vy: -0.8, life: 60, red: false }); }
  }

  // air: a light tint always, the full map when the overlay is on
  const overlay = ui.overlay;
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    const i = y * world.w + x, tt = world.tiles[i];
    if (tt !== T.SAND && tt !== T.DOOR && tt !== T.CRACK) continue;
    const b = breathability(world.air, i);
    if (overlay) { c.fillStyle = airColor(b, 0.5); c.fillRect(x * S, y * S, S, S); if ((x + y) % 2 === 0 && b > 0.05) { c.fillStyle = 'rgba(255,255,255,0.10)'; c.beginPath(); c.arc(x * S + 12, y * S + 12, 2 + b * 4, 0, 6.3); c.fill(); } }
    else if (b < 0.35) { c.fillStyle = `rgba(200,40,60,${0.3 * (1 - b / 0.35)})`; c.fillRect(x * S, y * S, S, S); }
  }

  // dig orders
  for (const i of world.digOrders) {
    const x = (i % world.w) * S, y = Math.floor(i / world.w) * S;
    // a mark no diver can reach (buried inside rock) shows red until rock beside it is dug
    const j = game.jobs.get(`dig:${i}`);
    const stuck = j && j.unreachable && game.t - j.unreachable < 200;
    const col = stuck ? '#ff6b5e' : '#ffc65c';
    c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([3, 3]); c.strokeRect(x + 2, y + 2, S - 4, S - 4); c.setLineDash([]);
    c.fillStyle = col; c.font = 'bold 12px sans-serif'; c.fillText(stuck ? '✕' : '⛏', x + 6, y + 17);
  }

  // buildings
  for (const b of liveBuildings(world)) {
    drawBuilding(c, b, b.x * S, b.y * S, t);
    if (b.kind === 'vat' && b.burn > 0 && !b.idle && t % 6 === 0) r.bubbles.push({ x: b.x * S + 24 + (Math.random() - 0.5) * 20, y: b.y * S + 20, vx: 0, vy: -0.5, life: 50 });
  }

  // room labels
  c.font = 'bold 11px "Trebuchet MS", sans-serif'; c.textAlign = 'center';
  for (const room of world.rooms) {
    if (room.cells.length < 4 || room.name === 'Open Dome') continue;
    let sx = 0, minY = 1e9;
    for (const cell of room.cells) { sx += cell % world.w; minY = Math.min(minY, Math.floor(cell / world.w)); }
    const lx = (sx / room.cells.length + 0.5) * S, ly = minY * S + 11;
    let air = 0; for (const cell of room.cells) air += breathability(world.air, cell);
    air /= room.cells.length;
    const text = `${room.name.toUpperCase()} · AIR ${Math.round(air * 100)}%`;
    const tw = c.measureText(text).width + 12;
    c.fillStyle = 'rgba(8,24,36,0.72)'; roundRect(c, lx - tw / 2, ly - 9, tw, 14, 6); c.fill();
    c.fillStyle = air < 0.25 ? '#ff8a80' : air < 0.5 ? '#ffd27a' : '#bff2ff'; c.fillText(text, lx, ly + 2);
  }
  c.textAlign = 'left';

  // placement ghost
  if (ui.hover && ui.tool) drawGhost(c, game, ui);

  // divers, then their labels on top
  const divers = [...game.divers].sort((a, b) => a.y - b.y);
  for (const d of divers) drawDiver(c, d, d.x * S + 12, d.y * S + 12, t);

  // bubbles
  for (const p of r.bubbles) {
    p.x += p.vx + Math.sin((p.life + p.x) * 0.2) * 0.3; p.y += p.vy; p.life -= 1;
    c.strokeStyle = `rgba(220,250,255,${Math.min(1, p.life / 30) * 0.8})`; c.lineWidth = 1;
    c.beginPath(); c.arc(p.x, p.y, 1.5 + (60 - p.life) * 0.03, 0, 6.3); c.stroke();
  }
  r.bubbles = r.bubbles.filter((p) => p.life > 0).slice(-220);

  paintLight(r, game, t);
  drawLabels(c, divers, ui);
  drawCallouts(c, game);
  drawPops(c, game);
  c.restore();
  // vignette: the open sea darkens toward the frame's edges
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, W * 0.66);
  v.addColorStop(0, 'rgba(2,10,20,0)'); v.addColorStop(1, 'rgba(2,10,20,0.35)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  if (overlay) drawLegend(c, W);
  c.restore();
}

function drawGhost(c, game, ui) {
  const { x, y } = ui.hover;
  if (ui.tool === 'dig' || ui.tool === 'cancel' || ui.tool === 'select') {
    c.strokeStyle = ui.tool === 'cancel' ? '#ff6b5e' : '#ffc65c'; c.lineWidth = 2; c.strokeRect(x * S + 1, y * S + 1, S - 2, S - 2);
    return;
  }
  const def = BUILDINGS[ui.tool];
  const ok = ui.ghostOk;
  c.save();
  c.globalAlpha = 0.6;
  drawBuilding(c, { kind: ui.tool, w: def.size[0], h: def.size[1], built: true, progress: 1, fuel: 0, burn: 0, growth: 0.3 }, x * S, y * S, 0);
  c.restore();
  c.fillStyle = ok ? 'rgba(111,207,122,0.25)' : 'rgba(255,80,70,0.3)';
  c.fillRect(x * S, y * S, def.size[0] * S, def.size[1] * S);
  c.strokeStyle = ok ? '#8ff09a' : '#ff6b5e'; c.lineWidth = 2;
  c.strokeRect(x * S + 1, y * S + 1, def.size[0] * S - 2, def.size[1] * S - 2);
}

function paintLight(r, game, t) {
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

function drawLabels(c, divers, ui) {
  c.font = 'bold 11px "Trebuchet MS", sans-serif';
  const placed = [];
  for (const d of divers) {
    if (!d.alive) continue;
    const name = d.name, task = d.task;
    const w1 = c.measureText(name).width;
    c.font = '11px "Trebuchet MS", sans-serif';
    const w2 = c.measureText(task).width;
    c.font = 'bold 11px "Trebuchet MS", sans-serif';
    const w = w1 + w2 + 18;
    let x = d.x * S + 12 - w / 2, y = d.y * S - 14;
    for (let k = 0; k < 6; k++) {
      const hit = placed.find((p) => x < p.x + p.w && x + w > p.x && y < p.y + 16 && y + 16 > p.y);
      if (!hit) break;
      y = hit.y - 17;
    }
    placed.push({ x, y, w });
    const danger = d.breath < 50 || d.state === 'collapsed' || d.state === 'sulk';
    const sel = ui.selected === d;
    c.fillStyle = sel ? 'rgba(224,172,82,0.95)' : danger ? 'rgba(120,20,20,0.9)' : 'rgba(8,24,36,0.82)';
    roundRect(c, x, y, w, 16, 8); c.fill();
    c.fillStyle = `hsl(${d.hue},70%,62%)`; c.beginPath(); c.arc(x + 7, y + 8, 3, 0, 6.3); c.fill();
    c.fillStyle = sel ? '#1b1206' : '#ffffff'; c.fillText(name, x + 13, y + 12);
    c.font = '11px "Trebuchet MS", sans-serif';
    c.fillStyle = sel ? '#2a1a06' : danger ? '#ffd0c8' : '#a9dbe6'; c.fillText(task, x + 16 + w1, y + 12);
    c.font = 'bold 11px "Trebuchet MS", sans-serif';
  }
}

function drawLegend(c, W) {
  const x = W - 196, y = 12;
  c.fillStyle = 'rgba(8,24,36,0.88)'; roundRect(c, x, y, 184, 58, 8); c.fill();
  c.strokeStyle = '#e0ac52'; c.lineWidth = 1; roundRect(c, x + 0.5, y + 0.5, 183, 57, 8); c.stroke();
  c.fillStyle = '#e0ac52'; c.font = 'bold 11px Georgia, serif'; c.fillText('AIR VIEW  [O]', x + 10, y + 16);
  const items = [['rgba(30,220,235,0.9)', 'Fresh'], ['rgba(255,170,40,0.9)', 'Thin'], ['rgba(235,50,45,0.9)', 'Foul']];
  items.forEach(([col, name], k) => { c.fillStyle = col; c.fillRect(x + 10 + k * 58, y + 26, 14, 14); c.fillStyle = '#e9f3f2'; c.font = '11px sans-serif'; c.fillText(name, x + 28 + k * 58, y + 37); });
  c.fillStyle = '#8fb1b8'; c.font = '10px sans-serif'; c.fillText('Walls hold air. Hatches leak it open.', x + 10, y + 52);
}

/** Floating "+3 kelp" numbers where work pays off: they rise and fade over 16 seconds of game time. */
function drawPops(c, game) {
  c.font = 'bold 13px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
  for (const p of game.pops) {
    const age = game.t - p.t;
    if (age < 0 || age > 160) continue;
    const x = p.x * S, y = p.y * S - 4 - age * 0.12;
    c.globalAlpha = age < 110 ? 1 : 1 - (age - 110) / 50;
    c.strokeStyle = 'rgba(4,14,22,0.9)'; c.lineWidth = 4; c.strokeText(p.text, x, y);
    c.fillStyle = p.col; c.fillText(p.text, x, y);
  }
  c.globalAlpha = 1; c.textAlign = 'left';
}

/** Big warnings pinned to what is about to go wrong: a vat about to run dry, a crack bleeding air. */
function drawCallouts(c, game) {
  const { world, stock } = game;
  const notes = [];
  for (const b of liveBuildings(world)) {
    if (b.kind !== 'vat' || !b.built || b.idle) continue;
    const left = b.burn + b.fuel * AIR.vatBurnTicks;
    if (left <= 0) notes.push([b.x + 1, b.y, 'VAT STARVED · NO AIR MADE']);
    else if (left < 500 && stock.kelp < 1) notes.push([b.x + 1, b.y, `VAT DRY IN ${Math.ceil((left / DAY_TICKS) * 24)}H · NO KELP`]);
  }
  for (let i = 0; i < world.tiles.length; i++) {
    if (world.tiles[i] !== T.CRACK) continue;
    // one callout per cluster of cracks
    if (notes.some(([nx, ny]) => Math.abs(nx - (i % world.w) - 0.5) + Math.abs(ny - Math.floor(i / world.w)) < 5)) continue;
    notes.push([(i % world.w) + 0.5, Math.floor(i / world.w), stock.glass < 1 ? 'AIR BLEEDING OUT · NO GLASS' : 'AIR BLEEDING OUT · PATCH: 1 GLASS']);
  }
  c.font = 'bold 12px "Trebuchet MS", sans-serif'; c.textAlign = 'center';
  for (const [tx, ty, text] of notes.slice(0, 3)) {
    const w = c.measureText(text).width + 18;
    const x = Math.min(Math.max(tx * S, w / 2 + 6), c.canvas.width - w / 2 - 6), y = Math.max(ty * S - 26, 18);
    c.strokeStyle = '#ff6b5e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(tx * S, ty * S); c.stroke();
    c.fillStyle = '#c8322b'; roundRect(c, x - w / 2, y - 10, w, 20, 6); c.fill();
    c.strokeStyle = '#ffe2dc'; c.lineWidth = 1.5; roundRect(c, x - w / 2, y - 10, w, 20, 6); c.stroke();
    c.fillStyle = '#fff'; c.fillText(text, x, y + 4);
  }
  c.textAlign = 'left';
}
