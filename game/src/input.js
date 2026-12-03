// Mouse and keyboard: pick tools, place and drag buildings, mark rock for digging, cancel,
// select divers and buildings, change speed, toggle the air view and the build menu.
import { TILE as S, BUILDINGS, BUILD_ORDER } from './config.js';
import { orderBuild, orderDig, orderCancel } from './sim.js';
import { canPlace } from './world.js';

export function bindInput(canvas, getGame, ui, actions) {
  let dragging = false, lastTile = -1;

  const tileOf = (e) => {
    const r = canvas.getBoundingClientRect();
    const p = toWorld(((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height);
    return { x: Math.floor(p.x / S), y: Math.floor(p.y / S) };
  };
  // screen pixel to world pixel through the camera
  const toWorld = (px, py) => ({ x: (px - canvas.width / 2) / ui.cam.z + ui.cam.x, y: (py - canvas.height / 2) / ui.cam.z + ui.cam.y });
  const clampCam = () => {
    const hw = canvas.width / 2 / ui.cam.z, hh = canvas.height / 2 / ui.cam.z;
    ui.cam.x = Math.min(Math.max(ui.cam.x, hw), canvas.width - hw);
    ui.cam.y = Math.min(Math.max(ui.cam.y, hh), canvas.height - hh);
  };
  // mouse wheel zooms toward the cursor, from the whole dome (1x) to 2.2x
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * canvas.width, py = ((e.clientY - r.top) / r.height) * canvas.height;
    const before = toWorld(px, py);
    ui.cam.z = Math.min(2.2, Math.max(1, ui.cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    const after = toWorld(px, py);
    ui.cam.x += before.x - after.x; ui.cam.y += before.y - after.y;
    clampCam();
  }, { passive: false });
  const apply = (tile, click = false) => {
    const game = getGame();
    const key = tile.y * 1000 + tile.x;
    if (key === lastTile) return;
    lastTile = key;
    let why = null;
    if (ui.tool === 'dig') why = orderDig(game, tile.x, tile.y);
    else if (ui.tool === 'cancel') why = orderCancel(game, tile.x, tile.y);
    else if (BUILDINGS[ui.tool]) {
      why = orderBuild(game, ui.tool, tile.x, tile.y);
      if (!why) actions.sound('place');
    }
    if (why && click) actions.toast(why);
  };

  canvas.addEventListener('mousemove', (e) => {
    const tile = tileOf(e);
    ui.hover = tile;
    if (BUILDINGS[ui.tool]) ui.ghostOk = !canPlace(getGame().world, ui.tool, tile.x, tile.y);
    if (dragging && (ui.tool === 'dig' || ui.tool === 'cancel' || ui.tool === 'wall' || ui.tool === 'door')) apply(tile);
  });
  canvas.addEventListener('mouseleave', () => { ui.hover = null; dragging = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    actions.wake();
    if (e.button === 2) { if (ui.tool === 'select' && ui.selected) actions.orderAt(tileOf(e)); else actions.tool('select'); return; }
    const tile = tileOf(e);
    if (ui.tool === 'select') return actions.selectAt(tile);
    dragging = true;
    lastTile = -1;
    apply(tile, true);
  });
  window.addEventListener('mouseup', () => { dragging = false; });

  window.addEventListener('keydown', (e) => {
    actions.wake();
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); actions.togglePause(); return; }
    if (k === 'escape') return actions.tool('select');
    if (k === 'b') return actions.tool('build');
    if (k === 'd') return actions.tool('dig');
    if (k === 'x') return actions.tool('cancel');
    if (k === 'o') return actions.tool('overlay');
    if (k === 'r' && getGame().over) return actions.restart();
    if (k === 'k') return actions.policy();
    if (k === 'h') return actions.tool('almanac');
    const pan = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (pan) { e.preventDefault(); ui.cam.x += (pan[0] * 72) / ui.cam.z; ui.cam.y += (pan[1] * 72) / ui.cam.z; clampCam(); return; }
    if (ui.buildOpen) {
      const kind = BUILD_ORDER.find((b) => BUILDINGS[b].key === k);
      if (kind) actions.tool(kind);
    } else if (getGame().choice && (k === '1' || k === '2')) actions.choose(Number(k) - 1);
    else if (k >= '1' && k <= '3') actions.speed(Number(k));
  });
}
