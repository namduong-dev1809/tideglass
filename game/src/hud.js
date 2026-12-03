// The DOM around the map: top bar (clock, season, resources), the goal and next-step box, the
// diver roster with needs bars, the inspector, the colony log, the tool bar and the build menu.
import { RESOURCES, BUILDINGS, BUILD_ORDER, WIN_DAY, T, SPEEDS } from './config.js';
import { drawIcon, drawBuildingIcon } from './sprites.js';
import { day, hourText, season, aliveDivers } from './sim.js';
import { breathability } from './air.js';
import { liveBuildings } from './world.js';

const $ = (id) => document.getElementById(id);
const icon = (id, size = 20) => { const c = document.createElement('canvas'); c.width = c.height = size * 2; drawIcon(c.getContext('2d'), id, size * 2); return c; };

export function makeHud(ui, actions) {
  // resource chips
  const res = $('res');
  const chips = {};
  for (const r of [{ id: 'air', name: 'Air' }, { id: 'pop', name: 'Divers' }, ...RESOURCES]) {
    const el = document.createElement('div');
    el.className = `chip ${r.id}`;
    el.append(icon(r.id));
    const box = document.createElement('div');
    box.innerHTML = `<span class="l">${r.name}</span><span class="n">0</span>`;
    el.append(box);
    res.append(el);
    chips[r.id] = { el, n: box.querySelector('.n') };
  }
  // speed buttons
  const sp = $('speed');
  SPEEDS.forEach((s, k) => {
    const b = document.createElement('button');
    b.textContent = s === 0 ? '❚❚' : `${s}×`;
    b.title = s === 0 ? 'Pause (Space)' : `Speed ${s}×`;
    b.onclick = () => actions.speed(k);
    sp.append(b);
  });
  // tools
  const tools = $('tools');
  const toolDefs = [['select', 'Select', 'Esc'], ['build', 'Build', 'B'], ['dig', 'Dig', 'D'], ['cancel', 'Cancel', 'X'], ['overlay', 'Air view', 'O']];
  const toolEls = {};
  for (const [id, name, key] of toolDefs) {
    const b = document.createElement('button');
    b.className = 'tool';
    b.append(icon(id, 20));
    b.insertAdjacentHTML('beforeend', `<b>${name}</b><small>[${key}]</small>`);
    b.onclick = () => actions.tool(id);
    tools.append(b);
    toolEls[id] = b;
  }
  // build menu cards
  const menu = $('buildmenu');
  menu.innerHTML = `<h3>BUILD MENU <small>keys 1–0 · click map to place · right-click stops</small></h3><div class="cards"></div><div class="desc"></div>`;
  const cards = menu.querySelector('.cards');
  const cardEls = {};
  for (const kind of BUILD_ORDER) {
    const def = BUILDINGS[kind];
    const b = document.createElement('button');
    b.className = 'card';
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    drawBuildingIcon(cv.getContext('2d'), kind, 96, def);
    b.append(cv);
    const cost = Object.entries(def.cost).map(([r, n]) => `${n} ${r}`).join(' · ');
    b.insertAdjacentHTML('beforeend', `<span class="k">${def.key}</span><b>${def.name}</b><span class="c">${cost}</span>`);
    b.onclick = () => actions.tool(kind);
    b.onmouseenter = () => { ui.menuHover = kind; };
    b.onmouseleave = () => { ui.menuHover = null; };
    cards.append(b);
    cardEls[kind] = b;
  }
  $('roster').onclick = (e) => { const row = e.target.closest('.dv'); if (row) actions.selectDiver(Number(row.dataset.i)); };
  return { chips, toolEls, cardEls, speedEls: [...sp.children] };
}

