// Headless balance check: runs the colony with no player input (or a simple plan) and prints a daily report.
import { newGame, step, day, aliveDivers, orderBuild, orderDig } from '../game/src/sim.js';
import { DAY_TICKS } from '../game/src/config.js';
import { breathability } from '../game/src/air.js';
const seed = Number(process.argv[2] ?? 1), plan = process.argv[3] === 'plan';
const g = newGame(seed);
if (process.argv[4]) g.policy = process.argv[4];
if (plan) {
  // A simple player: a kiln, a second vat, scrubber, plots and digging toward the beacon.
  for (const [k, x, y] of [['kiln', 25, 11], ['plot', 22, 17], ['plot', 13, 17], ['bunk', 20, 13], ['bunk', 21, 13], ['plot', 10, 12], ['plot', 27, 17], ['scrubber', 20, 14]]) console.log(k, orderBuild(g, k, x, y));
  for (let i = 0; i < g.world.tiles.length; i++) if (g.world.tiles[i] === 3 || g.world.tiles[i] === 7) orderDig(g, i % g.world.w, (i / g.world.w) | 0);
}
let last = 0;
while (!g.over && g.t < DAY_TICKS * 13) {
  step(g);
  if (plan && g.t % 600 === 0) {
    if (g.stock.glass >= 2 && g.stock.coral >= 4 && g.world.buildings.filter(b=>b.kind==='vat'&&!b.dead).length < 2) console.log('vat', orderBuild(g, 'vat', 25, 14));
    if (!g.world.buildings.some(b=>b.kind==='beacon') && g.stock.glass>=10 && g.stock.coral>=16 && g.stock.pearls>=6) console.log('beacon', orderBuild(g,'beacon',18,5));
  }
  if (day(g) !== last) {
    last = day(g);
    let air = 0, n = 0; for (let i = 0; i < g.world.tiles.length; i++) if (g.world.tiles[i] === 2) { air += breathability(g.world.air, i); n++; }
    const ds = aliveDivers(g).map(d => `${d.name}:${d.breath|0}/${d.hunger|0}/${d.energy|0}/${d.mood|0}`).join(' ');
    console.log(`D${last} air=${(air/n).toFixed(2)} stock=${JSON.stringify(g.stock)} jobs=${g.jobs.size} cracks=${g.cracks}\n   ${ds}`);
  }
}
console.log('OVER', g.over, g.logLines.slice(0, 8).map(l => l.text));
// Per-room air at the end, to see where it failed.
for (const r of g.world.rooms) if (r.cells.length > 3) { let f=0,s=0; for (const c of r.cells){f+=g.world.air.fresh[c];s+=g.world.air.stale[c];} console.log(r.name, r.cells.length, 'fresh', (f/r.cells.length).toFixed(2), 'stale', (s/r.cells.length).toFixed(2)); }
