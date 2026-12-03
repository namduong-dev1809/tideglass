// Runs a screenshot scene headless and prints what the colony looks like at the end.
import { newGame, day, hourText } from '../game/src/sim.js';
import { setupShot } from '../game/src/shots.js';
import { breathability } from '../game/src/air.js';
const g = newGame(Number(process.argv[3] ?? 7)); const ui = {};
const origLog = g.log; g.log = (t, l) => { origLog(t, l); if (l !== 'info' || /finished|patched/.test(t)) console.log(`D${day(g)} ${hourText(g)} ${t}`); };
setupShot(process.argv[2] ?? 'build', g, ui);
console.log('stock', JSON.stringify(g.stock), 'digs', g.world.digOrders.size, 'jobs', g.jobs.size);
for (const d of g.divers) console.log(d.name, d.alive ? `${d.task} b${d.breath|0} h${d.hunger|0} e${d.energy|0} m${d.mood|0}` : d.cause);
for (const r of g.world.rooms) if (r.cells.length > 3) { let a = 0; for (const c of r.cells) a += breathability(g.world.air, c); console.log(r.name, r.cells.length, (a / r.cells.length).toFixed(2)); }
console.log('over', JSON.stringify(g.over));
