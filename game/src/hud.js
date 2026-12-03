// The DOM around the map: top bar (clock, season, resources), the goal and next-step box, the
// diver roster with needs bars, the inspector, the colony log, the tool bar and the build menu.
import { RESOURCES, BUILDINGS, BUILD_ORDER, WIN_DAY, T, SPEEDS, DAY_TICKS } from './config.js';
import { drawIcon, drawBuildingIcon } from './sprites.js';
import { day, hourText, season, aliveDivers } from './sim.js';
import { breathability } from './air.js';
import { liveBuildings } from './world.js';
import { perDay, forecasts } from './forecast.js';
import { charterDone } from './charter.js';
import { EDICTS, MAX_EDICTS } from './edicts.js';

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
    box.innerHTML = `<span class="l">${r.name} <i class="rt"></i></span><span class="n">0</span>`;
    el.append(box);
    res.append(el);
    chips[r.id] = { el, n: box.querySelector('.n'), rt: box.querySelector('.rt') };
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
  const toolDefs = [['select', 'Select', 'Esc'], ['build', 'Build', 'B'], ['dig', 'Dig', 'D'], ['cancel', 'Cancel', 'X'], ['overlay', 'Air view', 'O'], ['almanac', 'Almanac', 'H']];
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
  // kelp policy: food or air, the standing answer to the twist
  const pol = $('policy');
  pol.innerHTML = '<span>Kelp goes to <small>[K]</small></span>';
  const polEls = {};
  for (const [id, name, tip] of [['air', 'Air first', 'Vats are topped up early; the galley cooks only from a surplus.'], ['even', 'Even', 'Vats refill when low; the galley keeps one load per vat.'], ['food', 'Food first', 'Vats run dry before they get a leaf; the galley cooks whenever it can.']]) {
    const b = document.createElement('button');
    b.textContent = name; b.title = tip;
    b.onclick = () => actions.policy(id);
    pol.append(b);
    polEls[id] = b;
  }
  // edicts: standing orders, two at a time
  const ed = $('edicts');
  ed.innerHTML = `<span>Edicts <small>max ${MAX_EDICTS}</small></span><div class="eg"></div>`;
  const edEls = {};
  for (const e of EDICTS) {
    const b = document.createElement('button');
    b.textContent = e.name; b.title = e.note;
    b.onclick = () => actions.edict(e.id);
    ed.querySelector('.eg').append(b);
    edEls[e.id] = b;
  }
  $('choice').onclick = (e) => { const b = e.target.closest('button'); if (b) actions.choose(Number(b.dataset.k)); };
  $('roster').onclick = (e) => { const row = e.target.closest('.dv'); if (row) actions.selectDiver(Number(row.dataset.i)); };
  return { chips, toolEls, cardEls, polEls, edEls, speedEls: [...sp.children] };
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
  const rates = perDay(game);
  for (const r of RESOURCES) {
    set(hud.chips[r.id], stock[r.id], (r.id === 'kelp' && stock.kelp < 3) || (r.id === 'glass' && stock.glass < 1 && game.cracks > 0) || (r.id === 'rations' && stock.rations < alive));
    const v = rates?.[r.id];
    hud.chips[r.id].rt.textContent = v == null || v === 0 ? '' : `${v > 0 ? '+' : '−'}${Math.abs(v)}/d`;
    hud.chips[r.id].rt.className = `rt ${v < 0 ? 'down' : 'up'}`;
  }
  for (const [id, el] of Object.entries(hud.polEls)) el.classList.toggle('on', game.policy === id);
  for (const [id, el] of Object.entries(hud.edEls)) el.classList.toggle('on', game.edicts.has(id));
  const ch = game.choice, cel = $('choice');
  cel.hidden = !ch;
  if (ch && cel.dataset.key !== `${ch.title}${ch.until}${stock.glass}${stock.coral}`) {
    cel.dataset.key = `${ch.title}${ch.until}${stock.glass}${stock.coral}`;
    cel.innerHTML = `<h4>${ch.title}<small>${Math.max(0, Math.round(((ch.until - game.t) / DAY_TICKS) * 24))}h to decide</small></h4><p>${ch.text}</p>` +
      ch.options.map((o, k) => { const no = o.can?.(game); return `<button data-k="${k}" ${no ? 'class="no"' : ''}><b>[${k + 1}] ${o.label}</b><span>${no ?? o.note}</span></button>`; }).join('');
  }
  hud.speedEls.forEach((b, k) => b.classList.toggle('on', k === ui.speed));
  for (const [id, el] of Object.entries(hud.toolEls)) el.classList.toggle('on', id === 'almanac' ? !!ui.almanac : id === 'overlay' ? ui.overlay : id === 'build' ? ui.buildOpen : ui.tool === id);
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
  const goalLine = beacon?.built ? 'Beacon lit. Hold on until the sub arrives.' : beacon ? `Beacon going up: ${Math.round(beacon.progress * 100)}%` : `Beacon needs: Pearls ${stock.pearls}/${BUILDINGS.beacon.cost.pearls} · Glass ${stock.glass}/${BUILDINGS.beacon.cost.glass} · Coral ${stock.coral}/${BUILDINGS.beacon.cost.coral}`;
  const fcs = forecasts(game), fc = fcs.find((f) => f.level > 0);
  $('forecast').hidden = !fc || !!ui.almanac || !!game.over;
  if (fc) { $('forecast').textContent = fc.text; $('forecast').className = `lv${fc.level}`; }
  const charter = charterDone(game);
  $('goal').innerHTML = `<h4>Goal <small>${Math.max(0, WIN_DAY - day(game))} days left</small></h4><div class="obj">Light the Surface Beacon before Day ${WIN_DAY} and keep your divers breathing.</div><div>${goalLine}</div><div class="next">▶ ${nextStep(game, airPct)}</div><div class="charter"><b>Dome Charter ${charter.filter((c) => c[1]).length}/${charter.length}</b>${charter.map(([n, ok]) => `<span class="${ok ? 'ok' : ''}">${ok ? '✔' : '○'} ${n}</span>`).join('')}</div>${fcs.slice(1, 3).filter((f) => f.level > 0).map((f) => `<div class="fc">⚠ ${f.text.toLowerCase()}</div>`).join('')}`;

  // roster
  $('roster').innerHTML = `<h4>Divers <small>${alive} alive · click to follow</small></h4>` + game.divers.map((d, i) => {
    const danger = d.alive && (d.breath < 50 || d.state === 'collapsed' || d.state === 'sulk');
    return `<div class="dv ${d.alive ? '' : 'dead'} ${danger ? 'danger' : ''} ${ui.selected === d ? 'sel' : ''}" data-i="${i}">
      <span class="dot" style="background:hsl(${d.hue},70%,60%)"></span>
      <span class="nm">${d.name} <small>${d.skill} · ${d.trait.name}</small></span>
      <span class="bars">${bar(d.breath, '#9fe6ff')}${bar(d.hunger, '#f2b25c')}${bar(d.energy, '#b59cff')}${bar(d.mood, '#6fcf7a')}</span>
      <span class="tk">${d.task}</span></div>`;
  }).slice(0, 9).join('');

  $('inspect').innerHTML = inspectText(game, ui);
  $('log').innerHTML = `<h4>Colony log</h4>` + game.logLines.slice(0, 7).map((l) => `<div class="${l.level}"><em>D${l.day} ${l.hour}</em> ${l.text}</div>`).join('');

  // alerts: the newest few, for a while
  const recent = game.alerts.filter((a) => game.t - a.t < (a.life ?? 600)).slice(0, 1);
  $('banner').hidden = !!ui.almanac || !!game.over;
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
  if (game.choice) return `Answer the card on the map: ${game.choice.title.toLowerCase()} (keys 1, 2).`;
  const has = (k) => liveBuildings(world).some((b) => b.kind === k);
  const cracks = world.tiles.some((t) => t === T.CRACK);
  if (cracks && stock.glass < 1) return has('kiln') ? 'A crack is leaking and there is no glass: the kiln needs coral.' : 'A crack is leaking! Build a Glass Kiln (7) to make glass for patches.';
  if (cracks) return 'Hull crack: a diver will patch it with 1 glass. Keep glass in stock.';
  if (airPct < 45) return 'Air is thin. Feed the Bloom Vat kelp, build another (5), or wall rooms in.';
  if (stock.kelp + stock.rations < aliveDivers(game).length * 2) return 'Food is short: plant more Kelp Plots (4). Vats burn kelp too.';
  if (!has('kiln')) return 'Build a Glass Kiln (7): glass patches cracks and raises the Beacon.';
  if (stock.pearls < BUILDINGS.beacon.cost.pearls) return `Dig pearl seams (white specks in coral) with Dig [D]: the Beacon needs ${BUILDINGS.beacon.cost.pearls}.`;
  if (!has('beacon')) return 'You can afford the Surface Beacon (0). Place it.';
  return 'Keep the vats fed and the rooms sealed until the sub comes.';
}

