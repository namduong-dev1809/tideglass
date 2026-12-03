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
    want.push(job(`dig:${i}`, ore ? 'mine' : 'dig', tileRect(i, W), ore ? 70 : 45, { tile: i }));
  }
  for (let i = 0; i < world.tiles.length; i++) {
    if (world.tiles[i] === T.CRACK && stock.glass > 0) want.push(job(`repair:${i}`, 'repair', tileRect(i, W), 40, { tile: i }));
  }
  const pop = game.divers.filter((d) => d.alive).length;
  for (const b of liveBuildings(world)) {
    if (!b.built) { want.push(job(`build:${b.id}`, 'build', bRect(b), BUILDINGS[b.kind].work, { b })); continue; }
    if (b.kind === 'plot' && b.growth >= 1) want.push(job(`harvest:${b.id}`, 'harvest', bRect(b), 25, { b }));
    else if (b.kind === 'plot' && b.growth < 0.8 && (b.tendedUntil ?? 0) < game.t) want.push(job(`tend:${b.id}`, 'tend', bRect(b), 60, { b }));
    if (b.kind === 'vat' && b.fuel <= 1 && stock.kelp >= 1) want.push(job(`fuel:${b.id}`, 'fuel', bRect(b), 15, { b }));
    if (b.kind === 'galley' && stock.kelp >= 2 && stock.rations < pop * 3 && kelpForCooking(game)) want.push(job(`cook:${b.id}`, 'cook', bRect(b), 50, { b }));
    if (b.kind === 'kiln' && stock.coral >= 4 && stock.glass < 10) want.push(job(`fire:${b.id}`, 'fire', bRect(b), 60, { b }));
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

/** The galley leaves kelp for the vats: it cooks only while the store holds more than one load per vat. */
function kelpForCooking(game) {
  const vats = liveBuildings(game.world).filter((b) => b.kind === 'vat' && b.built).length;
  return game.stock.kelp - 2 >= vats;
}

/** Apply a finished job's effect. Returns a short log line or null. */
export function completeJob(game, j, diver) {
  const { world, stock } = game;
  switch (j.type) {
    case 'dig':
    case 'mine': {
      const ore = world.tiles[j.tile] === T.ORE;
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
      game.roomsDirty = true;
      return `${diver.name} patched a hull crack.`;
    case 'harvest':
      diver.carry = { kelp: 2 };
      j.b.growth = 0;
      return null;
    case 'fuel': {
      const n = Math.min(stock.kelp, AIR.vatFuelMax - j.b.fuel);
      stock.kelp -= n;
      j.b.fuel += n;
      return null;
    }
    case 'tend':
      j.b.growth = Math.min(1, j.b.growth + 0.06);
      j.b.tendedUntil = game.t + 400;
      return null;
    case 'cook':
      if (stock.kelp < 2) return null;
      stock.kelp -= 2;
      stock.rations += 3;
      return null;
    case 'fire':
      if (stock.coral < 2) return null;
      stock.coral -= 2;
      diver.carry = { glass: 1 };
      return null;
  }
  return null;
}