export function updateHud(hud, game, ui) {
  const { world, stock } = game;
  const s = season(game);
  $('clock').innerHTML = `<span class="d">Day ${day(game)} of ${WIN_DAY} · ${hourText(game)}</span><span class="s">${s.name} — ${s.note}</span>`;
  let air = 0, n = 0;
  for (let i = 0; i < world.tiles.length; i++) if (world.tiles[i] === T.SAND) { air += breathability(world.air, i); n++; }
  const airPct = Math.round((air / n) * 100);
  const alive = aliveDivers(game).length;
  set(hud.chips.air, `${airPct}%`, airPct < 45);
  set(hud.chips.pop, `${alive}/${game.divers.length}`, alive < game.divers.length);
  for (const r of RESOURCES) set(hud.chips[r.id], stock[r.id], (r.id === 'kelp' && stock.kelp < 3) || (r.id === 'glass' && stock.glass < 1 && game.cracks > 0) || (r.id === 'rations' && stock.rations < alive));
  hud.speedEls.forEach((b, k) => b.classList.toggle('on', k === ui.speed));
  for (const [id, el] of Object.entries(hud.toolEls)) el.classList.toggle('on', id === 'overlay' ? ui.overlay : id === 'build' ? ui.buildOpen : ui.tool === id);
  for (const [kind, el] of Object.entries(hud.cardEls)) {
    el.classList.toggle('sel', ui.tool === kind);
    el.classList.toggle('no', Object.entries(BUILDINGS[kind].cost).some(([r, c]) => stock[r] < c));
  }
  const menu = $('buildmenu');
  menu.hidden = !ui.buildOpen;
  const show = ui.menuHover ?? (BUILDINGS[ui.tool] ? ui.tool : null);
  menu.querySelector('.desc').innerHTML = show ? `<b>${BUILDINGS[show].name}:</b> ${BUILDINGS[show].desc}` : 'Pick a building. Costs are paid when you place it; a diver walks over and builds it.';

  // goal and next step
  const beacon = liveBuildings(world).find((b) => b.kind === 'beacon');
  const goalLine = beacon?.built ? 'Beacon lit. Hold on until the sub arrives.' : beacon ? `Beacon going up: ${Math.round(beacon.progress * 100)}%` : `Pearls ${stock.pearls}/3 · Glass ${stock.glass}/6 · Coral ${stock.coral}/10`;
  $('goal').innerHTML = `<h4>Goal <small>${Math.max(0, WIN_DAY - day(game))} days left</small></h4><div class="obj">Light the Surface Beacon before Day ${WIN_DAY} and keep your divers breathing.</div><div>${goalLine}</div><div class="next">▶ ${nextStep(game, airPct)}</div>`;

  // roster
  $('roster').innerHTML = `<h4>Divers <small>${alive} alive · click to follow</small></h4>` + game.divers.map((d, i) => {
    const danger = d.alive && (d.breath < 50 || d.state === 'collapsed' || d.state === 'sulk');
    return `<div class="dv ${d.alive ? '' : 'dead'} ${danger ? 'danger' : ''} ${ui.selected === d ? 'sel' : ''}" data-i="${i}">
      <span class="dot" style="background:hsl(${d.hue},70%,60%)"></span>
      <span class="nm">${d.name} <small>${d.skill}</small></span>
      <span class="bars">${bar(d.breath, '#9fe6ff')}${bar(d.hunger, '#f2b25c')}${bar(d.energy, '#b59cff')}${bar(d.mood, '#6fcf7a')}</span>
      <span class="tk">${d.task}</span></div>`;
  }).slice(0, 9).join('');

  $('inspect').innerHTML = inspectText(game, ui);
  $('log').innerHTML = `<h4>Colony log</h4>` + game.logLines.slice(0, 7).map((l) => `<div class="${l.level}"><em>D${l.day} ${l.hour}</em> ${l.text}</div>`).join('');

  // alerts: the newest few, for a while
  const recent = game.alerts.filter((a) => game.t - a.t < (a.life ?? 600)).slice(0, 3);
  $('banner').innerHTML = recent.map((a) => `<div class="alert ${a.level}">${a.text}</div>`).join('');
  $('hint').innerHTML = toolHint(ui);
}

function set(chip, value, low) {
  chip.n.textContent = value;
  chip.el.classList.toggle('low', !!low);
}
const bar = (v, col) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v))}%;background:${col}"></i></div>`;

