// Tuning and content for TIDEGLASS: the map, tile kinds, buildings, divers' names, seasons.
export const TILE = 24;            // pixels per tile on screen
export const MAP_W = 40;
export const MAP_H = 26;
export const TICK_HZ = 10;         // simulation steps per game second
export const DAY_TICKS = 2400;     // one day = 240 game seconds at 1x
export const WIN_DAY = 12;         // the relief sub arrives at dawn of this day
export const SPEEDS = [0, 1, 3, 8];

// Tile kinds. "open" tiles hold air; "walk" tiles can be walked.
export const T = { SEA: 0, HULL: 1, SAND: 2, ROCK: 3, WALL: 4, DOOR: 5, CRACK: 6, ORE: 7 };
export const TILE_INFO = {
  [T.SEA]: { name: 'Open sea', open: false, walk: false },
  [T.HULL]: { name: 'Dome glass', open: false, walk: false },
  [T.SAND]: { name: 'Seabed sand', open: true, walk: true },
  [T.ROCK]: { name: 'Coral rock', open: false, walk: false },
  [T.ORE]: { name: 'Pearl seam', open: false, walk: false },
  [T.WALL]: { name: 'Coral wall', open: false, walk: false },
  [T.DOOR]: { name: 'Hatch', open: true, walk: true },
  [T.CRACK]: { name: 'Hull crack', open: true, walk: false },
};

// Resources shown in the top bar, in order.
export const RESOURCES = [
  { id: 'kelp', name: 'Kelp', color: '#6fcf7a' },
  { id: 'rations', name: 'Rations', color: '#f2b25c' },
  { id: 'fish', name: 'Fish', color: '#8fd3e8' },
  { id: 'coral', name: 'Coral', color: '#ef8a8a' },
  { id: 'glass', name: 'Glass', color: '#9fe6ff' },
  { id: 'pearls', name: 'Pearls', color: '#f4eedd' },
];

// Buildings. size in tiles; walk: can divers stand on it; cost in resources.
export const BUILDINGS = {
  wall: { name: 'Coral Wall', key: '1', size: [1, 1], cost: { coral: 1 }, work: 12, tile: true, desc: 'Seals a room so its air stays put.' },
  door: { name: 'Hatch', key: '2', size: [1, 1], cost: { coral: 2 }, work: 16, tile: true, desc: 'A door. Air passes while it stands open.' },
  bunk: { name: 'Bunk', key: '3', size: [1, 2], cost: { coral: 3 }, work: 25, walk: true, desc: 'A bed. Divers who sleep rough lose mood.' },
  plot: { name: 'Kelp Plot', key: '4', size: [2, 2], cost: { coral: 2 }, work: 25, walk: true, desc: 'Grows 3 kelp. Faster in stale air: kelp breathes it.' },
  vat: { name: 'Bloom Vat', key: '5', size: [2, 2], cost: { coral: 4, glass: 2 }, work: 45, desc: 'Burns kelp, breathes out fresh air. Keep it fed.' },
  galley: { name: 'Galley', key: '6', size: [2, 2], cost: { coral: 5 }, work: 40, desc: 'Cooks 2 kelp into 3 rations.' },
  kiln: { name: 'Glass Kiln', key: '7', size: [2, 2], cost: { coral: 6 }, work: 45, desc: 'Fires 2 coral into 1 glass for hull patches.' },
  scrubber: { name: 'Lime Scrubber', key: '8', size: [1, 1], cost: { coral: 3, glass: 1 }, work: 30, desc: 'Eats stale air, uses coral dust.' },
  crate: { name: 'Supply Crate', key: '-', size: [1, 1], cost: { coral: 2 }, work: 15, desc: 'Divers haul what they dig and harvest to the nearest crate.' },
  nursery: { name: 'Coral Nursery', key: 'n', size: [2, 2], cost: { coral: 4 }, work: 35, walk: true, desc: 'Grows coral polyps for 3 coral. Unlike kelp they need fresh air: the better the air, the faster.' },
  drier: { name: 'Kelp Drier', key: 'q', size: [2, 1], cost: { coral: 4 }, work: 25, desc: 'Racks that dry kelp: each one keeps 20 more kelp from rotting in the store.' },
  bellows: { name: 'Air Bellows', key: 'w', size: [1, 1], cost: { coral: 3, glass: 1 }, work: 25, desc: 'Pumps the air around it: mixes fresh and stale air over two tiles each way.' },
  pearlbed: { name: 'Pearl Bed', key: 'e', size: [2, 2], cost: { coral: 6 }, work: 40, walk: true, desc: 'Oysters grow a pearl in about a day and a half of fresh air.' },
  medbay: { name: 'Med Bay', key: 't', size: [2, 2], cost: { coral: 5, glass: 2 }, work: 45, desc: 'A diver who collapses within 6 tiles holds on twice as long.' },
  trap: { name: 'Fish Trap', key: '=', size: [1, 1], cost: { coral: 2, glass: 1 }, work: 25, desc: 'Set against the dome glass: fish swim in. The galley cooks 2 fish into 3 rations without a leaf of kelp.' },
  lamp: { name: 'Glow Lamp', key: '9', size: [1, 1], cost: { glass: 1 }, work: 12, desc: 'Light lifts the mood of divers nearby.' },
  beacon: { name: 'Surface Beacon', key: '0', size: [2, 2], cost: { coral: 12, glass: 8, pearls: 6 }, work: 90, desc: 'Lights the way for the relief sub. Needed to win.' },
};
export const BUILD_ORDER = ['wall', 'door', 'bunk', 'plot', 'vat', 'galley', 'kiln', 'scrubber', 'lamp', 'crate', 'trap', 'nursery', 'drier', 'bellows', 'pearlbed', 'medbay', 'beacon'];

