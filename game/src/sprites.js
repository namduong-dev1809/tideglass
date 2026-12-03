// Hand-drawn canvas art for TIDEGLASS: seabed tiles, coral, dome glass, buildings, divers in
// brass helmets, and the small icons used by the top bar and the build menu. No image files.
import { TILE as S } from './config.js';

const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export { hash };

export function drawSand(c, x, y, px, py) {
  const v = hash(x, y);
  c.fillStyle = `hsl(${36 + v * 6}, ${42 + v * 8}%, ${64 + v * 6}%)`;
  c.fillRect(px, py, S, S);
  c.fillStyle = 'rgba(255,240,210,0.25)';
  for (let k = 0; k < 4; k++) c.fillRect(px + hash(x, y, k) * 22, py + hash(y, x, k) * 22, 2, 1);
  c.fillStyle = 'rgba(90,70,40,0.18)';
  for (let k = 0; k < 3; k++) c.fillRect(px + hash(x, y, k + 9) * 22, py + hash(y, x, k + 9) * 22, 1.5, 1.5);
  if (v > 0.8) { // a tiny shell
    c.fillStyle = '#f4e3d0'; c.beginPath(); c.arc(px + 7 + v * 8, py + 14, 2, 0, Math.PI); c.fill();
  }
}

export function drawRock(c, x, y, px, py, ore) {
  c.fillStyle = '#4b2a47';
  c.fillRect(px, py, S, S);
  const cols = ['#e2797f', '#c85a7c', '#f0a060', '#d8708f', '#ff9f8a'];
  for (let k = 0; k < 5; k++) {
    const r = 4 + hash(x, y, k) * 5, cx = px + 4 + hash(x, y, k + 3) * 16, cy = py + 4 + hash(y, x, k + 5) * 16;
    c.fillStyle = cols[(k + Math.floor(hash(x, y) * 5)) % cols.length];
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,230,230,0.35)';
    c.beginPath(); c.arc(cx - r * 0.3, cy - r * 0.35, r * 0.35, 0, Math.PI * 2); c.fill();
  }
  if (ore) {
    for (let k = 0; k < 3; k++) {
      const cx = px + 5 + hash(x, y, k + 20) * 14, cy = py + 5 + hash(y, x, k + 20) * 14;
      const g = c.createRadialGradient(cx - 1, cy - 1, 0.5, cx, cy, 3.6);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f1e9d8'); g.addColorStop(1, '#a89c86');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 3.4, 0, Math.PI * 2); c.fill();
    }
  }
}

export function drawWall(c, px, py, n) {
  // a raised coral-block wall: lit top face, and a dark front face where the tile below is open floor
  const front = !n.d ? 7 : 0;
  c.fillStyle = '#3a6c7f'; c.fillRect(px, py, S, S - front);
  c.fillStyle = '#4b8296'; c.fillRect(px + 2, py + 2, S - 4, S - 4 - front);
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(px + 2, py + 2, S - 4, 3);
  if (front) {
    c.fillStyle = '#1b3743'; c.fillRect(px, py + S - front, S, front);
    c.fillStyle = '#e0ac52'; c.fillRect(px, py + S - front, S, 2);
    c.fillStyle = '#b98a3e'; c.fillRect(px + 5, py + S - 4, 2, 2); c.fillRect(px + 17, py + S - 4, 2, 2);
  }
  c.fillStyle = 'rgba(10,25,32,0.55)';
  if (!n.u) c.fillRect(px, py, S, 1.5);
  if (!n.l) c.fillRect(px, py, 1.5, S);
  if (!n.r) c.fillRect(px + S - 1.5, py, 1.5, S);
}

export function drawDoor(c, px, py, open, vertical) {
  c.fillStyle = '#1b3240'; c.fillRect(px, py, S, S);
  c.fillStyle = open ? '#0c1a24' : '#4d7f8f';
  if (vertical) c.fillRect(px + 6, py + 1, 12, S - 2); else c.fillRect(px + 1, py + 6, S - 2, 12);
  c.strokeStyle = '#e0ac52'; c.lineWidth = 2;
  c.beginPath(); c.arc(px + 12, py + 12, open ? 3 : 5, 0, Math.PI * 2); c.stroke();
  if (!open) { c.beginPath(); c.moveTo(px + 7, py + 12); c.lineTo(px + 17, py + 12); c.moveTo(px + 12, py + 7); c.lineTo(px + 12, py + 17); c.stroke(); }
}

