// Breadth-first paths over the tile grid (4-way). Grids here are small (under 2,000 tiles),
// so a plain BFS per request is fast enough and always finds the shortest walk.
export function findPath(world, sx, sy, goal, maxNodes = 4000) {
  const { w, h } = world;
  const start = sy * w + sx;
  const prev = new Int32Array(w * h).fill(-1);
  prev[start] = start;
  const queue = [start];
  for (let qi = 0; qi < queue.length && qi < maxNodes; qi++) {
    const cur = queue[qi];
    const x = cur % w, y = (cur / w) | 0;
    if (goal(x, y)) {
      const path = [];
      for (let c = cur; c !== start; c = prev[c]) path.push({ x: c % w, y: (c / w) | 0 });
      return path.reverse();
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (prev[ni] !== -1 || !world.walkable(nx, ny)) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  return null;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** A goal test: standing on or next to tile (tx, ty), for work done on a tile you cannot enter. */
export const besideTile = (tx, ty) => (x, y) => Math.abs(x - tx) + Math.abs(y - ty) <= 1;
