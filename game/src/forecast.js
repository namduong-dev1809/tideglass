// Seeing failure coming: per-day rates of every store and the warnings they add up to (air
// falling, breaches open, kelp or food running out, a starved vat, the quakes ahead), worst first.
import { DAY_TICKS, T, WIN_DAY } from './config.js';
import { liveBuildings } from './world.js';

/** Net change of each store per day, from the hourly history (null until 4 hours are in). */
export function perDay(game) {
  const h = game.hist;
  if (h.length < 5) return null;
  const a = h[0], b = h[h.length - 1], k = DAY_TICKS / (b.t - a.t);
  return Object.fromEntries(Object.keys(game.stock).map((r) => [r, Math.round((b[r] - a[r]) * k)]));
}

/** Warnings as { text, level }, the most urgent first. level 2 = act now, 1 = soon. */
export function forecasts(game) {
  const out = [], { stock, world } = game, rates = perDay(game);
  const day = Math.floor(game.t / DAY_TICKS) + 1;
  const cracks = world.tiles.reduce((n, t) => n + (t === T.CRACK ? 1 : 0), 0);
  if (cracks) out.push({ level: 2, text: `${cracks} BREACH${cracks > 1 ? 'ES' : ''} · AIR BLEEDING OUT · ${stock.glass >= cracks ? `PATCH: ${cracks} GLASS` : `NEED ${cracks} GLASS, HAVE ${stock.glass}`}` });
  const c = game.chron;
  if (c.length >= 7) {
    const a = c[c.length - 7], b = c[c.length - 1], perDayAir = Math.round(((b.air - a.air) * DAY_TICKS * 100) / (b.t - a.t));
    if (perDayAir <= -10 && b.air > 0.45) out.push({ level: 1, text: `DOME AIR ${perDayAir}%/DAY · THIN IN ${Math.max(1, Math.round(((b.air - 0.45) * 100 / -perDayAir) * 24))}H` });
    else if (perDayAir <= -10) out.push({ level: 2, text: `DOME AIR ${Math.round(b.air * 100)}% AND FALLING ${perDayAir}%/DAY` });
  }
  for (const b of liveBuildings(world)) if (b.kind === 'vat' && b.built && !b.idle && b.burn <= 0 && b.fuel <= 0) { out.push({ level: 2, text: 'A BLOOM VAT IS STARVED · NO AIR MADE · FEED IT KELP' }); break; }
  if (rates) {
    if (rates.kelp < 0 && stock.kelp / -rates.kelp < 2) out.push({ level: 1, text: `KELP ${rates.kelp}/DAY · STORE EMPTY IN ${(stock.kelp / -rates.kelp).toFixed(1)} DAYS · VATS AND GALLEY FIGHT FOR IT` });
    const food = rates.kelp + rates.rations;
    if (food < 0 && (stock.kelp + stock.rations) / -food < 2.5) out.push({ level: 1, text: `FOOD ${food}/DAY · RUNS OUT IN ${((stock.kelp + stock.rations) / -food).toFixed(1)} DAYS` });
  }
  if (day === 7 || day === 8) out.push({ level: 1, text: `QUAKE SEASON IN ${9 - day} DAY${day === 8 ? '' : 'S'} · ${stock.glass} GLASS IN STORE FOR PATCHES` });
  if (day >= WIN_DAY - 1) out.push({ level: liveBuildings(world).some((b) => b.kind === 'beacon' && b.built) ? 0 : 2, text: `RELIEF SUB IN ${Math.max(0, Math.round(((WIN_DAY - 1) * DAY_TICKS + DAY_TICKS * 0.25 - game.t) / DAY_TICKS * 24))}H · ${liveBuildings(world).some((b) => b.kind === 'beacon' && b.built) ? 'BEACON LIT' : 'NO BEACON YET'}` });
  return out.sort((a, b) => b.level - a.level);
}