export function drawHull(c, px, py, x, y) {
  // the dome's foundation ring: riveted dark plates under the glass
  c.fillStyle = '#1d4352'; c.fillRect(px, py, S, S);
  c.fillStyle = '#25576a'; c.fillRect(px + 1, py + 1, S - 2, S - 2);
  c.fillStyle = 'rgba(160,235,255,0.18)'; c.fillRect(px + 1, py + 1, S - 2, 6);
  c.fillStyle = '#c8954a';
  c.fillRect(px + 4, py + 4, 2, 2); c.fillRect(px + S - 6, py + S - 6, 2, 2);
}

/** Room floors, styled by what the room is for. */
export function drawFloor(c, x, y, px, py, room) {
  const v = hash(x, y, 7);
  if (room === 'Main Hall' || room === 'Mess' || room === 'Spare Room') {
    c.fillStyle = (y % 2) ? '#a86f3f' : '#b47946'; c.fillRect(px, py, S, S);
    c.fillStyle = 'rgba(40,20,5,0.35)'; c.fillRect(px, py + S - 1, S, 1);
    c.fillRect(px + ((x * 7 + y * 13) % 3) * 8, py, 1, S);
    c.fillStyle = 'rgba(255,220,170,0.08)'; c.fillRect(px, py + 2, S, 3);
  } else if (room === 'Bunkroom') {
    c.fillStyle = (x + y) % 2 ? '#9c5560' : '#a65e68'; c.fillRect(px, py, S, S);
    c.strokeStyle = 'rgba(240,200,150,0.25)'; c.lineWidth = 1; c.strokeRect(px + 3.5, py + 3.5, S - 7, S - 7);
  } else if (room === 'Kelp Garden') {
    c.fillStyle = '#566e3a'; c.fillRect(px, py, S, S);
    c.fillStyle = 'rgba(140,210,110,0.35)';
    for (let k = 0; k < 5; k++) c.fillRect(px + hash(x, y, k) * 22, py + hash(y, x, k + 2) * 22, 2, 2);
  } else {
    c.fillStyle = '#5d7884'; c.fillRect(px, py, S, S);
    c.fillStyle = '#6b8a96'; c.fillRect(px + 1, py + 1, S - 2, S - 2);
    c.strokeStyle = 'rgba(20,35,42,0.6)'; c.lineWidth = 1;
    for (let k = 6; k < S; k += 6) { c.beginPath(); c.moveTo(px + k + 0.5, py + 2); c.lineTo(px + k + 0.5, py + S - 2); c.stroke(); }
    c.fillStyle = '#9db4bd'; c.fillRect(px + 2, py + 2, 1.5, 1.5); c.fillRect(px + S - 4, py + S - 4, 1.5, 1.5);
  }
  if (v > 0.93) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(px + 4, py + 4, 8, 6); }
}

/** Life on the open seabed inside the dome: seagrass, pebbles, starfish, anemones. */
export function drawSeabedDetail(c, x, y, px, py) {
  const v = hash(x, y, 11);
  if (v < 0.07) {
    c.strokeStyle = '#4f9a58'; c.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(px + 6 + k * 3, py + 20); c.quadraticCurveTo(px + 4 + k * 4, py + 12, px + 7 + k * 3 + (k % 2 ? 3 : -2), py + 6 + k); c.stroke(); }
  } else if (v < 0.11) {
    c.fillStyle = '#e8834a';
    c.save(); c.translate(px + 12, py + 12); c.rotate(v * 30);
    c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.2 : 6; const a = (k / 10) * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill();
    c.restore();
  } else if (v < 0.15) {
    c.fillStyle = '#8c8578'; c.beginPath(); c.ellipse(px + 8, py + 14, 4, 3, 0.3, 0, 6.3); c.fill();
    c.fillStyle = '#a69e90'; c.beginPath(); c.ellipse(px + 15, py + 10, 3, 2, 0, 0, 6.3); c.fill();
  } else if (v < 0.17) {
    c.fillStyle = '#c75b8f'; c.beginPath(); c.arc(px + 12, py + 12, 4, 0, 6.3); c.fill();
    c.fillStyle = '#ffb3d6'; for (let k = 0; k < 6; k++) { const a = k * 1.05; c.beginPath(); c.arc(px + 12 + Math.cos(a) * 5.5, py + 12 + Math.sin(a) * 5.5, 1.4, 0, 6.3); c.fill(); }
  }
}

