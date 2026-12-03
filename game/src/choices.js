// Choice cards: moments that stop and ask the player to pay something now for something later
// (a new diver or a bell full of supplies, glow nets or short rations in the murk, bracing the
// dome before the quakes). A card waits a while, then the fallback option happens on its own.
import { DAY_TICKS } from './config.js';
import { makeDiver } from './divers.js';

/** Put a card up. An unanswered older card resolves to its fallback first. */
export function offer(game, card) {
  if (game.choice) choose(game, game.choice.fallback);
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
    game.log(`${card.title}: ${opt.label}.`, 'good');
    game.events.push({ t: game.t, kind: 'card', text: opt.label });
  } else game.log(`${card.title}: you let it pass.`);
  game.choice = null;
  return null;
}

/** Called every tick: a card left too long takes its fallback. */
export function stepChoice(game) {
  if (game.choice && game.t >= game.choice.until) choose(game, game.choice.fallback);
}

const seasonEnd = (game) => (Math.floor(game.t / DAY_TICKS / 4) + 1) * 4 * DAY_TICKS;

export function arrivalCard(game, name, x, y) {
  const d = makeDiver(name, x, y, game.rng);
  return {
    title: 'The diving bell is down', wait: 600, fallback: 0,
    text: `${d.name}, a ${d.skill.toLowerCase()}, asks to join. Or the bell goes back up and the surface fills it with supplies instead.`,
    options: [
      { label: `Take ${d.name} in`, note: `+1 ${d.skill}. One more mouth, one more pair of lungs.`, apply: (g) => { g.divers.push(d); g.pop(x, y, `+ ${d.name}`, '#ffffff'); } },
      { label: 'Fill the bell with supplies', note: '+6 kelp, +2 glass. No new diver.', apply: (g) => { g.stock.kelp += 6; g.stock.glass += 2; g.pop(x, y, '+6 kelp +2 glass', '#6fcf7a'); } },
    ],
  };
}

export function murkCard(game) {
  const until = seasonEnd(game);
  return {
    title: 'Silt clouds the water', wait: 1000, fallback: null,
    text: 'Murk Season: kelp grows at half speed for four days, and the vats and the galley both want every leaf.',
    options: [
      { label: 'Hang glow nets over the plots', note: '−2 glass now. Kelp grows 30% faster this season.', can: (g) => (g.stock.glass < 2 ? 'Needs 2 glass' : null), apply: (g) => { g.stock.glass -= 2; g.mods.growMul = { v: 1.3, until }; } },
      { label: 'Short rations', note: 'The galley cooks 4 rations from 2 kelp this season. Every diver −20 mood now.', apply: (g) => { g.mods.cookYield = { v: 4, until }; for (const d of g.divers) d.mood -= 20; } },
    ],
  };
}

export function quakeCard(game) {
  const until = game.t + DAY_TICKS * 5;
  return {
    title: 'The trench is groaning', wait: 800, fallback: 1,
    text: 'Quake Season starts at dawn. Every crack bleeds air into the sea until a diver patches it with glass.',
    options: [
      { label: 'Brace the dome', note: '−8 coral now. Half as many cracks until the sub comes.', can: (g) => (g.stock.coral < 8 ? 'Needs 8 coral' : null), apply: (g) => { g.stock.coral -= 8; g.mods.crackMul = { v: 0.5, until }; } },
      { label: 'Trust the glass', note: 'Keep the coral for the Beacon and the kiln.', apply: () => {} },
    ],
  };
}
