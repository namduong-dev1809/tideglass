// The screenshot scenes behind ?shot=build|air|night|end. Each plays the real rules forward from
// a fresh dome, steered by a scripted player (the pilot) who digs coral, walls in a dorm, a
// garden and a workshop, and raises the beacon, so every frame is what a real game looks like.
import { DAY_TICKS } from './config.js';
import { step, orderBuild, orderDig, crackHull } from './sim.js';
import { T } from './config.js';
import { canPlace } from './world.js';
import { choose } from './choices.js';

const at = (d, h) => Math.floor((d - 1) * DAY_TICKS + (h / 24) * DAY_TICKS);

/** The pilot's build queue, placed in order as resources allow. */
export function plan() {
  const q = [];
  const wallRow = (x0, x1, y, door = -1) => { for (let x = x0; x <= x1; x++) q.push([x === door ? 'door' : 'wall', x, y]); };
  const wallCol = (x, y0, y1, door = -1) => { for (let y = y0; y <= y1; y++) q.push([y === door ? 'door' : 'wall', x, y]); };
  q.push(['kiln', 25, 10], ['plot', 21, 17], ['trap'], ['nursery', 27, 10]);
  // garden under the hall
  wallCol(14, 16, 19); wallCol(23, 16, 19, 18); wallRow(14, 23, 20);
  q.push(['vat', 25, 13], ['lamp', 20, 19]);
  // dorm west of the hall
  wallRow(7, 13, 9); wallRow(7, 13, 14, 10); wallCol(7, 10, 13);
  q.push(['bunk', 8, 10], ['bunk', 9, 10], ['bunk', 10, 10], ['lamp', 12, 12], ['scrubber', 12, 10]);
  // workshop east of the hall
  wallRow(24, 30, 9); wallRow(24, 30, 15, 27); wallCol(30, 10, 14);
  q.push(['scrubber', 29, 10], ['lamp', 28, 13], ['galley', 8, 12], ['nursery', 27, 13], ['plot', 25, 17], ['trap'], ['plot', 25, 20], ['trap']);
  q.push(['bellows', 13, 12], ['drier', 17, 19], ['medbay', 9, 7], ['pearlbed', 16, 7]);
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
    // this player braces the dome when the quake card comes and the coral is there
    if (game.choice?.title.startsWith('The trench') && game.stock.coral >= 8) choose(game, 0);
    if (game.choice?.title.startsWith('The diving bell')) choose(game, 0);
    if (game.choice?.title === 'The trade bell' && game.t > game.choice.until - 400) choose(game, game.choice.options[0].can(game) ? 1 : 0);
    if (game.t % 40 === 0) {
      // the beacon goes up as soon as it is affordable
      const bq = queue.findIndex((q) => q[0] === 'beacon');
      // this player builds up the dome first and raises the beacon from Day 6
      if (bq >= 0 && game.t >= 5 * DAY_TICKS && !orderBuild(game, 'beacon', queue[bq][1], queue[bq][2])) queue.splice(bq, 1);
      // from Day 6 everything waits for the beacon
      const saving = bq >= 0 && queue.some((q) => q[0] === 'beacon') && game.t >= 5 * DAY_TICKS;
      for (let k = 0; k < 6 && queue.length && !saving; k++) {
        let [kind, x, y] = queue[0];
        if (kind === 'trap') [x, y] = rimSpot(game) ?? [0, 0];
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
/** The free sand beside the dome glass nearest the hall, for a fish trap. */
function rimSpot(game) {
  const { world } = game;
  let best = null, bd = 1e9;
  for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
    if (canPlace(world, 'trap', x, y)) continue;
    const d = Math.abs(x - 19) + Math.abs(y - 14);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return best;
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
    ui.cam = { z: 1.3, x: 545, y: 300 };
    ui.overlay = true;
    game.edicts.add('airWatch'); game.edicts.add('kilnOvertime');
    // the diver on a job nearest the middle of the view, so the card and tether show
    ui.selected = game.divers.filter((d) => d.alive && d.job && d.path?.length).sort((a, b) => Math.hypot(a.x - 15, a.y - 12) - Math.hypot(b.x - 15, b.y - 12))[0] ?? null;
  } else if (name === 'air') {
    // Quake Season: the glass gives by the dorm and the breach card waits for an answer
    pilot(game, at(9, 12), queue);
    game.breachDay = 0;
    crackHull(game, 12 * game.world.w + 1);
    crackHull(game, 16 * game.world.w + 2);
    for (let k = 0; k < 150; k++) step(game);
    ui.overlay = true;
    ui.cam = { z: 1.15, x: 430, y: 312 };
    ui.selected = game.divers.find((d) => d.alive && d.state === 'flee') ?? game.divers.find((d) => d.alive && d.breath < 80) ?? null;
  } else if (name === 'late') {
    // late game: every chain running at dusk, a Bloom Vat under the inspector
    pilot(game, at(11, 17.5), queue);
    const vat = game.world.buildings.find((b) => b.kind === 'vat' && b.built && !b.dead);
    ui.hover = vat ? { x: vat.x, y: vat.y } : null;
    ui.cam = { z: 1.25, x: 470, y: 300 };
    game.edicts.add('nightShift'); game.edicts.add('feastDays');
  } else if (name === 'night') {
    // a quake in the night: the glass gives beside the dorm and the divers wake to thin air
    pilot(game, at(10, 22.5), queue);
    const W = game.world.w;
    let spot = null;
    for (let x = 3; x < 12 && spot == null; x++) for (let y = 8; y < 18; y++) if (game.world.tiles[y * W + x] === T.HULL && game.world.tiles[y * W + x + 1] === T.SAND) { spot = y * W + x; break; }
    crackHull(game, spot ?? undefined);
    for (let k = 0; k < 120; k++) step(game);
    ui.selected = game.divers.find((d) => d.alive && d.state === 'flee') ?? [...game.divers].filter((d) => d.alive).sort((a, b) => a.breath - b.breath)[0];
    ui.cam = { z: 1.4, x: 330, y: 300 };
  } else if (name === 'almanac') {
    pilot(game, at(6, 11), queue);
    ui.almanac = true;
  } else if (name === 'end') {
    pilot(game, at(12, 6.5), queue);
    ui.cam = { z: 1, x: 480, y: 312 };
  }
  ui.speed = 0;
}
