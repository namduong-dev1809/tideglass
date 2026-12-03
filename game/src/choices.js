// Choice cards: moments that stop and ask the player to pay something now for something later
// (a new diver or a bell full of supplies, glow nets or short rations in the murk, bracing the
// dome before the quakes, trades with the diving bell). A card waits a while, then the fallback
// option happens on its own. Some answers come back days later as a consequence card.
import { DAY_TICKS, T } from './config.js';
import { makeDiver } from './divers.js';

/** Put a card up; while another is open the new one waits its turn. */
export function offer(game, card) {
  if (game.choice) { game.pending.push({ t: game.t, title: card.title, make: () => card }); return; }
  game.choice = { ...card, until: game.t + card.wait };
  game.sfx('bell');
}

/** Answer the open card with option k (null lets it pass). Returns a reason when refused. */
export function choose(game, k) {
  const card = game.choice;
  if (!card) return 'No card to answer';
  const opt = k == null ? null : card.options[k];
  if (opt) {
    const why = opt.can ? opt.can(game) : null;
    if (why) return why;
    opt.apply(game);
    if (opt.later) game.pending.push({ t: game.t + opt.later.days * DAY_TICKS, title: opt.later.title, make: opt.later.card });
    game.log(`${card.title}: ${opt.label}.`, 'good');
    game.events.push({ t: game.t, kind: 'card', text: opt.label });
  } else game.log(`${card.title}: you let it pass.`);
  game.choice = null;
  return null;
}

/** Called every tick: a card left too long takes its fallback. */
export function stepChoice(game) {
  if (game.choice && game.t >= game.choice.until) choose(game, game.choice.fallback);
  // a consequence comes due when no other card is up
  const due = game.pending.findIndex((p) => game.t >= p.t);
  if (due >= 0 && !game.choice) offer(game, game.pending.splice(due, 1)[0].make(game));
}

const need = (pay) => (g) => { for (const [r, n] of Object.entries(pay)) if (g.stock[r] < n) return `Needs ${n} ${r}`; return null; };
const swap = (pay, get) => (g) => { for (const [r, n] of Object.entries(pay)) g.stock[r] -= n; for (const [r, n] of Object.entries(get)) g.stock[r] += n; g.pop(19, 21, Object.entries(get).map(([r, n]) => `+${n} ${r}`).join(' '), '#ffd27a'); };
const list = (o) => Object.entries(o).map(([r, n]) => `${n} ${r}`).join(' + ');

// What the surface will trade for, visit by visit. Kelp is what piles up late, so most offers take kelp.
const TRADES = [
  [[{ kelp: 10 }, { glass: 3 }], [{ rations: 6 }, { coral: 8 }]],
  [[{ kelp: 12 }, { pearls: 1 }], [{ fish: 4 }, { glass: 2 }]],
  [[{ kelp: 12 }, { glass: 3 }], [{ coral: 10 }, { pearls: 2 }]],
  [[{ kelp: 15 }, { glass: 4 }], [{ rations: 8 }, { pearls: 1 }]],
  [[{ kelp: 15 }, { glass: 4 }], [{ kelp: 20 }, { coral: 12 }]],
];
export function tradeCard(game, visit) {
  const offers = TRADES[Math.min(visit, TRADES.length - 1)];
  return {
    title: 'The trade bell', wait: 500, fallback: null,
    text: 'The diving bell comes down with a trader. It takes one load back up.',
    options: offers.map(([pay, get]) => ({ label: `Send ${list(pay)} for ${list(get)}`, note: 'Paid now, delivered by the bell.', can: need(pay), apply: swap(pay, get) })),
  };
}