function inspectText(game, ui) {
  const d = ui.selected;
  if (d && d.name) {
    const need = (k, v, col) => `<div class="nd"><span>${k}</span>${bar(v, col)}<b>${v | 0}</b></div>`;
    const j = d.job;
    return `<div class="dcard"><h4><span><span class="dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:hsl(${d.hue},70%,60%)"></span> ${d.name}</span> <small>${d.skill}${d.alive ? '' : ' · lost'}</small></h4>
      <div class="tr"><b>${d.trait.name}</b>: ${d.trait.note}</div>
      ${need('Breath', d.breath, '#9fe6ff')}${need('Food', d.hunger, '#f2b25c')}${need('Rest', d.energy, '#b59cff')}${need('Mood', d.mood, '#6fcf7a')}
      <div class="tk">▶ ${d.task}${j ? ` · job at ${j.rect.x},${j.rect.y}` : ''}${d.carry ? ` · carrying ${Object.entries(d.carry).map(([r, n]) => `${n} ${r}`).join(', ')}` : ''}</div></div>`;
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
  if (ui.selected) return `<b>${ui.selected.name}</b> selected: <b>right-click</b> a job to give it to them, or a tile to send them there. Esc lets go.<br>Air spreads tile by tile. Walls keep it, hatches leak it, cracks bleed it into the sea.`;
  return '<b>Space</b> pause · <b>1 2 3</b> speed · <b>B</b> build · <b>D</b> dig · <b>O</b> air view · click a diver or building to inspect.<br>Air spreads tile by tile. Walls keep it, hatches leak it, cracks bleed it into the sea.';
}
