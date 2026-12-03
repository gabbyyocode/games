// Procedural 15x15 floors for Endless Mode (Abyssal Depths).
// Tiles: 0 floor, 1 wall, 2 door, 3 chest, 4 hidden trap, 5 goblin, 6 campfire, 7 stairs down, 8 stairs up.
(() => {
  const SIZE = 15;
  const PASS = new Set([0, 2, 4, 5, 7, 8]);
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const take = (arr) => arr.splice(rnd(0, arr.length - 1), 1)[0];
  const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  function distances(map, sx, sy) {
    const dist = Array.from({ length: SIZE }, () => Array(SIZE).fill(-1));
    dist[sy][sx] = 0;
    const q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        if (dist[ny][nx] !== -1 || !PASS.has(map[ny][nx])) continue;
        dist[ny][nx] = dist[y][x] + 1;
        q.push([nx, ny]);
      }
    }
    return dist;
  }

  function attempt(depth) {
    const map = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
    const rooms = [];
    for (let t = 0; t < 80 && rooms.length < 6; t++) {
      const w = rnd(3, 5), h = rnd(3, 5);
      const x = rnd(1, SIZE - 1 - w), y = rnd(1, SIZE - 1 - h);
      if (rooms.some((r) => x <= r.x + r.w && x + w >= r.x && y <= r.y + r.h && y + h >= r.y)) continue;
      rooms.push({ x, y, w, h });
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) map[yy][xx] = 0;
    }
    if (rooms.length < 3) return null;

    const centre = (r) => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });
    for (let i = 1; i < rooms.length; i++) {
      const a = centre(rooms[i - 1]), b = centre(rooms[i]);
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) map[a.y][x] = 0;
      for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) map[y][b.x] = 0;
    }

    const roomCells = rooms.map((r) => {
      const cells = [];
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cells.push({ x, y });
      return cells;
    });
    const up = roomCells[0][rnd(0, roomCells[0].length - 1)];
    map[up.y][up.x] = 8;

    const dist = distances(map, up.x, up.y);
    let best = -1, bestD = 0;
    for (let i = 1; i < rooms.length; i++) {
      const c = centre(rooms[i]);
      if (dist[c.y][c.x] > bestD) { bestD = dist[c.y][c.x]; best = i; }
    }
    if (best < 0 || bestD < 8) return null;
    const dn = roomCells[best][rnd(0, roomCells[best].length - 1)];
    map[dn.y][dn.x] = 7;

    const roomPool = () => roomCells.flat().filter((c) => map[c.y][c.x] === 0);
    const put = (pool, tile, n, ok) => {
      for (let i = 0; i < n; i++) {
        const choices = pool.filter((c) => map[c.y][c.x] === 0 && ok(c));
        if (!choices.length) return;
        const c = choices[rnd(0, choices.length - 1)];
        map[c.y][c.x] = tile;
      }
    };
    const awayFromStairs = (c) => manhattan(c, up) >= 4 && manhattan(c, dn) >= 2;

    put(roomPool(), 3, rnd(2, 3), awayFromStairs);
    put(roomPool(), 6, 1, awayFromStairs);
    put(roomPool(), 5, Math.min(8, 3 + Math.floor(depth / 3)), (c) => manhattan(c, up) >= 4);
    const anyFloor = [];
    for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) anyFloor.push({ x, y });
    put(anyFloor, 4, rnd(3, 5), (c) => manhattan(c, up) >= 3 && manhattan(c, dn) >= 2);

    // One locked door on a straight stretch of corridor.
    if (Math.random() < 0.7) {
      const cand = anyFloor.filter((c) => {
        if (map[c.y][c.x] !== 0 || manhattan(c, up) < 3 || manhattan(c, dn) < 2) return false;
        const L = map[c.y][c.x - 1], R = map[c.y][c.x + 1], U = map[c.y - 1][c.x], D = map[c.y + 1][c.x];
        return (L === 1 && R === 1 && U === 0 && D === 0) || (U === 1 && D === 1 && L === 0 && R === 0);
      });
      if (cand.length) { const c = take(cand); map[c.y][c.x] = 2; }
    }

    // Everything must be reachable from the arrival stairs (monsters can be fought, chests/fires need a free side).
    const d2 = distances(map, up.x, up.y);
    if (d2[dn.y][dn.x] < 0) return null;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (map[y][x] !== 3 && map[y][x] !== 6) continue;
        const ok = DIRS.some(([dx, dy]) => (d2[y + dy] && d2[y + dy][x + dx]) >= 0);
        if (!ok) return null;
      }
    }
    return map;
  }

  function fallback(depth) {
    const map = Array.from({ length: SIZE }, () => Array(SIZE).fill(1));
    for (let y = 3; y <= 11; y++) for (let x = 3; x <= 11; x++) map[y][x] = 0;
    map[3][3] = 8; map[11][11] = 7;
    map[3][11] = 3; map[11][3] = 3; map[7][7] = 6;
    map[3][7] = 5; map[11][7] = 5; map[7][11] = 5;
    if (depth > 9) map[7][3] = 5;
    return map;
  }

  function generateEndlessFloor(depth) {
    for (let i = 0; i < 300; i++) {
      const map = attempt(depth);
      if (map) return { name: 'Abyssal Depths', map };
    }
    generateEndlessFloor.fallbacks++;
    return { name: 'Abyssal Depths', map: fallback(depth) };
  }
  generateEndlessFloor.fallbacks = 0;

  window.generateEndlessFloor = generateEndlessFloor;
})();
