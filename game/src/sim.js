// The colony as a whole: starting layout, one simulation tick (air, buildings, divers, clock),
// the events that raise the pressure (hull cracks, quakes, new divers), and win or loss.
import { AIR, BUILDINGS, DAY_TICKS, NAMES, SEASONS, ARRIVAL_DAYS, WIN_DAY, T, TILE_INFO } from './config.js';
import { makeRng } from './rng.js';
import { makeWorld, placeBuilding, canPlace, liveBuildings, findRooms, isOpen, removeBuilding, tileAt } from './world.js';
import { spreadAir, emit, scrub, breathability } from './air.js';
import { makeJobBoard, refreshJobs } from './jobs.js';
import { makeDiver, stepDiver } from './divers.js';
import { offer, stepChoice, arrivalCard, murkCard, quakeCard, tradeCard, squidCard, feverCard, wreckCard, breachCard } from './choices.js';

export function newGame(seed = 1) {
  const rng = makeRng(seed);
  const world = makeWorld(rng);
  const game = {
    seed, rng, world, t: Math.floor(DAY_TICKS * 0.25) - 1, // the first step lands on 06:00 of day 1
    stock: { kelp: 10, rations: 9, fish: 0, coral: 24, glass: 4, pearls: 0 },
    divers: [], jobs: makeJobBoard(), logLines: [], alerts: [], grief: 0,
    over: null, roomsDirty: true, shake: 0, nameIndex: 0, cracks: 0, doorOpen: new Uint8Array(world.w * world.h),
    sfx: () => {},
    pops: [], hist: [], policy: 'even', choice: null, mods: {},
    chron: [], events: [], pending: [], rot: 0, edicts: new Set(),   // the whole run, an hour at a time, and its turning points: the end screen's chronicle
  };
  // floating "+3 kelp" numbers over the map where work pays off
  game.pop = (x, y, text, col) => game.pops.push({ x, y, text, col, t: game.t });
  // a choice card's effect while it lasts, else the default
  game.addDiver = (x, y) => { if (game.nameIndex < NAMES.length) { const d = makeDiver(NAMES[game.nameIndex++], x, y, rng); game.divers.push(d); game.pop(x, y, `+ ${d.name}`, '#ffffff'); } };
  game.mod = (k, def) => (game.mods[k] && game.t < game.mods[k].until ? game.mods[k].v : def);
  game.log = (text, level = 'info') => {
    game.logLines.unshift({ text, level, day: day(game), hour: hourText(game) });
    game.logLines.length = Math.min(game.logLines.length, 40);
    if (level !== 'info') game.alerts.unshift({ text, level, t: game.t });
  };
  game.hour = () => hourOf(game);
  game.lampNear = (x, y) => liveBuildings(world).some((b) => b.kind === 'lamp' && b.built && Math.abs(b.x - x) + Math.abs(b.y - y) <= 4);
  startingHall(game);
  for (let k = 0; k < 6; k++) game.divers.push(makeDiver(NAMES[game.nameIndex++], 17 + (k % 4), 12 + (k >> 2), rng));
  game.log('The dome is sealed. Six divers wake under the glass.');
  findRooms(world);
  return game;
}

/** The first hall: a walled room with the Bloom Vat and bunks, and a garden outside its hatch. */
function startingHall(game) {
  const { world } = game;
  const x0 = 14, y0 = 9, x1 = 23, y1 = 15;
  for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) placeBuilding(world, x === 18 && y === y1 ? 'door' : 'wall', x, y, true);
  for (let y = y0 + 1; y < y1; y++) for (const x of [x0, x1]) placeBuilding(world, y === 12 && x === x1 ? 'door' : 'wall', x, y, true);
  placeBuilding(world, 'vat', 15, 10, true).fuel = 3;
  placeBuilding(world, 'bunk', 21, 10, true);
  placeBuilding(world, 'bunk', 22, 10, true);
  placeBuilding(world, 'bunk', 20, 10, true);
  placeBuilding(world, 'galley', 15, 13, true);
  placeBuilding(world, 'lamp', 19, 11, true);
  placeBuilding(world, 'scrubber', 18, 13, true);
  placeBuilding(world, 'crate', 20, 13, true);
  placeBuilding(world, 'crate', 13, 17, true);
  placeBuilding(world, 'plot', 16, 17, true).growth = 0.6;
  placeBuilding(world, 'plot', 19, 17, true).growth = 0.3;
}

