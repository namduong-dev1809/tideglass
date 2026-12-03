// The divers: their needs (breath, hunger, rest, mood), what they choose to do each moment,
// walking their paths, and working jobs from the board until they finish them.
import { DAY_TICKS, JOB_VERB, AIR, BUILDINGS, T } from './config.js';
import { findPath } from './pathfind.js';
import { breathe, breathability } from './air.js';
import { completeJob } from './jobs.js';
import { liveBuildings } from './world.js';
import { edictMood } from './edicts.js';

const SPEED = 0.13;            // tiles per tick
const SKILLS = ['Hauler', 'Gardener', 'Glazier', 'Cook', 'Digger', 'Builder'];
const SKILL_JOB = { Gardener: ['harvest', 'fuel', 'tend'], Glazier: ['fire', 'repair'], Cook: ['cook'], Digger: ['dig', 'mine'], Builder: ['build'], Hauler: ['fuel', 'build'] };

// One trait each, with a real effect on the needs or the work.
export const TRAITS = [
  { name: 'Deep Lungs', note: 'loses breath 25% slower', breath: 0.75 },
  { name: 'Short of Breath', note: 'loses breath 30% faster', breath: 1.3 },
  { name: 'Big Eater', note: 'gets hungry 30% faster', hunger: 1.3 },
  { name: 'Sunny', note: 'mood +10', mood: 10 },
  { name: 'Night Owl', note: 'tires 20% slower', energy: 0.8 },
  { name: 'Steady Hands', note: 'works 20% faster', work: 1.2 },
];

export function makeDiver(name, x, y, rng) {
  return {
    name, x, y, path: null, job: null, alive: true, cause: '',
    breath: 100, hunger: 70 + rng.int(25), energy: 75 + rng.int(25), mood: 70,
    skill: SKILLS[rng.int(SKILLS.length)],
    state: 'idle', task: 'Looking for work', timer: 0, bed: null, face: 1, bob: rng.next() * 6,
    hue: rng.int(360),
    trait: TRAITS[rng.int(TRAITS.length)],
  };
}