export function drawCrack(c, px, py, t) {
  c.fillStyle = 'rgba(150,225,255,0.25)'; c.fillRect(px, py, S, S);
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.25);
  c.fillStyle = `rgba(255,80,70,${0.25 + pulse * 0.35})`; c.fillRect(px, py, S, S);
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(px + 2, py + 4); c.lineTo(px + 10, py + 11); c.lineTo(px + 7, py + 16); c.lineTo(px + 16, py + 22);
  c.moveTo(px + 10, py + 11); c.lineTo(px + 21, py + 8); c.stroke();
}

// ---- buildings ----
export function drawBuilding(c, b, px, py, t) {
  const W = b.w * S, H = b.h * S;
  c.save();
  if (!b.built) c.globalAlpha = 0.45;
  (DRAW[b.kind] ?? (() => {}))(c, px, py, W, H, b, t);
  c.restore();
  if (!b.built) {
    c.save();
    c.setLineDash([4, 3]); c.strokeStyle = '#9fe6ff'; c.lineWidth = 2;
    c.strokeRect(px + 1, py + 1, W - 2, H - 2);
    c.setLineDash([]);
    c.fillStyle = '#071722'; c.fillRect(px + 3, py + H - 7, W - 6, 4);
    c.fillStyle = '#9fe6ff'; c.fillRect(px + 3, py + H - 7, (W - 6) * b.progress, 4);
    c.restore();
  }
}

function plate(c, x, y, w, h, fill, edge = '#e0ac52') {
  c.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(c, x + 2, y + 3, w, h, 5); c.fill();
  c.fillStyle = fill; roundRect(c, x, y, w, h, 5); c.fill();
  c.strokeStyle = '#06121b'; c.lineWidth = 3; roundRect(c, x - 0.5, y - 0.5, w + 1, h + 1, 5); c.stroke();
  c.strokeStyle = edge; c.lineWidth = 2; roundRect(c, x + 1, y + 1, w - 2, h - 2, 5); c.stroke();
}
export function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

