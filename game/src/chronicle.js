// The end screen: the dome's chronicle. A graph of air, kelp, rations and divers over the whole
// run with its cracks, arrivals and deaths marked, the moments that nearly broke the colony,
// the score by source, a grade and the medals earned.
import { DAY_TICKS, SEASONS } from './config.js';
import { liveBuildings } from './world.js';

const SEASON_COL = ['rgba(111,207,122,0.10)', 'rgba(150,120,70,0.14)', 'rgba(220,80,80,0.12)'];
const dayHour = (t) => `Day ${Math.floor(t / DAY_TICKS) + 1}, ${String(Math.floor(((t % DAY_TICKS) / DAY_TICKS) * 24)).padStart(2, '0')}:00`;

/** Everything the chronicle says, worked out from the run. Pure, so tools can test it. */
export function summarize(game) {
  const o = game.over, c = game.chron;
  const low = c.reduce((m, s) => (s.air < m.air ? s : m), c[0] ?? { air: 1, t: 0 });
  const lowKelp = c.reduce((m, s) => (s.kelp + s.rations < m.kelp + m.rations ? s : m), c[0] ?? { kelp: 0, rations: 0, t: 0 });
  const cracksByDay = {};
  for (const e of game.events) if (e.kind === 'crack') { const d = Math.floor(e.t / DAY_TICKS) + 1; cracksByDay[d] = (cracksByDay[d] ?? 0) + 1; }
  const worst = Object.entries(cracksByDay).sort((a, b) => b[1] - a[1])[0];
  const moments = [];
  if (low) moments.push(`${dayHour(low.t)}: dome air fell to ${Math.round(low.air * 100)}%.`);
  if (worst) moments.push(`Day ${worst[0]}: ${worst[1]} hull crack${worst[1] > 1 ? 's' : ''} in one day.`);
  if (lowKelp) moments.push(`${dayHour(lowKelp.t)}: food store down to ${lowKelp.kelp} kelp and ${lowKelp.rations} rations.`);
  for (const e of game.events) if (e.kind === 'death') moments.push(`${dayHour(e.t)}: ${e.text}.`);

  const has = (k) => liveBuildings(game.world).some((b) => b.kind === k && b.built);
  const sources = [
    ['Divers saved', o.alive * 100],
    ['Pearls kept', game.stock.pearls * 20],
    ['Beacon lit, sub guided down', o.won ? 500 : 0],
  ];
  const score = sources.reduce((s, [, v]) => s + v, 0);
  const best = o.total * 100 + game.stock.pearls * 20 + 500;
  const r = score / best;
  const grade = !o.won ? (r > 0.3 ? 'C' : 'D') : r >= 0.97 ? 'S' : r >= 0.85 ? 'A' : r >= 0.7 ? 'B' : 'C';
  const medals = [
    ['No diver lost', o.alive === o.total],
    ['Air never under 35%', c.every((s) => s.air >= 0.35)],
    ['Fed by the sea (fish trap)', has('trap')],
    ['Grew new coral (nursery)', has('nursery')],
    ['Rode out 10+ cracks', game.cracks >= 10],
    ['Pearl hoard (5+ spare)', game.stock.pearls >= 5],
  ];
  return { moments: moments.slice(0, 5), sources, score, grade, medals };
}