/** Goal test: standing on or beside rectangle r (4-way). */
const goalRect = (r) => (x, y) => Math.abs(x - clamp(x, r.x, r.x + r.w - 1)) + Math.abs(y - clamp(y, r.y, r.y + r.h - 1)) <= 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** One tick of a diver's life. */
export function stepDiver(game, d) {
  if (!d.alive) return;
  const { world } = game;
  const tx = Math.round(d.x), ty = Math.round(d.y), i = ty * world.w + tx;

  // Needs.
  const got = breathe(world.air, i, AIR.breathe);
  const airOk = breathability(world.air, i);
  if (got < AIR.breathe * 0.5 || airOk < 0.22) d.breath = Math.max(0, d.breath - 0.2 * (d.trait.breath ?? 1) * (d.sick ?? 1));
  else d.breath = Math.min(100, d.breath + 0.6);
  d.hunger = Math.max(0, d.hunger - (100 / DAY_TICKS) * (d.trait.hunger ?? 1));
  if (d.state !== 'sleep') d.energy = Math.max(0, d.energy - (100 / (DAY_TICKS * 0.85)) * (d.trait.energy ?? 1));
  const moodTarget = 75 - (airOk < 0.4 ? 25 : 0) - (d.hunger < 25 ? 20 : 0) - (d.energy < 20 ? 15 : 0)
    + (game.lampNear(tx, ty) ? 15 : 0) - (d.roughSleep ? 10 : 0) - game.grief + (d.trait.mood ?? 0) + edictMood(game);
  d.mood += (clamp(moodTarget, 0, 100) - d.mood) * 0.002;

  if (d.breath <= 0) {
    d.state = 'collapsed';
    d.task = 'Collapsed, no air';
    d.timer += 1;
    dropJob(d);
    const med = liveBuildings(world).some((b) => b.kind === 'medbay' && b.built && Math.abs(b.x - tx) + Math.abs(b.y - ty) <= 6);
    if (d.timer > (med ? 400 : 200)) return die(game, d, `suffocated in the ${roomName(game, i)}`);
    if (d.breath > 20) d.state = 'idle';
    return;
  }
  if (d.hunger <= 0) {
    d.starve = (d.starve ?? 0) + 1;
    if (d.starve > DAY_TICKS * 0.5) return die(game, d, 'starved');
  } else d.starve = 0;

  if (d.state === 'collapsed') { d.state = 'idle'; d.timer = 0; }

  // Urgent: get to air.
  if (d.breath < (game.edicts.has('airWatch') ? 60 : 45) && d.state !== 'flee') {
    dropJob(d);
    // the nearest good air, else the nearest air that is merely better than here
    const air = (x, y) => breathability(world.air, y * world.w + x);
    const path = findPath(world, tx, ty, (x, y) => air(x, y) > 0.45, 4000) ?? findPath(world, tx, ty, (x, y) => air(x, y) > Math.max(0.24, airOk + 0.1), 4000);
    d.state = 'flee';
    d.task = 'Gasping, seeking air';
    d.path = path;
  }
  if (d.state === 'flee') {
    if (!d.path || d.path.length === 0) { if (d.breath > 70) d.state = 'idle'; else if (!d.path && game.t % 50 === 0) d.state = 'idle'; }
    else walk(d);
    return;
  }

  if (d.state === 'sulk') {
    d.timer -= 1;
    d.task = 'Breakdown: sulking';
    if (d.timer <= 0) { d.state = 'idle'; d.mood = 40; }
    return;
  }
  if (d.mood < 12 && d.state !== 'sleep') {
    dropJob(d);
    d.state = 'sulk';
    d.timer = 220;
    game.log(`${d.name} broke down and refuses to work.`, 'warn');
    return;
  }

  if (d.state === 'eat') {
    d.timer -= 1;
    if (d.timer <= 0) d.state = 'idle';
    return;
  }
  if (d.hunger < (game.edicts.has('feastDays') ? 50 : 30) && (game.stock.rations > 0 || game.stock.kelp > 0) && d.state !== 'sleep') {
    dropJob(d);
    if (game.stock.rations > 0) { game.stock.rations -= 1; d.hunger = Math.min(100, d.hunger + 60); d.task = 'Eating a ration'; }
    else { game.stock.kelp -= 1; d.hunger = Math.min(100, d.hunger + 30); d.mood -= 6; d.task = 'Chewing raw kelp'; }
    d.state = 'eat';
    d.timer = 40;
    return;
  }

  // Sleep at night, or when spent.
  const night = !game.edicts.has('nightShift') && (game.hour() >= 22 || game.hour() < 6);
  if (d.state === 'sleep') {
    d.energy = Math.min(100, d.energy + 0.12);
    d.task = d.roughSleep ? 'Sleeping on the sand' : 'Sleeping in a bunk';
    if ((!night && d.energy > 60) || d.energy >= 100) { d.state = 'idle'; if (d.bed) d.bed.busy = 0; d.bed = null; }
    return;
  }
  if ((night && d.energy < 80) || d.energy < 8) {
    dropJob(d);
    if (d.state !== 'tobed') {
      // a free bunk where the air is fit to sleep in
      const bed = liveBuildings(world).find((b) => b.kind === 'bunk' && b.built && !game.divers.some((o) => o.alive && o.bed === b && (o.state === 'tobed' || o.state === 'sleep')) && breathability(world.air, b.y * world.w + b.x) > 0.35);
      d.state = 'tobed';
      d.bed = bed ?? null;
      if (bed) { bed.busy = 1; d.path = findPath(world, tx, ty, (x, y) => x === bed.x && y === bed.y, 3000); }
      else d.path = [];
      d.task = bed ? 'Heading to bed' : 'No bunk free';
    }
    if (d.path && d.path.length) return walk(d);
    d.state = 'sleep';
    d.roughSleep = !d.bed;
    return;
  }
  if (d.state === 'tobed') { d.state = 'idle'; if (d.bed) d.bed.busy = 0; d.bed = null; }

  // Haul what was dug or harvested to the nearest crate before taking new work.
  if (d.carry) {
    if (!d.path || !d.path.length) {
      const crate = nearestCrate(game, tx, ty);
      if (!crate || (Math.abs(crate.x - tx) + Math.abs(crate.y - ty) <= 1)) {
        for (const [r, n] of Object.entries(d.carry)) game.stock[r] += n;
        d.carry = null;
        return;
      }
      d.path = findPath(world, tx, ty, goalRect(crate), 3000);
      if (!d.path) { for (const [r, n] of Object.entries(d.carry)) game.stock[r] += n; d.carry = null; return; }
    }
    d.state = 'walk';
    d.task = `Hauling ${Object.entries(d.carry).map(([r, n]) => `${n} ${r}`).join(' + ')}`;
    return walk(d);
  }

  // Work.
  if (!d.job && !(d.hold > game.t)) pickJob(game, d, tx, ty);
  if (d.job) {
    const j = d.job;
    if (d.path && d.path.length) { d.state = 'walk'; d.task = `${JOB_VERB[j.type]} (on the way)`; return walk(d); }
    d.state = 'work';
    d.task = j.type === 'build' ? `Building ${BUILDINGS[j.b.kind].name}` : JOB_VERB[j.type];
    d.face = j.rect.x + j.rect.w / 2 - 0.5 >= d.x ? 1 : -1;
    j.done += (SKILL_JOB[d.skill]?.includes(j.type) ? 1.4 : 1) * (d.trait.work ?? 1);
    if (j.b && !j.b.built) j.b.progress = j.done / j.work;
    if (j.b) j.b.workT = game.t;
    if (j.done >= j.work) {
      game.jobs.delete(j.key);
      d.job = null;
      const line = completeJob(game, j, d);
      if (line) game.log(line);
      game.sfx(j.type);
    }
    return;
  }
  // Free time: walk the rim and sound the glass. Each diver doing it makes cracks rarer (sim.js).
  d.state = 'idle';
  const atRim = rimTile(world, tx, ty);
  d.sounding = atRim && (!d.path || !d.path.length);
  d.task = d.hold > game.t ? 'Going where told' : d.sounding ? 'Sounding the glass' : d.path && d.path.length ? 'Sounding the glass (on the way)' : 'Off shift';
  if (d.path && d.path.length) return walk(d);
  if (game.rng.chance(atRim ? 0.004 : 0.03)) {
    const rim = [];
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      if (Math.abs(x - tx) + Math.abs(y - ty) < 14 && rimTile(world, x, y) && breathability(world.air, y * world.w + x) > 0.4) rim.push([x, y]);
    }
    if (rim.length) {
      const [nx, ny] = rim[game.rng.int(rim.length)];
      d.path = findPath(world, tx, ty, (x, y) => x === nx && y === ny, 1500);
    }
  }
}