const DRAW = {
  vat(c, x, y, W, H, b, t) {
    plate(c, x + 2, y + 2, W - 4, H - 4, '#2d4b57');
    const cx = x + W / 2, cy = y + H / 2, r = W / 2 - 7;
    const on = b.burn > 0 && !b.idle;
    const g = c.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, r);
    g.addColorStop(0, on ? '#b8ffcf' : '#6f9c88'); g.addColorStop(1, on ? '#1f9c6a' : '#2c5848');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#cfefff'; c.lineWidth = 2; c.stroke();
    if (on) for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + t * 0.03, rr = ((t * 0.4 + k * 7) % r);
      c.fillStyle = 'rgba(230,255,240,0.8)'; c.beginPath(); c.arc(cx + Math.cos(a) * rr * 0.7, cy + Math.sin(a) * rr * 0.7, 1.6, 0, Math.PI * 2); c.fill();
    }
    // fuel pips
    for (let k = 0; k < 4; k++) { c.fillStyle = k < b.fuel ? '#6fcf7a' : '#11222b'; c.fillRect(x + 6 + k * 9, y + H - 8, 7, 4); }
  },
  bunk(c, x, y, W, H) {
    plate(c, x + 2, y + 1, W - 4, H - 2, '#6b4a33', '#3b2516');
    c.fillStyle = '#e9e1cf'; roundRect(c, x + 4, y + 3, W - 8, H - 6, 3); c.fill();
    c.fillStyle = '#ffffff'; roundRect(c, x + 5, y + 4, W - 10, 8, 3); c.fill();
    c.fillStyle = '#3f86a8'; roundRect(c, x + 4, y + 16, W - 8, H - 20, 3); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x + 5, y + 20, W - 10, 2);
  },
  plot(c, x, y, W, H, b, t) {
    c.fillStyle = '#3b2d22'; roundRect(c, x + 1, y + 1, W - 2, H - 2, 4); c.fill();
    c.strokeStyle = '#8a6a43'; c.lineWidth = 2; roundRect(c, x + 2, y + 2, W - 4, H - 4, 4); c.stroke();
    const n = 6, g = b.built ? b.growth : 0.1;
    for (let k = 0; k < n; k++) {
      const bx = x + 8 + (k % 3) * 16, by = y + 12 + Math.floor(k / 3) * 22;
      const len = 4 + g * 14, sway = Math.sin(t * 0.05 + k) * 2.5;
      c.strokeStyle = g >= 1 ? '#a6f06a' : '#4fb35f'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(bx, by + 6); c.quadraticCurveTo(bx + sway, by, bx + sway * 1.5, by + 6 - len); c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#2f8a46';
      c.beginPath(); c.moveTo(bx + 3, by + 6); c.quadraticCurveTo(bx + 3 - sway, by + 1, bx + 4 - sway, by + 6 - len * 0.7); c.stroke();
      if (g >= 1) { c.fillStyle = '#e8ff9a'; c.beginPath(); c.arc(bx + sway * 1.5, by + 6 - len, 2, 0, 6.3); c.fill(); }
    }
    c.lineCap = 'butt';
  },
  galley(c, x, y, W, H, b, t) {
    plate(c, x + 2, y + 2, W - 4, H - 4, '#5d6b70');
    c.fillStyle = '#2a2f33'; roundRect(c, x + 6, y + 6, W - 12, H - 12, 4); c.fill();
    const busy = t - (b.workT ?? -999) < 20;
    for (const [ox, oy] of [[14, 14], [32, 14], [14, 32], [32, 32]]) {
      c.fillStyle = busy && ox === 14 && oy === 14 ? '#ff8a3a' : '#43494d'; c.beginPath(); c.arc(x + ox, y + oy, 6, 0, 6.3); c.fill();
    }
    c.fillStyle = '#c7ccd0'; c.beginPath(); c.arc(x + 14, y + 14, 4.5, 0, 6.3); c.fill();
    c.fillStyle = '#e0ac52'; c.beginPath(); c.arc(x + 32, y + 32, 4, 0, 6.3); c.fill();
    if (busy) for (let k = 0; k < 3; k++) { c.fillStyle = `rgba(255,255,255,${0.5 - k * 0.15})`; c.beginPath(); c.arc(x + 14 + Math.sin(t * 0.1 + k) * 3, y + 10 - k * 5 - (t % 10) * 0.3, 2.5 + k, 0, 6.3); c.fill(); }
  },
  kiln(c, x, y, W, H, b, t) {
    plate(c, x + 2, y + 2, W - 4, H - 4, '#7a4434', '#3b2015');
    c.fillStyle = '#a65a3e'; c.beginPath(); c.arc(x + W / 2, y + H / 2, 16, 0, 6.3); c.fill();
    c.strokeStyle = '#5a2c1e'; c.lineWidth = 1;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + W / 2, y + H / 2, 6 + k * 3.5, 0, 6.3); c.stroke(); }
    const busy = t - (b.workT ?? -999) < 20;
    const g = c.createRadialGradient(x + W / 2, y + H / 2, 1, x + W / 2, y + H / 2, 9);
    g.addColorStop(0, busy ? '#fff2b0' : '#ffb15a'); g.addColorStop(1, busy ? '#ff6a1a' : '#7a3015');
    c.fillStyle = g; c.beginPath(); c.arc(x + W / 2, y + H / 2, 8 + (busy ? Math.sin(t * 0.3) : 0), 0, 6.3); c.fill();
  },
  scrubber(c, x, y, W, H, b, t) {
    c.fillStyle = '#e6eef0'; c.beginPath(); c.arc(x + 12, y + 12, 10, 0, 6.3); c.fill();
    c.strokeStyle = '#7fa7b3'; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(x + 12, y + 12); c.rotate(t * 0.15);
    c.fillStyle = '#5d8794'; for (let k = 0; k < 3; k++) { c.rotate(2.09); c.fillRect(-1.5, 0, 3, 7); }
    c.restore();
  },
  crate(c, x, y) {
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 4, y + 5, 18, 18);
    c.fillStyle = '#a7743e'; c.fillRect(x + 3, y + 3, 18, 18);
    c.strokeStyle = '#5e3c1a'; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, 16, 16);
    c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + 20, y + 20); c.stroke();
    c.fillStyle = '#e0ac52'; c.fillRect(x + 10, y + 3, 4, 3);
  },
  lamp(c, x, y) {
    c.fillStyle = '#3a4c55'; c.beginPath(); c.arc(x + 12, y + 12, 6, 0, 6.3); c.fill();
    const g = c.createRadialGradient(x + 12, y + 12, 1, x + 12, y + 12, 6);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(1, '#ffc34a'); c.fillStyle = g;
    c.beginPath(); c.arc(x + 12, y + 12, 4.5, 0, 6.3); c.fill();
  },
  nursery(c, x, y, W, H, b) {
    // a stone tray of coral cuttings on wire racks; the branches grow with the polyps
    plate(c, x + 2, y + 2, W - 4, H - 4, '#28465a', '#8fb1b8');
    c.strokeStyle = '#6d8f9c'; c.lineWidth = 1;
    for (let k = 1; k < 3; k++) { c.beginPath(); c.moveTo(x + 4, y + (H * k) / 3); c.lineTo(x + W - 4, y + (H * k) / 3); c.stroke(); }
    const g = 0.25 + (b.growth ?? 0) * 0.75;
    for (const [ox, oy, hue] of [[11, 30, '#ef8a8a'], [24, 34, '#f4a3c0'], [37, 30, '#ef8a8a'], [17, 18, '#f7b58a'], [31, 18, '#f4a3c0']]) {
      c.strokeStyle = hue; c.lineWidth = 2.4; c.lineCap = 'round';
      const h = 11 * g;
      c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox, y + oy - h);
      c.moveTo(x + ox, y + oy - h * 0.5); c.lineTo(x + ox - 4 * g, y + oy - h * 0.9);
      c.moveTo(x + ox, y + oy - h * 0.65); c.lineTo(x + ox + 4 * g, y + oy - h * 1.05); c.stroke();
      c.lineCap = 'butt';
    }
  },
  drier(c, x, y, W, H) {
    // drying racks hung with kelp
    plate(c, x + 1, y + 3, W - 2, H - 6, '#4a3a28', '#c9965a');
    for (let k = 0; k < 6; k++) { c.strokeStyle = k % 2 ? '#5aa05f' : '#7cc27a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 6 + k * 7, y + 6); c.lineTo(x + 7 + k * 7, y + H - 6); c.stroke(); }
    c.strokeStyle = '#e0ac52'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 3, y + 6); c.lineTo(x + W - 3, y + 6); c.stroke();
  },
  bellows(c, x, y, W, H, b, t) {
    // a brass pump with a turning fan
    plate(c, x + 2, y + 2, W - 4, H - 4, '#2d4b57');
    c.save(); c.translate(x + W / 2, y + H / 2); c.rotate(b.built ? t * 0.15 : 0);
    c.fillStyle = '#e0ac52'; for (let k = 0; k < 3; k++) { c.rotate(2.09); c.beginPath(); c.ellipse(0, -5, 2.5, 5, 0, 0, 6.3); c.fill(); }
    c.restore(); c.fillStyle = '#cfefff'; c.beginPath(); c.arc(x + W / 2, y + H / 2, 2, 0, 6.3); c.fill();
  },
  pearlbed(c, x, y, W, H, b) {
    // a sand tray of open oysters; pearls show as they ripen
    plate(c, x + 2, y + 2, W - 4, H - 4, '#3d4f5e', '#8fb1b8');
    const g = b.growth ?? 0;
    for (const [ox, oy] of [[13, 14], [33, 14], [13, 33], [33, 33]]) {
      c.fillStyle = '#6b7f8a'; c.beginPath(); c.ellipse(x + ox, y + oy, 8, 5.5, 0, 0, 6.3); c.fill();
      c.fillStyle = '#c7b8a6'; c.beginPath(); c.ellipse(x + ox, y + oy - 1, 6, 3.5, 0, 0, 6.3); c.fill();
      c.fillStyle = `rgba(250,246,235,${0.3 + g * 0.7})`; c.beginPath(); c.arc(x + ox, y + oy - 1, 1.5 + g * 2, 0, 6.3); c.fill();
    }
  },
  medbay(c, x, y, W, H) {
    // a cot under a lamp with a red cross
    plate(c, x + 2, y + 2, W - 4, H - 4, '#e6eef0', '#c8322b');
    c.fillStyle = '#9fb7c0'; roundRect(c, x + 8, y + 16, 22, 26, 4); c.fill();
    c.fillStyle = '#ffffff'; roundRect(c, x + 10, y + 18, 18, 8, 3); c.fill();
    c.fillStyle = '#c8322b'; c.fillRect(x + 35, y + 9, 4, 12); c.fillRect(x + 31, y + 13, 12, 4);
  },
  trap(c, x, y, W, H, b, t) {
    // a wicker cage of coral cane; fish gather inside as it fills
    c.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(c, x + 3, y + 5, W - 4, H - 5, 4); c.fill();
    c.fillStyle = '#5a3d2a'; roundRect(c, x + 2, y + 3, W - 4, H - 5, 4); c.fill();
    c.strokeStyle = '#c9965a'; c.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x + 5 + k * 5, y + 4); c.lineTo(x + 5 + k * 5, y + H - 3); c.stroke(); }
    c.beginPath(); c.moveTo(x + 2, y + H / 2); c.lineTo(x + W - 2, y + H / 2); c.stroke();
    const n = Math.floor((b.growth ?? 0) * 3.99);
    for (let k = 0; k < n; k++) {
      const fx = x + 7 + ((k * 7 + t * 0.2) % 11), fy = y + 7 + k * 4;
      c.fillStyle = '#8fd3e8'; c.beginPath(); c.ellipse(fx, fy, 3.5, 2, 0, 0, 6.3); c.fill();
    }
    if (n >= 3) { c.fillStyle = '#ffffff'; c.font = 'bold 9px sans-serif'; c.fillText('!', x + W - 7, y + 9); }
  },
  beacon(c, x, y, W, H, b, t) {
    plate(c, x + 2, y + 2, W - 4, H - 4, '#2f3e5c');
    c.fillStyle = '#e0ac52'; c.beginPath(); c.arc(x + W / 2, y + H / 2, 13, 0, 6.3); c.fill();
    c.fillStyle = '#1b2438'; c.beginPath(); c.arc(x + W / 2, y + H / 2, 9, 0, 6.3); c.fill();
    if (b.built) {
      c.save(); c.translate(x + W / 2, y + H / 2); c.rotate(t * 0.04);
      const g = c.createLinearGradient(0, 0, 120, 0); g.addColorStop(0, 'rgba(255,245,190,0.75)'); g.addColorStop(1, 'rgba(255,245,190,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(120, -18); c.lineTo(120, 18); c.fill(); c.restore();
      c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(x + W / 2, y + H / 2, 6, 0, 6.3); c.fill();
    }
  },
};
export const BUILDING_ART = DRAW;

