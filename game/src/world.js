// The dome: tile grid, buildings on it, the air field, and room detection by flood fill.
import { MAP_W, MAP_H, T, TILE_INFO, BUILDINGS } from './config.js';
import { makeAir } from './air.js';

export function makeWorld(rng) {
  const w = MAP_W, h = MAP_H;
  const world = {
    w, h,
    tiles: new Uint8Array(w * h),
    bAt: new Int32Array(w * h).fill(-1),   // building index on each tile, -1 when none
    buildings: [],
    digOrders: new Set(),                   // tile indexes marked for digging
    air: makeAir(w, h),
    roomOf: new Int32Array(w * h).fill(-1),
    rooms: [],
    walkable: (x, y) => isWalkable(world, x, y),
  };
  carveDome(world, rng);
  return world;
}

const cx = (MAP_W - 1) / 2, cy = (MAP_H - 1) / 2, rx = 18.6, ry = 12.2;
/** 0 inside the dome's edge, growing outward; the hull is the ring near 1. */
export function domeDist(x, y) {
  return Math.hypot((x - cx) / rx, (y - cy) / ry);
}

function carveDome(world, rng) {
  const { w, h, tiles } = world;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = domeDist(x, y);
    tiles[y * w + x] = d > 1.0 ? T.SEA : d > 0.93 ? T.HULL : T.SAND;
  }
  // Seal any diagonal gap in the hull ring so air cannot slip out between two hull tiles.
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (tiles[i] !== T.SAND) continue;
    const n = [i - 1, i + 1, i - w, i + w];
    if (n.some((j) => tiles[j] === T.SEA)) tiles[i] = T.HULL;
  }
  // Coral rock outcrops toward the rim, with pearl seams inside some.
  for (let k = 0; k < 15; k++) {
    const a = rng.next() * Math.PI * 2, r = 0.58 + rng.next() * 0.3;
    const bx = Math.round(cx + Math.cos(a) * rx * r), by = Math.round(cy + Math.sin(a) * ry * r);
    const size = 2 + rng.int(3);
    for (let y = by - size; y <= by + size; y++) for (let x = bx - size; x <= bx + size; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      if (tiles[i] !== T.SAND) continue;
      if (Math.hypot(x - bx, y - by) + rng.next() * 1.2 < size) tiles[i] = rng.chance(0.035) ? T.ORE : T.ROCK;
    }
  }
  // Keep the middle clear for the first hall.
  for (let y = 7; y <= 20; y++) for (let x = 7; x <= 31; x++) {
    const i = y * w + x;
    if (tiles[i] === T.ROCK || tiles[i] === T.ORE) tiles[i] = T.SAND;
  }
  // Every seabed holds at least 6 pearl seams: the beacon needs 3.
  const rock = [];
  for (let i = 0; i < w * h; i++) if (tiles[i] === T.ROCK) rock.push(i);
  let ore = 0;
  for (let i = 0; i < w * h; i++) if (tiles[i] === T.ORE) ore++;
  while (ore < 8 && rock.length) { tiles[rock.splice(rng.int(rock.length), 1)[0]] = T.ORE; ore++; }
  for (let i = 0; i < w * h; i++) if (TILE_INFO[tiles[i]].open) world.air.fresh[i] = 0.85;
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return T.SEA;
  return world.tiles[y * world.w + x];
}

export function buildingAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return null;
  const b = world.bAt[y * world.w + x];
  return b < 0 ? null : world.buildings[b];
}

function isWalkable(world, x, y) {
  if (!TILE_INFO[tileAt(world, x, y)].walk) return false;
  const b = buildingAt(world, x, y);
  return !b || !b.built || !!BUILDINGS[b.kind].walk;
}

/** Air may stand in tile i: an open tile kind (buildings do not block air). */
export function isOpen(world, i) {
  return TILE_INFO[world.tiles[i]].open;
}

