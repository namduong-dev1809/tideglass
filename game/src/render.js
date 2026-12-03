// Draws the map canvas each frame: open sea and swaying kelp outside, the glass dome, seabed and
// coral, buildings, divers, the air field tint (or the full air overlay), room labels, the placement
// ghost and bubbles, through the zoom camera. Labels and callouts: overlays.js. Light, air motes
// and seasons: effects.js.
import { TILE as S, T, BUILDINGS } from './config.js';
import { breathability } from './air.js';
import { liveBuildings, domeDist } from './world.js';
import { drawSand, drawRock, drawWall, drawDoor, drawHull, drawFloor, drawSeabedDetail, drawCrack, drawBuilding, drawDiver, hash, roundRect } from './sprites.js';
import { season } from './sim.js';
import { drawLabels, drawLegend, drawPops, drawCallouts } from './overlays.js';
import { paintLight, drawMotes, drawSeason } from './effects.js';

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const terrain = document.createElement('canvas');
  terrain.width = canvas.width; terrain.height = canvas.height;
  const light = document.createElement('canvas');
  light.width = canvas.width; light.height = canvas.height;
  return { canvas, ctx, terrain, light, sig: -1, bubbles: [], motes: [], drift: [], frame: 0 };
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

  drawSeason(r, c, game, t);
  drawMotes(r, c, game);

  // placement ghost
  if (ui.hover && ui.tool) drawGhost(c, game, ui);

  // the selected diver's errand: a dotted tether to the job and a frame around it
  const sel = ui.selected;
  if (sel && sel.alive && (sel.job || (sel.path && sel.path.length))) {
    const dest = sel.job ? { x: sel.job.rect.x + sel.job.rect.w / 2, y: sel.job.rect.y + sel.job.rect.h / 2 } : { x: sel.path[sel.path.length - 1].x + 0.5, y: sel.path[sel.path.length - 1].y + 0.5 };
    c.save();
    c.strokeStyle = '#ffd27a'; c.lineWidth = 2; c.setLineDash([4, 4]); c.lineDashOffset = -t * 0.5;
    c.beginPath(); c.moveTo(sel.x * S + 12, sel.y * S + 12);
    for (const p of sel.path ?? []) c.lineTo(p.x * S + 12, p.y * S + 12);
    c.lineTo(dest.x * S, dest.y * S); c.stroke();
    if (sel.job) { c.setLineDash([]); c.lineWidth = 2.5; c.strokeRect(sel.job.rect.x * S - 2, sel.job.rect.y * S - 2, sel.job.rect.w * S + 4, sel.job.rect.h * S + 4); }
    c.restore();
  }

  // divers, then their labels on top
  const divers = [...game.divers].sort((a, b) => a.y - b.y);
  for (const d of divers) drawDiver(c, d, d.x * S + 12, d.y * S + 12, t);

  // divers sounding the glass: a ring of sound on the pane
  for (const d of game.divers) if (d.alive && d.sounding) {
    const k = (t % 40) / 40;
    c.strokeStyle = `rgba(190,240,255,${0.7 * (1 - k)})`; c.lineWidth = 1.5;
    c.beginPath(); c.arc(d.x * S + 12, d.y * S + 12, 6 + k * 16, 0, 6.3); c.stroke();
  }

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
