// The screenshot scenes behind ?shot=build|air|night|end. Each plays the real rules forward from
// a fresh dome, steered by a scripted player (the pilot) who digs coral, walls in a dorm, a
// garden and a workshop, and raises the beacon, so every frame is what a real game looks like.
import { DAY_TICKS } from './config.js';
import { step, orderBuild, orderDig, crackHull } from './sim.js';
import { T } from './config.js';

const at = (d, h) => Math.floor((d - 1) * DAY_TICKS + (h / 24) * DAY_TICKS);

/** The pilot's build queue, placed in order as resources allow. */
export function plan() {
  const q = [];
  const wallRow = (x0, x1, y, door = -1) => { for (let x = x0; x <= x1; x++) q.push([x === door ? 'door' : 'wall', x, y]); };
  const wallCol = (x, y0, y1, door = -1) => { for (let y = y0; y <= y1; y++) q.push([y === door ? 'door' : 'wall', x, y]); };
  q.push(['kiln', 25, 10], ['plot', 21, 17]);
  // garden under the hall
  wallCol(14, 16, 19); wallCol(23, 16, 19, 18); wallRow(14, 23, 20);
  q.push(['vat', 25, 13], ['lamp', 20, 19]);
  // dorm west of the hall
  wallRow(7, 13, 9); wallRow(7, 13, 14, 10); wallCol(7, 10, 13);
  q.push(['bunk', 8, 10], ['bunk', 9, 10], ['bunk', 10, 10], ['lamp', 12, 12], ['scrubber', 12, 10]);
  // workshop east of the hall
  wallRow(24, 30, 9); wallRow(24, 30, 15, 27); wallCol(30, 10, 14);
  q.push(['scrubber', 29, 10], ['lamp', 28, 13], ['galley', 8, 12], ['plot', 25, 17], ['plot', 25, 20]);
  // north: the beacon hall, walled once there is coral to spare
  q.push(['vat', 11, 6], ['plot', 26, 5], ['plot', 9, 16], ['plot', 28, 17], ['crate', 12, 7], ['vat', 27, 7], ['plot', 9, 18], ['plot', 24, 5]);
  wallRow(15, 22, 2); wallCol(15, 3, 5); wallCol(22, 3, 5); wallRow(15, 22, 6, 19);
  q.push(['beacon', 18, 3], ['lamp', 16, 5], ['bunk', 11, 10], ['plot', 27, 17]);
  return q;
}

export function pilot(game, untilT, queue) {
  const { world } = game;
  // dig the rock nearest the hall first
  const rock = [];
  for (let i = 0; i < world.tiles.length; i++) if (world.tiles[i] === T.ROCK || world.tiles[i] === T.ORE) rock.push(i);
  rock.sort((a, b) => dist(world, a) - dist(world, b));
  for (const i of rock) orderDig(game, i % world.w, Math.floor(i / world.w));
  for (const i of rock) if (world.tiles[i] === T.ORE) orderDig(game, i % world.w, Math.floor(i / world.w));
  while (game.t < untilT && !game.over) {
    step(game);
    if (game.t % 40 === 0) {
      // the beacon goes up as soon as it is affordable
      const bq = queue.findIndex((q) => q[0] === 'beacon');
      // this player builds up the dome first and raises the beacon from Day 6
      if (bq >= 0 && game.t >= 5 * DAY_TICKS && !orderBuild(game, 'beacon', queue[bq][1], queue[bq][2])) queue.splice(bq, 1);
      for (let k = 0; k < 6 && queue.length; k++) {
        const [kind, x, y] = queue[0];
        // keep a reserve for hull patches and the kiln
        if (kind !== 'beacon' && (game.stock.coral < 14 || game.stock.glass < 3 || (kind === 'vat' && game.stock.glass < 5))) break;
        const why = orderBuild(game, kind, x, y);
        if (!why || why.startsWith('Something')) queue.shift();
        else if (why.startsWith('Needs open')) { queue.push(queue.shift()); break; }
        else break;
      }
    }
  }
}
const dist = (world, i) => Math.abs((i % world.w) - 19) + Math.abs(Math.floor(i / world.w) - 12);

export function setupShot(name, game, ui) {
  const queue = plan();
  if (name === 'build') {
    pilot(game, at(5, 15.2), queue);
    ui.buildOpen = true;
    ui.tool = 'plot';
    ui.menuHover = 'plot';
    ui.hover = { x: 26, y: 17 };
    ui.ghostOk = true;
  } else if (name === 'air') {
    pilot(game, at(7, 10), queue);
    // a quake opens the glass west of the dorm
    crackHull(game, 12 * game.world.w + 1);
    crackHull(game, 16 * game.world.w + 2);
    for (let k = 0; k < 480; k++) step(game);
    ui.overlay = true;
    ui.selected = game.divers.find((d) => d.alive && d.breath < 60) ?? game.divers[2];
  } else if (name === 'night') {
    pilot(game, at(10, 23), queue);
  } else if (name === 'end') {
    pilot(game, at(12, 6.5), queue);
  }
  ui.speed = 0;
}