/** Open sand beside the dome glass. */
function rimTile(world, x, y) {
  if (world.tiles[y * world.w + x] !== T.SAND) return false;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => world.tiles[(y + dy) * world.w + x + dx] === T.HULL);
}

/** A direct order (right-click with a diver selected): take the job on that tile, or walk there. */
export function orderDiver(game, d, x, y) {
  if (!d.alive) return `${d.name} is lost`;
  const tx = Math.round(d.x), ty = Math.round(d.y);
  const job = [...game.jobs.values()].find((j) => x >= j.rect.x && x < j.rect.x + j.rect.w && y >= j.rect.y && y < j.rect.y + j.rect.h);
  if (job) {
    const path = findPath(game.world, tx, ty, goalRect(job.rect), 4000);
    if (!path) return `${d.name} cannot reach that job`;
    dropJob(d);
    if (job.claimedBy && job.claimedBy !== d) { job.claimedBy.job = null; job.claimedBy.path = null; }
    job.claimedBy = d; d.job = job; d.path = path; d.state = 'walk';
    return null;
  }
  if (!game.world.walkable(x, y)) return 'Nowhere to stand there';
  const path = findPath(game.world, tx, ty, (px, py) => px === x && py === y, 4000);
  if (!path) return `${d.name} cannot get there`;
  dropJob(d);
  d.path = path; d.hold = game.t + 250; d.state = 'idle';
  return null;
}

function pickJob(game, d, tx, ty) {
  if (game.t % 5 !== d.name.length % 5) return;   // spread the searching over ticks
  const free = [...game.jobs.values()].filter((j) => !j.claimedBy);
  if (!free.length) return;
  const score = (j) => j.prio * 14 + Math.abs(j.rect.x - tx) + Math.abs(j.rect.y - ty) - (SKILL_JOB[d.skill]?.includes(j.type) ? 8 : 0);
  free.sort((a, b) => score(a) - score(b));
  for (const j of free.slice(0, 4)) {
    const path = findPath(game.world, tx, ty, goalRect(j.rect), 3000);
    if (!path) { j.unreachable = game.t; continue; }
    j.claimedBy = d;
    d.job = j;
    d.path = path;
    return;
  }
}

function nearestCrate(game, x, y) {
  let best = null, bd = 1e9;
  for (const b of liveBuildings(game.world)) {
    if (b.kind !== 'crate' || !b.built) continue;
    const dd = Math.abs(b.x - x) + Math.abs(b.y - y);
    if (dd < bd) { bd = dd; best = b; }
  }
  return best;
}

function dropJob(d) {
  if (d.job) { d.job.claimedBy = null; d.job = null; }
  if (d.state === 'walk' || d.state === 'work') { d.state = 'idle'; d.path = null; }
}

function walk(d) {
  const next = d.path[0];
  const dx = next.x - d.x, dy = next.y - d.y, dist = Math.hypot(dx, dy);
  if (Math.abs(dx) > 0.01) d.face = dx > 0 ? 1 : -1;
  if (dist <= SPEED) { d.x = next.x; d.y = next.y; d.path.shift(); }
  else { d.x += (dx / dist) * SPEED; d.y += (dy / dist) * SPEED; }
}

function die(game, d, cause) {
  dropJob(d);
  if (d.bed) d.bed.busy = 0;
  d.alive = false;
  d.state = 'dead';
  d.cause = cause;
  d.task = `Lost: ${cause}`;
  game.grief = Math.min(30, game.grief + 12);
  game.events.push({ t: game.t, kind: 'death', text: `${d.name} ${cause}` });
  game.log(`${d.name} ${cause}.`, 'bad');
  game.sfx('death');
}

function roomName(game, i) {
  const r = game.world.roomOf[i];
  return r >= 0 ? game.world.rooms[r].name : 'dome';
}