// Consequences: the second half of an earlier answer.
const grumbling = (game) => ({
  title: 'Grumbling in the mess', wait: 500, fallback: 1,
  text: 'Short rations have gone on too long. The divers want a proper meal.',
  options: [
    { label: 'Serve a feast', note: '−10 rations. Every diver +25 mood.', can: (g) => (g.stock.rations < 10 ? 'Needs 10 rations' : null), apply: (g) => { g.stock.rations -= 10; for (const d of g.divers) d.mood = Math.min(100, d.mood + 25); } },
    { label: 'Hold the line', note: 'The two unhappiest divers break down and sulk.', apply: (g) => { for (const d of g.divers.filter((x) => x.alive).sort((a, b) => a.mood - b.mood).slice(0, 2)) d.mood = 5; } },
  ],
});
const nets = (game) => ({
  title: 'The glow nets foul with silt', wait: 500, fallback: 1,
  text: 'Silt has settled on the nets and their light is fading.',
  options: [
    { label: 'Clean and re-hang them', note: '−1 glass. The faster kelp growth lasts.', can: (g) => (g.stock.glass < 1 ? 'Needs 1 glass' : null), apply: (g) => { g.stock.glass -= 1; } },
    { label: 'Take them down', note: 'Kelp growth drops back to the murk rate now.', apply: (g) => { if (g.mods.growMul) g.mods.growMul.until = g.t; } },
  ],
});
const braces = (game) => ({
  title: 'The braces creak', wait: 500, fallback: 1,
  text: 'Two days of tremors have worked the dome braces loose.',
  options: [
    { label: 'Re-tighten the braces', note: '−4 coral. Cracks stay at half rate.', can: (g) => (g.stock.coral < 4 ? 'Needs 4 coral' : null), apply: (g) => { g.stock.coral -= 4; } },
    { label: 'Let them go', note: 'The bracing ends: cracks come at the full rate.', apply: (g) => { if (g.mods.crackMul) g.mods.crackMul.until = g.t; } },
  ],
});
const surface = (game) => ({
  title: 'A message from the surface', wait: 500, fallback: 1,
  text: 'Your supplies arrived. The surface still has a diver waiting to come down.',
  options: [
    { label: 'Pay 1 pearl for the diver', note: '+1 diver, one more pair of lungs.', can: (g) => (g.stock.pearls < 1 ? 'Needs 1 pearl' : null), apply: (g) => { g.stock.pearls -= 1; g.addDiver(19, 21); } },
    { label: 'No more mouths', note: 'Nothing changes.', apply: () => {} },
  ],
});

const seasonEnd = (game) => (Math.floor(game.t / DAY_TICKS / 4) + 1) * 4 * DAY_TICKS;

export function arrivalCard(game, name, x, y) {
  const d = makeDiver(name, x, y, game.rng);
  return {
    title: 'The diving bell is down', wait: 600, fallback: 0,
    text: `${d.name}, a ${d.skill.toLowerCase()}, asks to join. Or the bell goes back up and the surface fills it with supplies instead.`,
    options: [
      { label: `Take ${d.name} in`, note: `+1 ${d.skill}. One more mouth, one more pair of lungs.`, apply: (g) => { g.divers.push(d); g.pop(x, y, `+ ${d.name}`, '#ffffff'); } },
      { label: 'Fill the bell with supplies', note: '+6 kelp, +2 glass. No new diver.', later: { days: 2, title: 'A message from the surface', card: surface }, apply: (g) => { g.stock.kelp += 6; g.stock.glass += 2; g.pop(x, y, '+6 kelp +2 glass', '#6fcf7a'); } },
    ],
  };
}

export function murkCard(game) {
  const until = seasonEnd(game);
  return {
    title: 'Silt clouds the water', wait: 1000, fallback: null,
    text: 'Murk Season: kelp grows at half speed for four days, and the vats and the galley both want every leaf.',
    options: [
      { label: 'Hang glow nets over the plots', note: '−2 glass now. Kelp grows 30% faster this season.', later: { days: 1.5, title: 'The glow nets foul', card: nets }, can: (g) => (g.stock.glass < 2 ? 'Needs 2 glass' : null), apply: (g) => { g.stock.glass -= 2; g.mods.growMul = { v: 1.3, until }; } },
      { label: 'Short rations', note: 'The galley cooks 4 rations from 2 kelp this season. Every diver −20 mood now.', later: { days: 2, title: 'Grumbling in the mess', card: grumbling }, apply: (g) => { g.mods.cookYield = { v: 4, until }; for (const d of g.divers) d.mood -= 20; } },
    ],
  };
}