// ---- divers ----
export function drawDiver(c, d, px, py, t) {
  if (!d.alive) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(px, py + 4, 9, 4, 0, 0, 6.3); c.fill();
    c.fillStyle = '#6a7378'; roundRect(c, px - 8, py - 3, 16, 8, 3); c.fill();
    c.fillStyle = '#8b7a55'; c.beginPath(); c.arc(px - 8, py + 1, 4.5, 0, 6.3); c.fill();
    return;
  }
  const lying = d.state === 'sleep' || d.state === 'collapsed';
  const moving = d.state === 'walk' || d.state === 'flee' || d.state === 'tobed' || (d.path && d.path.length);
  const bob = moving ? Math.sin(t * 0.5 + d.bob) * 1.5 : 0;
  const suit = `hsl(${d.hue}, 55%, 48%)`;
  c.save();
  c.translate(px, py + bob);
  c.scale(1.75, 1.75);
  if (lying) c.rotate(Math.PI / 2);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 7 - bob, 7, 3, 0, 0, 6.3); c.fill();
  // tank on the back
  c.fillStyle = '#c9cfd2'; roundRect(c, -4 - d.face * 3, -2, 5, 9, 2); c.fill();
  // body
  c.fillStyle = suit; roundRect(c, -5, -2, 10, 10, 3); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-5, 5, 10, 2);
  // arms: a tool swings while working
  if (d.state === 'work') {
    const sw = Math.sin(t * 0.6 + d.bob) * 0.9;
    c.save(); c.translate(d.face * 4, 1); c.rotate(sw * d.face);
    c.fillStyle = suit; c.fillRect(-1.5, -1, 3, 7);
    c.fillStyle = '#e0ac52'; c.fillRect(-1, 5, 2, 5); c.fillStyle = '#d6dde0'; c.fillRect(-3, 9, 6, 2);
    c.restore();
  }
  // brass helmet with a round glass port facing the walking direction
  const hg = c.createRadialGradient(-2, -9, 1, 0, -7, 7);
  hg.addColorStop(0, '#ffe2a0'); hg.addColorStop(0.6, '#d89a3a'); hg.addColorStop(1, '#8a5a1e');
  c.fillStyle = hg; c.beginPath(); c.arc(0, -7, 6.2, 0, 6.3); c.fill();
  c.fillStyle = '#163947'; c.beginPath(); c.arc(d.face * 2.2, -7, 3.2, 0, 6.3); c.fill();
  c.fillStyle = 'rgba(190,240,255,0.8)'; c.beginPath(); c.arc(d.face * 2.2 - 1, -8, 1.2, 0, 6.3); c.fill();
  c.restore();
  if (d.carry) {
    const col = d.carry.pearls ? '#f4eedd' : d.carry.glass ? '#9fe6ff' : d.carry.kelp ? '#6fcf7a' : d.carry.fish ? '#8fd3e8' : '#ef8a8a';
    c.fillStyle = '#5e3c1a'; c.fillRect(px - 5, py - 20, 10, 7);
    c.fillStyle = col; c.fillRect(px - 4, py - 21, 8, 4);
  }
  if (d.state === 'sleep') { c.fillStyle = '#d8f2ff'; c.font = 'bold 10px sans-serif'; c.fillText('z', px + 8, py - 8 - (t % 30) / 6); }
  // air bubbles rise from the helmet; gasping divers show red ones
  if (Math.floor(t / 4 + d.bob * 10) % 9 === 0 || d.breath < 50) {
    const k = (t + d.bob * 20) % 24;
    c.fillStyle = d.breath < 50 ? 'rgba(255,120,110,0.9)' : 'rgba(210,245,255,0.7)';
    c.beginPath(); c.arc(px + 3, py - 12 - k * 0.6, 1.6, 0, 6.3); c.fill();
  }
}