/** Can a building of `kind` go with its top-left at (x, y)? Returns a reason when it cannot. */
export function canPlace(world, kind, x, y) {
  const def = BUILDINGS[kind];
  const [bw, bh] = def.size;
  for (let yy = y; yy < y + bh; yy++) for (let xx = x; xx < x + bw; xx++) {
    if (tileAt(world, xx, yy) !== T.SAND) return 'Needs open sand';
    if (buildingAt(world, xx, yy)) return 'Something is already here';
  }
  if (kind === 'trap' && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(world, x + dx, y + dy) === T.HULL)) return 'A fish trap must touch the dome glass';
  return null;
}

/** Place a blueprint (unbuilt) building; tile buildings (walls, hatches) become tiles when finished. */
export function placeBuilding(world, kind, x, y, built = false) {
  const def = BUILDINGS[kind];
  const b = { id: world.buildings.length, kind, x, y, w: def.size[0], h: def.size[1], built, progress: built ? 1 : 0, fuel: 0, burn: 0, growth: 0, busy: 0, dead: false };
  world.buildings.push(b);
  for (let yy = y; yy < y + b.h; yy++) for (let xx = x; xx < x + b.w; xx++) world.bAt[yy * world.w + xx] = b.id;
  if (built) finishBuilding(world, b);
  return b;
}

export function finishBuilding(world, b) {
  b.built = true;
  b.progress = 1;
  if (BUILDINGS[b.kind].tile) {
    const i = b.y * world.w + b.x;
    world.tiles[i] = b.kind === 'wall' ? T.WALL : T.DOOR;
    if (b.kind === 'wall') { world.air.fresh[i] = 0; world.air.stale[i] = 0; }
    world.bAt[i] = -1;
    b.dead = true;   // the tile itself is the wall now
  }
}

export function removeBuilding(world, b) {
  b.dead = true;
  for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) {
    if (world.bAt[yy * world.w + xx] === b.id) world.bAt[yy * world.w + xx] = -1;
  }
}

export const liveBuildings = (world) => world.buildings.filter((b) => !b.dead);

/** Flood-fill rooms: open, non-hatch tiles joined 4-way; hatches, walls, rock and hull bound them. */
export function findRooms(world) {
  const { w, h, tiles, roomOf } = world;
  roomOf.fill(-1);
  world.rooms = [];
  for (let start = 0; start < w * h; start++) {
    if (roomOf[start] !== -1 || !TILE_INFO[tiles[start]].open || tiles[start] === T.DOOR) continue;
    const id = world.rooms.length;
    const cells = [start];
    roomOf[start] = id;
    for (let q = 0; q < cells.length; q++) {
      const c = cells[q], x = c % w, y = (c / w) | 0;
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) {
        if (n < 0 || roomOf[n] !== -1 || !TILE_INFO[tiles[n]].open || tiles[n] === T.DOOR) continue;
        roomOf[n] = id;
        cells.push(n);
      }
    }
    world.rooms.push({ id, cells, name: '', air: 0 });
  }
  for (const room of world.rooms) room.name = nameRoom(world, room);
}

const ROOM_KINDS = new Set(['bunk', 'plot', 'vat', 'galley', 'kiln', 'beacon', 'scrubber']);
function nameRoom(world, room) {
  if (room.cells.length > 160) return 'Open Dome';
  const count = {};
  for (const c of room.cells) {
    const b = world.bAt[c] >= 0 ? world.buildings[world.bAt[c]] : null;
    if (b && ROOM_KINDS.has(b.kind)) count[b.kind] = (count[b.kind] ?? 0) + 1;
  }
  const order = [['beacon', 'Beacon Hall'], ['kiln', 'Workshop'], ['bunk', count.vat ? 'Main Hall' : 'Bunkroom'], ['plot', 'Kelp Garden'], ['galley', 'Mess'], ['vat', 'Air Works'], ['scrubber', 'Air Works']];
  for (const [kind, name] of order) if (count[kind]) return name;
  return room.cells.length < 6 ? 'Airlock' : 'Spare Room';
}

/** Average breathability of a room, 0..1. */
export function roomAir(world, room) {
  let s = 0;
  for (const c of room.cells) s += Math.max(0, Math.min(1, world.air.fresh[c] - world.air.stale[c] * 0.6));
  return s / room.cells.length;
}