export function quakeCard(game) {
  const until = game.t + DAY_TICKS * 5;
  return {
    title: 'The trench is groaning', wait: 800, fallback: 1,
    text: 'Quake Season starts at dawn. Every crack bleeds air into the sea until a diver patches it with glass.',
    options: [
      { label: 'Brace the dome', note: '−8 coral now. Half as many cracks until the sub comes.', later: { days: 2, title: 'The braces creak', card: braces }, can: (g) => (g.stock.coral < 8 ? 'Needs 8 coral' : null), apply: (g) => { g.stock.coral -= 8; g.mods.crackMul = { v: 0.5, until }; } },
      { label: 'Trust the glass', note: 'Keep the coral for the Beacon and the kiln.', apply: () => {} },
    ],
  };
}

// Events with a choice, each on its day (sim.js), and a breach card when a quake hits.
export function squidCard() {
  return {
    title: 'Eyes at the glass', wait: 400, fallback: 0,
    text: 'A great squid circles the dome, drawn by the lamps. It presses on the panes.',
    options: [
      { label: 'Lamps out tonight', note: 'Every diver −12 mood in the dark. The squid loses interest.', apply: (g) => { for (const d of g.divers) d.mood -= 12; } },
      { label: 'Fire a kiln flare at it', note: '−2 glass. It flees; no one sits in the dark.', can: (g) => (g.stock.glass < 2 ? 'Needs 2 glass' : null), apply: (g) => { g.stock.glass -= 2; } },
    ],
  };
}

export function feverCard(game) {
  const d = game.divers.filter((x) => x.alive).sort((a, b) => a.energy - b.energy)[0];
  return {
    title: 'Fever in the bunks', wait: 400, fallback: 1,
    text: `${d.name} is burning with fever after a night in stale air.`,
    options: [
      { label: `Bed rest for ${d.name}`, note: 'Out of work until rested. +10 mood for them.', apply: () => { d.energy = 0; d.mood += 10; } },
      { label: 'Keep them working', note: `${d.name} loses breath 50% faster from now on.`, apply: () => { d.sick = 1.5; } },
    ],
  };
}

export function wreckCard(game) {
  return {
    title: 'A wreck on the slope', wait: 400, fallback: 1,
    text: 'An old sub lies just outside the dome. Its hull is full of glass and maybe a pearl.',
    options: [
      { label: 'Send two divers to salvage it', note: '+5 glass, +1 pearl. The two with most breath lose 40 breath and 30 rest.', apply: (g) => { g.stock.glass += 5; g.stock.pearls += 1; for (const d of g.divers.filter((x) => x.alive).sort((a, b) => b.breath - a.breath).slice(0, 2)) { d.breath -= 40; d.energy = Math.max(0, d.energy - 30); } g.pop(19, 21, '+5 glass +1 pearl', '#9fe6ff'); } },
      { label: 'Leave it to the sea', note: 'Nothing gained, no one at risk.', apply: () => {} },
    ],
  };
}

export function breachCard(game, i) {
  return {
    title: 'Breach!', wait: 200, fallback: 1,
    text: 'The glass gave way. Air is pouring out into the trench.',
    options: [
      { label: 'Slam a glass plate on it now', note: '−2 glass. Sealed at once, no diver needed.', can: (g) => (g.stock.glass < 2 ? 'Needs 2 glass' : null), apply: (g) => { if (g.world.tiles[i] === T.CRACK) { g.stock.glass -= 2; g.world.tiles[i] = T.HULL; g.roomsDirty = true; } } },
      { label: 'Wait for a diver to patch it', note: '1 glass, but air bleeds until they get there.', apply: () => {} },
    ],
  };
}
