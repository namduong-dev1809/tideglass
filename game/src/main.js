// Boot and main loop: builds the colony, wires input, HUD, renderer and sound, runs the
// simulation at the chosen speed, and shows the title and end cards. ?shot=… loads a scene.
import { TICK_HZ, SPEEDS, TILE as S } from './config.js';
import { newGame, step } from './sim.js';
import { makeRenderer, render } from './render.js';
import { makeHud, updateHud } from './hud.js';
import { bindInput } from './input.js';
import { startAudio, playCue } from './audio.js';
import { setupShot } from './shots.js';
import { orderDiver } from './divers.js';
import { toggleEdict } from './edicts.js';
import { choose } from './choices.js';
import { showChronicle } from './chronicle.js';
import { showAlmanac } from './almanac.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7);
const shot = params.get('shot');

let game = newGame(seed);
const ui = { cam: { z: 1, x: 480, y: 312 }, tool: 'select', overlay: false, buildOpen: false, hover: null, ghostOk: true, selected: null, speed: 1, menuHover: null, started: !!shot };
const canvas = document.getElementById('map');
const renderer = makeRenderer(canvas);

const actions = {
  speed(k) { ui.speed = k; playCue('click'); },
  togglePause() { ui.speed = ui.speed === 0 ? (ui.lastSpeed ?? 1) : (ui.lastSpeed = ui.speed, 0); },
  tool(id) {
    playCue('click');
    if (id === 'overlay') { ui.overlay = !ui.overlay; return; }
    if (id === 'almanac') { ui.almanac = !ui.almanac; return; }
    if (id === 'build') { ui.buildOpen = !ui.buildOpen; if (!ui.buildOpen && !['dig', 'cancel'].includes(ui.tool)) ui.tool = 'select'; return; }
    if (id === 'select') { ui.almanac = false; ui.tool = 'select'; ui.buildOpen = false; ui.selected = null; return; }
    ui.tool = id;
    if (id === 'dig' || id === 'cancel') ui.buildOpen = false;
  },
  selectAt(tile) {
    const hit = game.divers.find((d) => Math.abs(d.x - tile.x) <= 0.8 && Math.abs(d.y - tile.y) <= 0.8);
    ui.selected = hit ?? null;
  },
  selectDiver(i) { ui.selected = game.divers[i]; },
  toast(text) { game.alerts.unshift({ text, level: 'warn', t: game.t - 450 }); },
  sound: playCue,
  edict(id) {
    const why = toggleEdict(game, id);
    if (why) actions.toast(why); else playCue('click');
  },
  orderAt(tile) {
    const d = ui.selected, why = orderDiver(game, d, tile.x, tile.y);
    actions.toast(why ?? `${d.name}: on my way.`);
    if (!why) playCue('place');
  },
  policy(id) {
    const order = ['air', 'even', 'food'];
    game.policy = id ?? order[(order.indexOf(game.policy) + 1) % 3];
    playCue('click');
  },
  choose(k) {
    const why = choose(game, k);
    if (why) actions.toast(why); else playCue('place');
  },
  wake() {
    startAudio();
    if (!ui.started) { ui.started = true; document.getElementById('title').hidden = true; }
  },
  restart() {
    game = newGame(seed + Math.floor(Math.random() * 1000));
    game.sfx = playCue;
    ui.selected = null;
    ui.speed = 1;
  },
};
game.sfx = playCue;

const hud = makeHud(ui, actions);
bindInput(canvas, () => game, ui, actions);

if (shot) setupShot(shot, game, ui);
else showTitle();

let acc = 0, last = performance.now(), hudT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (ui.started && !shot) {
    acc += dt * TICK_HZ * SPEEDS[ui.speed];
    while (acc >= 1) { step(game); acc -= 1; }
  }
  render(renderer, game, ui);
  hudT -= dt;
  if (hudT <= 0 || shot) { updateHud(hud, game, ui); hudT = 0.2; }
  showEnd();
  const alm = document.getElementById('almanac');
  if (ui.almanac && alm.hidden) showAlmanac(alm);
  alm.hidden = !ui.almanac;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function showTitle() {
  const el = document.getElementById('title');
  el.hidden = false;
  el.innerHTML = `<h2>TIDEGLASS</h2><p>Six divers, one glass dome on the seabed, twelve days until the relief sub.</p>
  <p>Air is made by Bloom Vats that burn kelp, and it <b>spreads tile by tile</b>: walls hold it, hatches leak it, and quakes crack the dome.
  Kelp is both your food and your air. Light the <b>Surface Beacon</b> before Day 12.</p>
  <p class="keys">Click or press any key to dive in · B build · D dig · O air view · H almanac · K kelp policy · Space pause · 1 2 3 speed</p>`;
}

function showEnd() {
  const el = document.getElementById('endcard');
  if (!game.over) { el.hidden = true; return; }
  if (!el.hidden && el.dataset.t === String(game.t)) return;
  el.hidden = false;
  el.dataset.t = String(game.t);
  showChronicle(el, game);
}

// For tests and screenshots: the live game and a tile-to-pixel helper.
window.__tideglass = { get game() { return game; }, ui, S };
