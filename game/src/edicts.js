// Edicts: standing orders the player can post, at most two at a time. Each buys something with
// something else, and the rules that read them live where they act (divers.js, jobs.js, sim.js).
export const EDICTS = [
  { id: 'nightShift', name: 'Night Shift', note: 'Work through the night; sleep only when spent. Mood −10.' },
  { id: 'airWatch', name: 'Air Watch', note: 'Divers leave work for air at 60 breath, not 45.' },
  { id: 'pearlFever', name: 'Pearl Fever', note: 'Pearl seams are dug first. Mood −5.' },
  { id: 'kilnOvertime', name: 'Kiln Overtime', note: 'The kiln fires down to 4 coral, up to 16 glass.' },
  { id: 'tightHatches', name: 'Tight Hatches', note: 'Shut hatches leak a quarter as much. Mood −5, cramped.' },
  { id: 'feastDays', name: 'Feast Days', note: 'Divers eat at half hunger. Mood +10, food goes faster.' },
];
export const MAX_EDICTS = 2;

/** Post or lift an edict. Returns a reason when refused. */
export function toggleEdict(game, id) {
  if (game.edicts.has(id)) { game.edicts.delete(id); return null; }
  if (game.edicts.size >= MAX_EDICTS) return `Only ${MAX_EDICTS} edicts at a time: lift one first`;
  game.edicts.add(id);
  game.log(`Edict posted: ${EDICTS.find((e) => e.id === id).name}.`, 'good');
  return null;
}

/** The mood change all posted edicts add up to. */
export const edictMood = (game) => (game.edicts.has('nightShift') ? -10 : 0) + (game.edicts.has('pearlFever') ? -5 : 0) + (game.edicts.has('tightHatches') ? -5 : 0) + (game.edicts.has('feastDays') ? 10 : 0);