// ---- small icons for the HUD ----
export function drawIcon(c, id, size) {
  const s = size / 24;
  c.save(); c.scale(s, s);
  switch (id) {
    case 'kelp': c.strokeStyle = '#6fcf7a'; c.lineWidth = 3; c.lineCap = 'round';
      for (const [x, h] of [[7, 16], [12, 20], [17, 14]]) { c.beginPath(); c.moveTo(x, 22); c.quadraticCurveTo(x + 4, 22 - h / 2, x, 22 - h); c.stroke(); } break;
    case 'rations': c.fillStyle = '#f2b25c'; roundRect(c, 4, 7, 16, 12, 3); c.fill(); c.fillStyle = '#7a4a1a'; c.fillRect(4, 11, 16, 2); break;
    case 'coral': c.fillStyle = '#ef8a8a'; for (const [x, y, r] of [[8, 14, 5], [15, 11, 6], [13, 18, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); } break;
    case 'glass': c.fillStyle = 'rgba(159,230,255,0.85)'; c.beginPath(); c.moveTo(12, 3); c.lineTo(20, 12); c.lineTo(12, 21); c.lineTo(4, 12); c.fill(); c.strokeStyle = '#fff'; c.stroke(); break;
    case 'almanac': c.fillStyle = '#e0ac52'; roundRect(c, 4, 4, 16, 17, 2); c.fill(); c.fillStyle = '#f4eedd'; c.fillRect(7, 6, 11, 13); c.strokeStyle = '#7a5a2a'; c.lineWidth = 1; for (const y of [9, 12, 15]) { c.beginPath(); c.moveTo(9, y); c.lineTo(16, y); c.stroke(); } break;
    case 'fish': c.fillStyle = '#8fd3e8'; c.beginPath(); c.ellipse(11, 12, 7, 4.5, 0, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(17, 12); c.lineTo(22, 7); c.lineTo(22, 17); c.fill(); c.fillStyle = '#163947'; c.beginPath(); c.arc(8, 11, 1.4, 0, 6.3); c.fill(); break;
    case 'pearls': for (const [x, y] of [[8, 13], [16, 13], [12, 7]]) { c.fillStyle = '#f4eedd'; c.beginPath(); c.arc(x, y, 4, 0, 6.3); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 1, y - 1, 1.3, 0, 6.3); c.fill(); } break;
    case 'air': c.strokeStyle = '#9fe6ff'; c.lineWidth = 2; for (const [x, y, r] of [[9, 15, 5], [16, 8, 4], [17, 17, 3]]) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.stroke(); } break;
    case 'pop': c.fillStyle = '#d89a3a'; c.beginPath(); c.arc(12, 9, 6, 0, 6.3); c.fill(); c.fillStyle = '#163947'; c.beginPath(); c.arc(13, 9, 3, 0, 6.3); c.fill(); c.fillStyle = '#4a8fb0'; roundRect(c, 6, 14, 12, 8, 3); c.fill(); break;
    case 'dig': c.strokeStyle = '#e0ac52'; c.lineWidth = 3; c.beginPath(); c.moveTo(6, 20); c.lineTo(17, 7); c.stroke(); c.strokeStyle = '#d6dde0'; c.beginPath(); c.arc(17, 7, 7, 3.6, 5.8); c.stroke(); break;
    case 'build': c.fillStyle = '#e0ac52'; c.fillRect(4, 14, 16, 6); c.fillStyle = '#9fe6ff'; c.fillRect(7, 6, 10, 8); c.strokeStyle = '#fff'; c.strokeRect(7, 6, 10, 8); break;
    case 'cancel': c.strokeStyle = '#ff6b5e'; c.lineWidth = 3; c.beginPath(); c.moveTo(6, 6); c.lineTo(18, 18); c.moveTo(18, 6); c.lineTo(6, 18); c.stroke(); break;
    case 'overlay': { const g = c.createLinearGradient(3, 0, 21, 0); g.addColorStop(0, '#ff6b5e'); g.addColorStop(0.5, '#ffd36a'); g.addColorStop(1, '#5fe0ff'); c.fillStyle = g; roundRect(c, 3, 6, 18, 12, 3); c.fill(); break; }
    case 'select': c.fillStyle = '#e9f3f2'; c.beginPath(); c.moveTo(6, 3); c.lineTo(18, 14); c.lineTo(12, 14); c.lineTo(15, 21); c.lineTo(12, 22); c.lineTo(9, 15); c.lineTo(6, 18); c.fill(); break;
  }
  c.restore();
}

/** A building drawn small, for its build-menu card. */
export function drawBuildingIcon(c, kind, size, def) {
  const [bw, bh] = def.size;
  const span = Math.max(bw, bh) * S;
  c.save();
  c.scale(size / span, size / span);
  const b = { kind, w: bw, h: bh, built: true, progress: 1, fuel: 3, burn: 1, growth: 0.9, workT: 0 };
  if (kind === 'wall') drawWall(c, (span - S) / 2, (span - S) / 2, {});
  else if (kind === 'door') drawDoor(c, (span - S) / 2, (span - S) / 2, false, false);
  else DRAW[kind](c, (span - bw * S) / 2, (span - bh * S) / 2, bw * S, bh * S, b, 0);
  c.restore();
}
