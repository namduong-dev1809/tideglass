// The job board: every tick it lists the work the dome needs (dig orders, blueprints, cracks,
// ripe kelp, hungry vats, the galley and the kiln), keeps claims on jobs that still make sense,
// and applies a job's effect when a diver finishes it.
import { BUILDINGS, JOB_PRIORITY, T, AIR } from './config.js';
import { finishBuilding, liveBuildings } from './world.js';

export function makeJobBoard() {
  return new Map();   // key -> job
}

function job(key, type, rect, work, extra = {}) {
  return { key, type, rect, work, done: 0, claimedBy: null, prio: JOB_PRIORITY[type], ...extra };
}
const tileRect = (i, w) => ({ x: i % w, y: (i / w) | 0, w: 1, h: 1 });
const bRect = (b) => ({ x: b.x, y: b.y, w: b.w, h: b.h });

/** Rebuild the list of wanted jobs, keeping progress and claims on the ones still wanted. */
export function refreshJobs(game) {
  const { world, stock, jobs } = game;
  const want = [];
  const W = world.w;
  for (const i of world.digOrders) {
    const ore = world.tiles[i] === T.ORE;
    want.push(job(`dig:${i}`, ore ? 'mine' : 'dig', tileRect(i, W), ore ? 70 : 45, { tile: i, ...(ore && game.edicts.has('pearlFever') ? { prio: 1 } : {}) }));
  }
  for (let i = 0; i < world.tiles.length; i++) {
    if (world.tiles[i] === T.CRACK && stock.glass > 0) want.push(job(`repair:${i}`, 'repair', tileRect(i, W), 40, { tile: i }));
  }
  const pop = game.divers.filter((d) => d.alive).length;
  for (const b of liveBuildings(world)) {
    if (!b.built) { want.push(job(`build:${b.id}`, 'build', bRect(b), BUILDINGS[b.kind].work, { b })); continue; }
    if (b.kind === 'plot' && b.growth >= 1) want.push(job(`harvest:${b.id}`, 'harvest', bRect(b), 25, { b }));
    else if (b.kind === 'plot' && b.growth < 0.8 && (b.tendedUntil ?? 0) < game.t) want.push(job(`tend:${b.id}`, 'tend', bRect(b), 60, { b }));
    if (b.kind === 'vat' && b.fuel <= VAT_REFILL[game.policy] && stock.kelp >= 1) want.push(job(`fuel:${b.id}`, 'fuel', bRect(b), 15, { b }));
    if ((b.kind === 'nursery' || b.kind === 'pearlbed') && b.growth >= 1) want.push(job(`reap:${b.id}`, 'reap', bRect(b), 30, { b }));
    if (b.kind === 'trap' && b.growth >= 1) want.push(job(`fish:${b.id}`, 'fish', bRect(b), 20, { b }));
    if (b.kind === 'galley' && stock.rations < pop * 3 && (stock.fish >= 2 || (stock.kelp >= 2 && kelpForCooking(game)))) want.push(job(`cook:${b.id}`, 'cook', bRect(b), 50, { b }));
    if (b.kind === 'kiln' && (game.edicts.has('kilnOvertime') ? stock.coral >= 4 && stock.glass < 16 : stock.coral >= 8 && stock.glass < 12)) want.push(job(`fire:${b.id}`, 'fire', bRect(b), 60, { b }));
  }
  const keep = new Set(want.map((j) => j.key));
  for (const [key, j] of jobs) {
    if (!keep.has(key)) {
      if (j.claimedBy) j.claimedBy.job = null;
      jobs.delete(key);
    }
  }
  for (const j of want) if (!jobs.has(j.key)) jobs.set(j.key, j);
}

// The kelp policy, the player's standing answer to "food or air?":
// air first tops the vats up early and the galley cooks only from a surplus; food first lets a
// vat run empty before it is fed one leaf at a time, and the galley cooks whenever it can.
const VAT_REFILL = { air: 2, even: 1, food: 0 };
const VAT_LOAD = { air: AIR.vatFuelMax, even: AIR.vatFuelMax, food: 1 };
const COOK_RESERVE = { air: 4, even: 1, food: 0 };

/** The galley leaves kelp for the vats, as much as the policy asks. */
function kelpForCooking(game) {
  const vats = liveBuildings(game.world).filter((b) => b.kind === 'vat' && b.built).length;
  return game.stock.kelp - 2 >= vats * COOK_RESERVE[game.policy];
}

/** Apply a finished job's effect. Returns a short log line or null. */
export function completeJob(game, j, diver) {
  const { world, stock } = game;
  switch (j.type) {
    case 'dig':
    case 'mine': {
      const ore = world.tiles[j.tile] === T.ORE;
      pop(game, j, ore ? '+1 pearl +1 coral' : '+2 coral', ore ? '#f4eedd' : '#ef8a8a');
      world.tiles[j.tile] = T.SAND;
      world.digOrders.delete(j.tile);
      game.roomsDirty = true;
      diver.carry = ore ? { pearls: 1, coral: 1 } : { coral: 2 };
      return ore ? `${diver.name} pried a pearl from the seam.` : null;
    }
    case 'build':
      finishBuilding(world, j.b);
      game.roomsDirty = true;
      return `${diver.name} finished a ${BUILDINGS[j.b.kind].name}.`;
    case 'repair':
      if (stock.glass < 1) return null;
      stock.glass -= 1;
      world.tiles[j.tile] = T.HULL;
      pop(game, j, 'Sealed · −1 glass', '#9fe6ff');
      game.roomsDirty = true;
      return `${diver.name} patched a hull crack.`;
    case 'harvest':
      diver.carry = { kelp: 3 };
      pop(game, j, '+3 kelp', '#6fcf7a');
      j.b.growth = 0;
      return null;
    case 'fuel': {
      const n = Math.min(stock.kelp, VAT_LOAD[game.policy] - j.b.fuel, AIR.vatFuelMax - j.b.fuel);
      if (n <= 0) return null;
      stock.kelp -= n;
      j.b.fuel += n;
      pop(game, j, `−${n} kelp → +${(n * AIR.vatBurnTicks * 24) / 2400}h air`, '#9fe6ff');
      return null;
    }
    case 'tend':
      j.b.growth = Math.min(1, j.b.growth + 0.06);
      j.b.tendedUntil = game.t + 400;
      return null;
    case 'cook': {
      // fish first: every fish cooked is a leaf of kelp left for the vats
      const what = stock.fish >= 2 ? 'fish' : stock.kelp >= 2 ? 'kelp' : null;
      if (!what) return null;
      const y = game.mod('cookYield', 3);
      stock[what] -= 2;
      stock.rations += y;
      pop(game, j, `−2 ${what} → +${y} rations`, '#f2b25c');
      return null;
    }
    case 'reap':
      diver.carry = j.b.kind === 'pearlbed' ? { pearls: 1 } : { coral: 3 };
      j.b.growth = 0;
      pop(game, j, j.b.kind === 'pearlbed' ? '+1 pearl' : '+3 coral', j.b.kind === 'pearlbed' ? '#f4eedd' : '#ef8a8a');
      return null;
    case 'fish':
      diver.carry = { fish: 3 };
      j.b.growth = 0;
      pop(game, j, '+3 fish', '#8fd3e8');
      return null;
    case 'fire':
      if (stock.coral < 2) return null;
      stock.coral -= 2;
      diver.carry = { glass: 1 };
      pop(game, j, '+1 glass', '#9fe6ff');
      return null;
  }
  return null;
}

const pop = (game, j, text, col) => game.pop(j.rect.x + j.rect.w / 2, j.rect.y, text, col);
