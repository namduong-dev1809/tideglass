// The breathable-air field: every open tile holds an amount of fresh air (0..1) and of stale air
// (0..1). Air spreads to open neighbours each tick, walls block it, open doors pass it, and
// tiles open to the outside leak it away. Producers add fresh air, breathing turns fresh into stale.
export const AIR_SPREAD = 0.22;

export function makeAir(w, h) {
  return { w, h, fresh: new Float32Array(w * h), stale: new Float32Array(w * h), tmpF: new Float32Array(w * h), tmpS: new Float32Array(w * h) };
}

/** One diffusion step. `open(i)` is how freely air moves through tile i (0 blocks it, 1 is open floor); `leak(i)` how much escapes there (0..1). */
export function spreadAir(air, open, leak) {
  const { w, h, fresh, stale, tmpF, tmpS } = air;
  tmpF.set(fresh);
  tmpS.set(stale);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!open(i)) { fresh[i] = 0; stale[i] = 0; continue; }
      // Exchange with the right and lower neighbours once, so each pair is visited a single time.
      const ci = open(i);
      if (x + 1 < w) exchange(i, i + 1, Math.min(ci, open(i + 1)));
      if (y + 1 < h) exchange(i, i + w, Math.min(ci, open(i + w)));
    }
  }
  for (let i = 0; i < w * h; i++) {
    const l = leak(i);
    fresh[i] = Math.max(0, tmpF[i] * (1 - l));
    stale[i] = Math.max(0, tmpS[i] * (1 - l * 0.5));
  }
  function exchange(a, b, k) {
    if (k <= 0) return;
    const df = (fresh[a] - fresh[b]) * AIR_SPREAD * k;
    tmpF[a] -= df; tmpF[b] += df;
    const ds = (stale[a] - stale[b]) * AIR_SPREAD * k;
    tmpS[a] -= ds; tmpS[b] += ds;
  }
}

/** Breathe at tile i: take up to `need` fresh air, give the same back as stale. Returns what was taken. */
export function breathe(air, i, need) {
  const got = Math.min(need, air.fresh[i]);
  air.fresh[i] -= got;
  air.stale[i] = Math.min(1.2, air.stale[i] + got);
  return got;
}

/** Add fresh air at tile i (a producer), capped so one tile cannot hoard it. */
export function emit(air, i, amount, cap = 1.4) {
  air.fresh[i] = Math.min(cap, air.fresh[i] + amount);
}

/** Remove stale air at tile i (a scrubber), returning how much it took. */
export function scrub(air, i, amount) {
  const got = Math.min(amount, air.stale[i]);
  air.stale[i] -= got;
  return got;
}

/** How breathable tile i is, 0..1: fresh air, lowered when stale air crowds it. */
export function breathability(air, i) {
  const f = air.fresh[i], s = air.stale[i];
  return Math.max(0, Math.min(1, f - s * 0.6));
}