export const day = (g) => Math.floor(g.t / DAY_TICKS) + 1;
export const hourOf = (g) => ((g.t % DAY_TICKS) / DAY_TICKS) * 24;
export const hourText = (g) => { const h = hourOf(g); return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`; };
export const season = (g) => SEASONS[Math.floor((day(g) - 1) / 4) % SEASONS.length];
export const aliveDivers = (g) => g.divers.filter((d) => d.alive);

/** Player orders. Each returns a reason string when refused. */
export function orderBuild(game, kind, x, y) {
  if (game.over) return 'The game is over';
  const why = canPlace(game.world, kind, x, y);
  if (why) return why;
  const cost = BUILDINGS[kind].cost;
  for (const [r, n] of Object.entries(cost)) if ((game.stock[r] ?? 0) < n) return `Needs ${n} ${r}`;
  for (const [r, n] of Object.entries(cost)) game.stock[r] -= n;
  placeBuilding(game.world, kind, x, y);
  return null;
}
export function orderDig(game, x, y) {
  const t = tileAt(game.world, x, y);
  if (t !== T.ROCK && t !== T.ORE) return 'Only coral rock can be dug';
  game.world.digOrders.add(y * game.world.w + x);
  return null;
}
/** Cancel a blueprint (refunds its cost) or a dig order at (x, y). */
export function orderCancel(game, x, y) {
  const i = y * game.world.w + x;
  if (game.world.digOrders.delete(i)) return null;
  const b = game.world.bAt[i] >= 0 ? game.world.buildings[game.world.bAt[i]] : null;
  if (b && !b.built) {
    for (const [r, n] of Object.entries(BUILDINGS[b.kind].cost)) game.stock[r] += n;
    removeBuilding(game.world, b);
    return null;
  }
  return 'Nothing to cancel';
}

/** One simulation tick. */
export function step(game) {
  if (game.over) return;
  const { world } = game;
  game.t += 1;
  if (game.roomsDirty) { findRooms(world); game.roomsDirty = false; }

  // Hatches stand open while a diver is in or beside them.
  game.doorOpen.fill(0);
  for (const d of game.divers) if (d.alive) {
    const tx = Math.round(d.x), ty = Math.round(d.y);
    for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = tx + ox, y = ty + oy;
      if (tileAt(world, x, y) === T.DOOR) game.doorOpen[y * world.w + x] = 1;
    }
  }
  // A shut hatch still seeps a little air; an open one passes it freely.
  const open = (i) => (!isOpen(world, i) ? 0 : world.tiles[i] !== T.DOOR || game.doorOpen[i] === 1 ? 1 : game.edicts.has('tightHatches') ? 0.03 : 0.12);
  const leak = (i) => (world.tiles[i] === T.CRACK ? AIR.crackLeak : 0);
  spreadAir(world.air, open, leak);
  // A crack is a hole to the open sea: it sucks the air out of the tiles around it.
  for (let i = 0; i < world.tiles.length; i++) {
    if (world.tiles[i] !== T.CRACK) continue;
    const cx = i % world.w, cy = (i / world.w) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const d = Math.abs(dx) + Math.abs(dy), x = cx + dx, y = cy + dy;
      if (d === 0 || d > 2 || x < 0 || y < 0 || x >= world.w || y >= world.h) continue;
      const n = y * world.w + x, k = 1 - AIR.crackPull / d;
      world.air.fresh[n] *= k;
      world.air.stale[n] *= k;
    }
  }

  stepBuildings(game);
  if (game.t % 10 === 0) refreshJobs(game);
  for (const d of game.divers) stepDiver(game, d);
  stepEvents(game);
  stepChoice(game);
  // the store an hour at a time over the last day: the top bar's per-day rates
  if (game.t % 100 === 0) {
    game.hist.push({ t: game.t, ...game.stock });
    if (game.hist.length > 25) game.hist.shift();
    game.chron.push({ t: game.t, air: domeAir(game), kelp: game.stock.kelp, rations: game.stock.rations, alive: aliveDivers(game).length });
  }
  if (game.pops.length && game.t - game.pops[0].t > 160) game.pops.shift();
  game.grief = Math.max(0, game.grief - 0.002);
  game.shake = Math.max(0, game.shake - 1);
}

function stepBuildings(game) {
  const { world, stock } = game;
  const s = season(game);
  for (const b of liveBuildings(world)) {
    if (!b.built) continue;
    const tiles = [];
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) tiles.push(y * world.w + x);
    if (b.kind === 'vat') {
      // Like a real diffuser it idles when the air around it is already full, saving kelp.
      b.idle = tiles.reduce((s, i) => s + world.air.fresh[i], 0) / tiles.length > 1.1;
      if (b.burn <= 0 && b.fuel > 0 && !b.idle) { b.fuel -= 1; b.burn = AIR.vatBurnTicks; }
      if (b.burn > 0 && !b.idle) { b.burn -= 1; for (const i of tiles) emit(world.air, i, AIR.vatEmit / tiles.length); }
    } else if (b.kind === 'plot') {
      let stale = 0;
      for (const i of tiles) stale += scrub(world.air, i, AIR.plotScrub);
      b.growth = Math.min(1, b.growth + (s.kelpGrowth * game.mod('growMul', 1) * (1 + stale * 60)) / (DAY_TICKS * 0.6));
    } else if (b.kind === 'bellows') {
      // mix the air over a 5x5 square: each open tile moves a fifth of the way to the mean
      const near = [];
      for (let y = b.y - 2; y <= b.y + 2; y++) for (let x = b.x - 2; x <= b.x + 2; x++) { const i = y * world.w + x; if (x >= 0 && y >= 0 && x < world.w && y < world.h && isOpen(world, i)) near.push(i); }
      const mf = near.reduce((s, i) => s + world.air.fresh[i], 0) / near.length, ms = near.reduce((s, i) => s + world.air.stale[i], 0) / near.length;
      for (const i of near) { world.air.fresh[i] += (mf - world.air.fresh[i]) * 0.2; world.air.stale[i] += (ms - world.air.stale[i]) * 0.2; }
    } else if (b.kind === 'pearlbed') {
      let fresh = 0;
      for (const i of tiles) fresh += Math.min(1, world.air.fresh[i]);
      b.growth = Math.min(1, b.growth + (fresh / tiles.length) / (DAY_TICKS * 1.5));
    } else if (b.kind === 'nursery') {
      let fresh = 0;
      for (const i of tiles) fresh += Math.min(1, world.air.fresh[i]);
      b.growth = Math.min(1, b.growth + (fresh / tiles.length) / (DAY_TICKS * 0.8));
    } else if (b.kind === 'trap') {
      b.growth = Math.min(1, b.growth + 1 / (DAY_TICKS * 0.7));
    } else if (b.kind === 'scrubber' && stock.coral > 0) {
      for (const i of tiles) b.burn += scrub(world.air, i, AIR.scrubRate);
      if (b.burn > 25) { b.burn = 0; stock.coral -= 1; }
    }
  }
}

function stepEvents(game) {
  const { world } = game;
  const dd = day(game), h = hourOf(game), s = season(game);
  // Hull cracks: more often every day, most in Quake Season.
  // divers sounding the glass on their free time catch weak panes before they give
  const sounding = game.divers.filter((d) => d.alive && d.sounding).length;
  const perDay = (s.crackEvery === 0 ? 0.25 : (0.6 + dd * 0.12) / s.crackEvery) * game.mod('crackMul', 1) * Math.max(0.6, 1 - sounding * 0.08);
  if (dd > 1 && game.rng.chance(perDay / DAY_TICKS)) crackHull(game);
  // A new season announces itself at dawn of its first day.
  if (game.t % DAY_TICKS === Math.floor(DAY_TICKS * 0.25) && (dd - 1) % 4 === 0) {
    game.log(s.banner, 'season');
    game.alerts[0].life = 1300;
  }
  if (dd === 6 && game.t % DAY_TICKS === Math.floor(DAY_TICKS * 0.27)) offer(game, murkCard(game));
  if (dd === 8 && game.t % DAY_TICKS === Math.floor(DAY_TICKS * 0.5)) offer(game, quakeCard(game));
  const at = (d, h) => dd === d && game.t % DAY_TICKS === Math.floor(DAY_TICKS * (h / 24));
  if (at(4, 21)) offer(game, squidCard());
  if (at(7, 7)) offer(game, feverCard(game));
  if (at(10, 8)) offer(game, wreckCard(game));
  // the trade bell calls every other afternoon
  if (dd % 2 === 0 && dd < WIN_DAY && game.t % DAY_TICKS === Math.floor(DAY_TICKS * (15 / 24))) offer(game, tradeCard(game, dd / 2 - 1));
  // kelp in store rots: 20% a day of whatever is above 15
  const driers = liveBuildings(world).filter((b) => b.kind === 'drier' && b.built).length;
  game.rot += Math.max(0, game.stock.kelp - 15 - driers * 20) * 0.2 / DAY_TICKS;
  if (game.rot >= 1) { game.stock.kelp -= 1; game.rot -= 1; }
  // A new diver arrives by the bell.
  if (ARRIVAL_DAYS.includes(dd) && game.t % DAY_TICKS === Math.floor(DAY_TICKS * (10 / 24)) && game.nameIndex < NAMES.length) {
    offer(game, arrivalCard(game, NAMES[game.nameIndex++], 19, 21));
  }
  const alive = aliveDivers(game).length;
  if (alive === 0) return end(game, false, 'Every diver is lost. The dome falls silent.');
  if (dd >= WIN_DAY && h >= 6) {
    const beacon = liveBuildings(world).some((b) => b.kind === 'beacon' && b.built);
    if (beacon) end(game, true, `The relief sub follows your beacon down. ${alive} diver${alive > 1 ? 's' : ''} saved.`);
    else end(game, false, 'The relief sub passed overhead. No beacon was lit to guide it.');
  }
}

export function crackHull(game, at = null) {
  const { world } = game;
  const cands = [];
  for (let i = 0; i < world.tiles.length; i++) {
    if (world.tiles[i] !== T.HULL) continue;
    const x = i % world.w, y = (i / world.w) | 0;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => TILE_INFO[tileAt(world, x + dx, y + dy)].walk)) cands.push(i);
  }
  if (!cands.length) return;
  const i = at ?? cands[game.rng.int(cands.length)];
  world.tiles[i] = T.CRACK;
  game.cracks += 1;
  game.events.push({ t: game.t, kind: 'crack' });
  game.shake = 30;
  game.roomsDirty = true;
  // the first crack of a quake day asks whether to spend glass to seal it at once
  if (s9(game) && game.breachDay !== day(game)) { game.breachDay = day(game); offer(game, breachCard(game, i)); }
  game.log(`Hull crack! Air is bleeding out near ${roomNear(game, i)}.${game.stock.glass < 1 ? ' No glass to patch it!' : ''}`, 'bad');
  game.sfx('crack');
}

/** Mean breathability over the dome's open seabed, 0..1. */
const s9 = (game) => season(game).crackEvery > 0 && season(game).crackEvery < 1;

export function domeAir(game) {
  const { world } = game;
  let air = 0, n = 0;
  for (let i = 0; i < world.tiles.length; i++) if (world.tiles[i] === T.SAND) { air += breathability(world.air, i); n++; }
  return n ? air / n : 0;
}

function roomNear(game, i) {
  const { world } = game;
  for (const n of [i - 1, i + 1, i - world.w, i + world.w]) if (world.roomOf[n] >= 0) return `the ${world.rooms[world.roomOf[n]].name}`;
  return 'the rim';
}

function end(game, won, text) {
  const alive = aliveDivers(game).length;
  game.over = { won, text, day: day(game), alive, total: game.divers.length, score: alive * 100 + game.stock.pearls * 20 + (won ? 500 : 0) };
  game.log(text, won ? 'good' : 'bad');
  game.sfx(won ? 'win' : 'lose');
}