/** The one most useful thing to do now, as the goal box's next step. */
function nextStep(game, airPct) {
  const { world, stock } = game;
  const has = (k) => liveBuildings(world).some((b) => b.kind === k);
  const cracks = world.tiles.some((t) => t === T.CRACK);
  if (cracks && stock.glass < 1) return has('kiln') ? 'A crack is leaking and there is no glass: the kiln needs coral.' : 'A crack is leaking! Build a Glass Kiln (7) to make glass for patches.';
  if (cracks) return 'Hull crack: a diver will patch it with 1 glass. Keep glass in stock.';
  if (airPct < 45) return 'Air is thin. Feed the Bloom Vat kelp, build another (5), or wall rooms in.';
  if (stock.kelp + stock.rations < aliveDivers(game).length * 2) return 'Food is short: plant more Kelp Plots (4). Vats burn kelp too.';
  if (!has('kiln')) return 'Build a Glass Kiln (7): glass patches cracks and raises the Beacon.';
  if (stock.pearls < 3) return 'Dig pearl seams (white specks in coral) with Dig [D]: the Beacon needs 3.';
  if (!has('beacon')) return 'You can afford the Surface Beacon (0). Place it.';
  return 'Keep the vats fed and the rooms sealed until the sub comes.';
}

function inspectText(game, ui) {
  const d = ui.selected;
  if (d && d.name) {
    return `<h4>${d.name} <small>${d.skill}</small></h4>${d.task}<br>Breath ${d.breath | 0} · Food ${d.hunger | 0} · Rest ${d.energy | 0} · Mood ${d.mood | 0}`;
  }
  const h = ui.hover;
  if (!h) return '';
  const { world } = game;
  const i = h.y * world.w + h.x;
  const b = world.bAt[i] >= 0 ? world.buildings[world.bAt[i]] : null;
  const pct = Math.round(breathability(world.air, i) * 100);
  if (b) {
    const def = BUILDINGS[b.kind];
    let st = b.built ? '' : ` (blueprint ${Math.round(b.progress * 100)}%)`;
    if (b.kind === 'vat' && b.built) st = ` · kelp ${b.fuel}/4 · ${b.idle ? 'idle, air is full' : b.burn > 0 ? 'breathing out air' : 'starved of kelp!'}`;
    if (b.kind === 'plot' && b.built) st = ` · ${Math.round(b.growth * 100)}% grown`;
    return `<h4>${def.name}</h4>${def.desc}${st}<br>Air here ${pct}%`;
  }
  const names = { [T.SAND]: 'Seabed', [T.ROCK]: 'Coral rock: dig for 2 coral', [T.ORE]: 'Pearl seam: dig for a pearl', [T.WALL]: 'Coral wall', [T.DOOR]: 'Hatch', [T.HULL]: 'Dome glass', [T.CRACK]: 'Hull crack! Leaking air', [T.SEA]: 'Open sea' };
  const open = [T.SAND, T.DOOR, T.CRACK].includes(world.tiles[i]);
  return `<h4>${names[world.tiles[i]] ?? ''}</h4>${open ? `Air here ${pct}%` : ''}`;
}

function toolHint(ui) {
  if (BUILDINGS[ui.tool]) return `<b>Placing ${BUILDINGS[ui.tool].name}</b>: click the map (walls: drag). Right-click or Esc to stop.<br>${BUILDINGS[ui.tool].desc}`;
  if (ui.tool === 'dig') return '<b>Dig</b>: click or drag over coral rock. Divers dig it for coral; pearl seams give pearls.<br>Dig from the edge in: a red ✕ mark is buried where no diver can reach it yet.';
  if (ui.tool === 'cancel') return '<b>Cancel</b>: click a blueprint or dig mark to remove it (costs refunded).';
  return '<b>Space</b> pause · <b>1 2 3</b> speed · <b>B</b> build · <b>D</b> dig · <b>O</b> air view · click a diver or building to inspect.<br>Air spreads tile by tile. Walls keep it, hatches leak it, cracks bleed it into the sea.';
}
