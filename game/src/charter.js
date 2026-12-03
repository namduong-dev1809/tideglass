// The Dome Charter: six standing goals beside the beacon, checked live and shown on the HUD.
import { liveBuildings } from './world.js';

const has = (g, k) => liveBuildings(g.world).some((b) => b.kind === k && b.built);
export const CHARTER = [
  ['Seal 3 rooms', (g) => g.world.rooms.filter((r) => r.name !== 'Open Dome' && r.cells.length >= 4).length >= 3],
  ['Fish Trap on the glass', (g) => has(g, 'trap')],
  ['Coral Nursery growing', (g) => has(g, 'nursery')],
  ['Air over 40% for a day', (g) => g.chron.length >= 24 && g.chron.slice(-24).every((s) => s.air >= 0.4)],
  ['8 divers in the dome', (g) => g.divers.filter((d) => d.alive).length >= 8],
  ['Light the Beacon', (g) => has(g, 'beacon')],
];
export const charterDone = (g) => CHARTER.map(([name, test]) => [name, test(g)]);
