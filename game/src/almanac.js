// The Almanac (H): the dome's field guide. What there is to build and gather, the production
// chains that link them, how each building treats the air, and each danger with its counters.
import { BUILDINGS, BUILD_ORDER, RESOURCES, NAMES, SEASONS } from './config.js';
import { drawIcon, drawBuildingIcon } from './sprites.js';

const cache = {};
const img = (key, draw) => {
  if (!cache[key]) { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); cache[key] = c.toDataURL(); }
  return `<img src="${cache[key]}" alt="">`;
};
const res = (id) => img(`r:${id}`, (c) => drawIcon(c, id, 64));
const bld = (k) => img(`b:${k}`, (c) => drawBuildingIcon(c, k, 64, BUILDINGS[k]));
const chip = (kind, id, label) => `<span class="ch ${kind}">${kind === 'b' ? bld(id) : res(id)}${label}</span>`;
const ar = '<span class="ar">→</span>';

// How each building treats the air, the game's one rule that touches everything.
const AIR_TAG = {
  wall: ['holds air', 'hold'], door: ['leaks when open', 'leak'], bunk: ['rest · needs air > 35%', 'need'],
  plot: ['eats stale air', 'eat'], vat: ['makes fresh air', 'make'], galley: ['kelp or fish → rations', 'use'],
  kiln: ['coral → glass', 'use'], scrubber: ['eats stale air', 'eat'], lamp: ['lifts mood', 'use'],
  crate: ['store for hauling', 'use'], trap: ['on the dome glass', 'use'], nursery: ['needs fresh air', 'need'],
  drier: ['stops kelp rot', 'use'], bellows: ['mixes the air', 'make'], pearlbed: ['needs fresh air', 'need'], medbay: ['saves the gasping', 'use'],
  beacon: ['wins the game', 'make'],
};

const CHAINS = [
  ['Air', [chip('b', 'plot', 'Kelp Plot'), ar, chip('r', 'kelp', 'Kelp'), ar, chip('b', 'vat', 'Bloom Vat'), ar, chip('r', 'air', 'Fresh air')]],
  ['Food', [chip('r', 'kelp', 'Kelp'), ar, chip('b', 'galley', 'Galley'), ar, chip('r', 'rations', 'Rations'), ar, chip('r', 'pop', 'Divers')]],
  ['Sea food', [chip('b', 'trap', 'Fish Trap'), ar, chip('r', 'fish', 'Fish'), ar, chip('b', 'galley', 'Galley'), ar, chip('r', 'rations', 'Rations')]],
  ['Glass', [chip('r', 'coral', 'Dug coral'), ar, chip('b', 'kiln', 'Glass Kiln'), ar, chip('r', 'glass', 'Glass'), ar, '<span class="ch">Patch cracks</span>']],
  ['Coral', [chip('r', 'air', 'Fresh air'), ar, chip('b', 'nursery', 'Coral Nursery'), ar, chip('r', 'coral', 'Coral')]],
  ['Pearls', [chip('r', 'air', 'Fresh air'), ar, chip('b', 'pearlbed', 'Pearl Bed'), ar, chip('r', 'pearls', 'Pearls')]],
  ['Trade', [chip('r', 'kelp', 'Spare kelp'), ar, '<span class="ch">Trade bell (every 2 days)</span>', ar, chip('r', 'glass', 'Glass'), '<span class="ar">/</span>', chip('r', 'pearls', 'Pearls')]],
  ['Rescue', [chip('r', 'pearls', 'Pearls'), '<span class="ar">+</span>', chip('r', 'glass', 'Glass'), '<span class="ar">+</span>', chip('r', 'coral', 'Coral'), ar, chip('b', 'beacon', 'Surface Beacon')]],
];

const DANGERS = [
  ['Hull cracks', 'Quake Season. Each crack pulls the air out of the tiles around it.', 'Patch with 1 glass · Brace the dome (card) · idle divers sound the glass'],
  ['Foul air', 'Divers turn fresh air stale. Under 45% they drop work and run.', 'Bloom Vats · walls and hatches · kelp plots and lime scrubbers'],
  ['Kelp squeeze', 'Kelp is food and air, and it rots in the store above 15.', 'Kelp policy [K] · fish traps · trade the surplus up the bell'],
  ['Murk Season', 'Silt halves kelp growth for four days.', 'Glow nets or short rations (card) · fish · stockpile in Bloom Tide'],
  ['Fever', 'Stale nights make divers sick: they breathe faster for good.', 'Bed rest (card) · bunks in good air · Med Bay'],
  ['Kelp rot', 'Kelp above 15 in store rots 20% a day.', 'Kelp Driers · trade the surplus · cook it'],
  ['Despair', 'Hunger, dark and rough sleep wear mood down to a breakdown.', 'Glow lamps · bunks in good air · cooked rations, not raw kelp'],
];

export function showAlmanac(el) {
  const counts = [
    [BUILD_ORDER.length, 'buildings'], [RESOURCES.length + 1, 'resources'], [CHAINS.length, 'chains'], [DANGERS.length, 'dangers'],
    [12, 'choice cards'], [6, 'edicts'], [5, 'bell trades'], [NAMES.length, 'named divers'],
  ];
  el.innerHTML = `
    <div class="ahead"><h2>THE DOME ALMANAC</h2><small>H or Esc to close</small></div>
    <div class="counts">${counts.map(([n, k]) => `<div><b>${n}</b><span>${k}</span></div>`).join('')}</div>
    <div class="acols">
      <div><h4>Production chains</h4>${CHAINS.map(([name, row]) => `<div class="chain"><em>${name}</em>${row.join('')}</div>`).join('')}
        <h4>Seasons · 4 days each</h4>${SEASONS.map((x) => `<div class="season"><b>${x.name}</b> ${x.note}</div>`).join('')}
        <h4>Kelp policy [K]</h4><div class="season"><b>Air first</b> vats topped up early · <b>Even</b> one load per vat kept · <b>Food first</b> galley cooks whenever it can</div></div>
      <div><h4>Dangers and their counters</h4>${DANGERS.map(([n, what, fix]) => `<div class="danger"><b>${n}</b><span>${what}</span><i>Counter: ${fix}</i></div>`).join('')}</div>
    </div>
    <h4>Buildings and the air</h4>
    <div class="bgrid">${BUILD_ORDER.map((k) => `<div class="bc">${bld(k)}<b>${BUILDINGS[k].name}</b><span class="tag ${AIR_TAG[k][1]}">${AIR_TAG[k][0]}</span></div>`).join('')}</div>`;
}