// Air tuning (per tick).
export const AIR = {
  breathe: 0.008,      // fresh air one diver takes per tick
  vatEmit: 0.06,       // fresh air a fed Bloom Vat adds per tick (spread over its tiles)
  vatBurnTicks: 300,   // ticks of air per kelp loaded
  vatFuelMax: 4,
  crackLeak: 0.9,      // share of air lost per tick on a crack tile
  crackPull: 0.12,     // share pulled each tick from the tiles beside a crack
  scrubRate: 0.03,
  plotScrub: 0.004,
};

export const NAMES = ['Nerin', 'Sully', 'Ondine', 'Halvard', 'Pim', 'Marisol', 'Teodor', 'Inka', 'Corwin', 'Lusa', 'Beck', 'Wila'];

// Seasons: 4 days each.
export const SEASONS = [
  { name: 'Bloom Tide', tint: '#1f6f80', kelpGrowth: 1.4, crackEvery: 0, note: 'Kelp grows fast. Build while it is calm.', banner: 'Bloom Tide: kelp grows fast. Plant now, the vats will need it.' },
  { name: 'Murk Season', tint: '#24476a', kelpGrowth: 0.7, crackEvery: 1, note: 'Silt blocks the light: kelp grows slowly.', banner: 'Murk Season: kelp grows slowly. Every leaf is food OR air: the vats and the galley now fight over it.' },
  { name: 'Quake Season', tint: '#3a2f5c', kelpGrowth: 1.0, crackEvery: 0.5, note: 'The trench shakes. Expect hull cracks.', banner: 'Quake Season: the trench shakes. Keep glass in the store: every crack bleeds air into the sea.' },
];
export const ARRIVAL_DAYS = [3, 5, 7, 9];

// Job priorities: lower is more urgent.
export const JOB_PRIORITY = { repair: 0, fuel: 1, harvest: 2, fish: 2, reap: 2, build: 3, cook: 3, dig: 4, fire: 4, mine: 4, tend: 6 };
export const JOB_VERB = {
  repair: 'Patching hull', fuel: 'Feeding vat', harvest: 'Harvesting kelp', build: 'Building',
  cook: 'Cooking rations', fish: 'Emptying fish trap', reap: 'Cutting coral', dig: 'Digging coral', fire: 'Firing glass', mine: 'Prying pearls', tend: 'Tending kelp',
};