/** Fill the end card with the chronicle. */
export function showChronicle(el, game) {
  const o = game.over, s = summarize(game);
  el.className = 'chronicle';
  el.innerHTML = `
    <div class="head"><div><h2>${o.won ? 'The Dome Held' : 'The Dome Fell'}</h2><p>${o.text}</p></div>
      <div class="grade g${s.grade}">${s.grade}<small>${s.score}</small></div></div>
    <div class="body">
      <div class="graphbox"><h4>Twelve days under the glass</h4><canvas width="560" height="250"></canvas>
        <div class="legend"><i style="background:#5fe0ff"></i>Dome air % <i style="background:#6fcf7a"></i>Kelp <i style="background:#f2b25c"></i>Rations <i style="background:#ffffff"></i>Divers
          <span><b style="color:#ff6b5e">▼</b> crack <b style="color:#ffd27a">◆</b> choice <b style="color:#ff9ad5">✝</b> lost</span></div>
        <h4>What nearly broke it</h4><ul>${s.moments.map((m) => `<li>${m}</li>`).join('')}</ul></div>
      <div class="statbox">
        <h4>Score by source</h4>${s.sources.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('')}
        <div class="row total"><span>Total</span><b>${s.score}</b></div>
        <h4>Run</h4>
        <div class="row"><span>Days survived</span><b>${o.day}</b></div><div class="row"><span>Divers alive</span><b>${o.alive} of ${o.total}</b></div>
        <div class="row"><span>Hull cracks</span><b>${game.cracks}</b></div><div class="row"><span>Kelp policy at the end</span><b>${{ air: 'Air first', even: 'Even', food: 'Food first' }[game.policy]}</b></div>
        <h4>Medals ${s.medals.filter((m) => m[1]).length} of ${s.medals.length}</h4>
        <div class="medals">${s.medals.map(([k, got]) => `<span class="${got ? 'got' : ''}">${got ? '★' : '☆'} ${k}</span>`).join('')}</div>
      </div>
    </div>
    <p class="keys">Press R to dive again with a new seabed · H opens the Almanac</p>`;
  drawGraph(el.querySelector('canvas'), game);
}

function drawGraph(cv, game) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, L = 30, B = 22, T = 8;
  const end = Math.max(game.t, 12 * DAY_TICKS);
  const X = (t) => L + (t / end) * (W - L - 8);
  // season bands and day ticks
  for (let d = 0; d < 12; d++) {
    c.fillStyle = SEASON_COL[Math.floor(d / 4) % 3];
    c.fillRect(X(d * DAY_TICKS), T, X((d + 1) * DAY_TICKS) - X(d * DAY_TICKS), H - T - B);
    c.fillStyle = '#8fb1b8'; c.font = '10px sans-serif'; c.textAlign = 'center';
    c.fillText(`D${d + 1}`, X((d + 0.5) * DAY_TICKS), H - 7);
  }
  for (let k = 0; k < 3; k++) { c.fillStyle = '#c9dde0'; c.font = 'bold 10px sans-serif'; c.fillText(SEASONS[k].name, X((k * 4 + 2) * DAY_TICKS), T + 12); }
  c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1;
  for (const f of [0.25, 0.5, 0.75]) { const y = T + (H - T - B) * (1 - f); c.beginPath(); c.moveTo(L, y); c.lineTo(W - 8, y); c.stroke(); c.fillStyle = '#8fb1b8'; c.textAlign = 'right'; c.fillText(`${f * 100}%`, L - 3, y + 3); }
  const ch = game.chron;
  const maxStore = Math.max(20, ...ch.map((s) => Math.max(s.kelp, s.rations)));
  const maxPop = Math.max(...ch.map((s) => s.alive), 1);
  const line = (val, col, w) => {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    ch.forEach((s, k) => { const x = X(s.t), y = T + (H - T - B) * (1 - Math.min(1, val(s))); k ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
  };
  line((s) => s.kelp / maxStore, '#6fcf7a', 1.6);
  line((s) => s.rations / maxStore, '#f2b25c', 1.6);
  line((s) => s.alive / (maxPop + 2), '#ffffff', 2);
  line((s) => s.air, '#5fe0ff', 3);
  // turning points along the top
  c.textAlign = 'center'; c.font = 'bold 11px sans-serif';
  for (const e of game.events) {
    const x = X(e.t);
    if (e.kind === 'crack') { c.fillStyle = '#ff6b5e'; c.fillText('▼', x, T + 26); }
    else if (e.kind === 'card') { c.fillStyle = '#ffd27a'; c.fillText('◆', x, T + 38); }
    else if (e.kind === 'death') { c.fillStyle = '#ff9ad5'; c.fillText('✝', x, T + 50); }
  }
  c.textAlign = 'left';
}
