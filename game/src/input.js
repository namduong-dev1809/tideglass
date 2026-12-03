// Mouse and keyboard: pick tools, place and drag buildings, mark rock for digging, cancel,
// select divers and buildings, change speed, toggle the air view and the build menu.
import { TILE as S, BUILDINGS, BUILD_ORDER } from './config.js';
import { orderBuild, orderDig, orderCancel } from './sim.js';
import { canPlace } from './world.js';

export function bindInput(canvas, getGame, ui, actions) {
  let dragging = false, lastTile = -1;

  const tileOf = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: Math.floor(((e.clientX - r.left) / r.width) * canvas.width / S), y: Math.floor(((e.clientY - r.top) / r.height) * canvas.height / S) };
  };
  const apply = (tile) => {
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
    if (why && !dragging) actions.toast(why);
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
    if (e.button === 2) { actions.tool('select'); return; }
    const tile = tileOf(e);
    if (ui.tool === 'select') return actions.selectAt(tile);
    dragging = true;
    lastTile = -1;
    apply(tile);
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
    if (/^[0-9]$/.test(k)) {
      if (!ui.buildOpen && getGame().choice && (k === '1' || k === '2')) actions.choose(Number(k) - 1);
      else if (ui.buildOpen) {
        const kind = BUILD_ORDER.find((b) => BUILDINGS[b].key === k);
        if (kind) actions.tool(kind);
      } else if (k >= '1' && k <= '3') actions.speed(Number(k));
    }
  });
}
