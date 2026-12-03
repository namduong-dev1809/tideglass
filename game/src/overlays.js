// What is drawn over the world for the player to read: diver name and task labels, warning
// callouts pinned to what is about to fail, floating "+3 kelp" gains, and the air view legend.
import { TILE as S, T, AIR, DAY_TICKS } from './config.js';
import { liveBuildings } from './world.js';
import { roundRect } from './sprites.js';

export function drawLabels(c, divers, ui) {
  // a pill per diver: "Name · what they are doing", kept from overlapping
  const placed = [];
  for (const d of divers) {
    if (!d.alive) continue;
    const name = d.name, task = `· ${d.task.replace(' (on the way)', ' →').toLowerCase()}`;
    c.font = 'bold 12px "Trebuchet MS", sans-serif';
    const w1 = c.measureText(name).width;
    c.font = '12px "Trebuchet MS", sans-serif';
    const w = w1 + c.measureText(task).width + 22;
    let x = d.x * S + 12 - w / 2, y = d.y * S - 22;
    for (let k = 0; k < 6; k++) {
      const hit = placed.find((p) => x < p.x + p.w && x + w > p.x && y < p.y + 18 && y + 18 > p.y);
      if (!hit) break;
      y = hit.y - 19;
    }
    placed.push({ x, y, w });
    const danger = d.breath < 50 || d.state === 'collapsed' || d.state === 'sulk';
    const sel = ui.selected === d;
    c.fillStyle = sel ? 'rgba(224,172,82,0.97)' : danger ? 'rgba(150,25,25,0.95)' : 'rgba(6,18,28,0.9)';
    roundRect(c, x, y, w, 18, 9); c.fill();
    c.strokeStyle = sel ? '#ffe2a8' : `hsl(${d.hue},60%,55%)`; c.lineWidth = 1.2; roundRect(c, x + 0.5, y + 0.5, w - 1, 17, 9); c.stroke();
    c.fillStyle = `hsl(${d.hue},70%,62%)`; c.beginPath(); c.arc(x + 8, y + 9, 3.5, 0, 6.3); c.fill();
    c.font = 'bold 12px "Trebuchet MS", sans-serif';
    c.fillStyle = sel ? '#1b1206' : '#ffffff'; c.fillText(name, x + 14, y + 13.5);
    c.font = '12px "Trebuchet MS", sans-serif';
    c.fillStyle = sel ? '#2a1a06' : danger ? '#ffd0c8' : '#ffd27a'; c.fillText(task, x + 18 + w1, y + 13.5);
  }
}

export function drawLegend(c, W) {
  const x = 12, y = 40;
  c.fillStyle = 'rgba(8,24,36,0.88)'; roundRect(c, x, y, 184, 58, 8); c.fill();
  c.strokeStyle = '#e0ac52'; c.lineWidth = 1; roundRect(c, x + 0.5, y + 0.5, 183, 57, 8); c.stroke();
  c.fillStyle = '#e0ac52'; c.font = 'bold 11px Georgia, serif'; c.fillText('AIR VIEW  [O]', x + 10, y + 16);
  const items = [['rgba(30,220,235,0.9)', 'Fresh'], ['rgba(255,170,40,0.9)', 'Thin'], ['rgba(235,50,45,0.9)', 'Foul']];
  items.forEach(([col, name], k) => { c.fillStyle = col; c.fillRect(x + 10 + k * 58, y + 26, 14, 14); c.fillStyle = '#e9f3f2'; c.font = '11px sans-serif'; c.fillText(name, x + 28 + k * 58, y + 37); });
  c.fillStyle = '#8fb1b8'; c.font = '10px sans-serif'; c.fillText('Walls hold air. Hatches leak it open.', x + 10, y + 52);
}

/** Floating "+3 kelp" numbers where work pays off: they rise and fade over 16 seconds of game time. */
export function drawPops(c, game) {
  c.font = 'bold 15px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round';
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
export function drawCallouts(c, game) {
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

