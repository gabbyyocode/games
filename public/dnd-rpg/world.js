// Overworld: Oakhaven Town (20x20), three interiors (10x10) and the Whispering Woods (20x20).
// Tile ids 20+ never collide with the dungeon tiles (0..11).
(() => {
  const W = {
    GRASS: 20, PATH: 21, WATER: 22, TREE: 23, ROOF: 24, BWALL: 25, ENTRY: 26, FOUNTAIN: 27, TALL: 28, BRIDGE: 29,
    SIGN: 30, GATE: 31, CAVE: 32, PORTAL: 33, WOOD: 34, TABLE: 35, DISPLAY: 36, EXIT: 37,
    KEEPER: 40, BOARD: 41, BARD: 42, SMITH: 43, ALCH: 44, DIRT: 45, RUG: 46,
  };
  const INTERIOR_WALL = 1;

  const grid = (n, v) => Array.from({ length: n }, () => Array(n).fill(v));
  const rect = (m, x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y][x] = v; };
  const border = (m, v) => {
    const n = m.length;
    rect(m, 0, 0, n - 1, 0, v); rect(m, 0, n - 1, n - 1, n - 1, v);
    rect(m, 0, 0, 0, n - 1, v); rect(m, n - 1, 0, n - 1, n - 1, v);
  };
  const building = (m, x, y, w, h, doorX) => {
    rect(m, x, y, x + w - 1, y, W.ROOF);
    rect(m, x, y + 1, x + w - 1, y + h - 1, W.BWALL);
    if (doorX != null) m[y + h - 1][doorX] = W.ENTRY;
  };

  // ---- Oakhaven Town ----
  const town = grid(20, W.GRASS);
  border(town, W.TREE);
  rect(town, 2, 1, 5, 3, W.WATER); rect(town, 1, 2, 5, 4, W.WATER);
  rect(town, 13, 16, 17, 18, W.WATER); town[16][13] = W.GRASS; town[16][17] = W.GRASS;
  building(town, 7, 2, 6, 3, 9);
  building(town, 14, 2, 4, 3, 16);
  building(town, 2, 7, 5, 3, 4);
  building(town, 14, 12, 4, 3, null);
  building(town, 2, 13, 4, 3, null);
  rect(town, 1, 10, 18, 10, W.PATH);
  rect(town, 9, 5, 9, 7, W.PATH);
  rect(town, 16, 5, 16, 9, W.PATH);
  rect(town, 7, 8, 12, 12, W.PATH);
  town[9][9] = W.FOUNTAIN;
  town[10][19] = W.GATE;
  town[5][10] = W.SIGN; town[5][15] = W.SIGN; town[9][18] = W.SIGN; town[11][5] = W.SIGN;
  [[12, 6], [13, 7], [3, 17], [6, 17], [10, 15], [11, 17], [17, 11], [8, 14], [12, 14], [1, 8], [18, 6], [6, 5]]
    .forEach(([x, y]) => { town[y][x] = W.TREE; });

  // ---- Interiors ----
  function interior() {
    const m = grid(10, W.WOOD);
    border(m, INTERIOR_WALL);
    m[9][5] = W.EXIT;
    return m;
  }
  function counter(m, npc) {
    [3, 4, 6, 7].forEach((x) => { m[3][x] = W.TABLE; });
    m[3][5] = npc;
    rect(m, 4, 5, 6, 7, W.RUG);
  }

  const tavern = interior();
  counter(tavern, W.KEEPER);
  tavern[5][1] = W.BOARD;
  tavern[6][7] = W.BARD;
  [[2, 1], [4, 1], [6, 1], [8, 1], [2, 7], [2, 8], [8, 7], [8, 8]].forEach(([x, y]) => { tavern[y][x] = W.DISPLAY; });

  const smith = interior();
  counter(smith, W.SMITH);
  [[2, 1], [4, 1], [6, 1], [8, 1], [1, 5], [1, 6], [8, 5], [8, 6]].forEach(([x, y]) => { smith[y][x] = W.DISPLAY; });

  const alch = interior();
  counter(alch, W.ALCH);
  [[2, 1], [4, 1], [6, 1], [8, 1], [1, 5], [1, 6], [8, 5], [8, 6]].forEach(([x, y]) => { alch[y][x] = W.DISPLAY; });

  // ---- Whispering Woods ----
  const woods = grid(20, W.GRASS);
  border(woods, W.TREE);
  rect(woods, 1, 1, 5, 2, W.TREE);
  rect(woods, 15, 1, 18, 2, W.TREE);
  rect(woods, 8, 1, 12, 2, W.TREE);
  rect(woods, 6, 1, 6, 18, W.WATER);
  rect(woods, 2, 6, 5, 9, W.TALL); rect(woods, 2, 11, 5, 14, W.TALL); rect(woods, 2, 16, 5, 18, W.TALL);
  rect(woods, 7, 5, 9, 9, W.TALL); rect(woods, 11, 5, 14, 9, W.TALL);
  rect(woods, 7, 11, 14, 14, W.TALL); rect(woods, 8, 16, 12, 18, W.TALL);
  rect(woods, 17, 4, 18, 14, W.TALL);
  rect(woods, 1, 10, 16, 10, W.DIRT);
  rect(woods, 10, 3, 10, 10, W.DIRT);
  rect(woods, 16, 10, 16, 16, W.DIRT);
  woods[10][6] = W.BRIDGE;
  woods[10][0] = W.GATE;
  rect(woods, 14, 17, 18, 18, W.TREE);
  woods[2][10] = W.CAVE;
  woods[17][16] = W.PORTAL;
  woods[9][1] = W.SIGN; woods[4][11] = W.SIGN; woods[16][17] = W.SIGN;
  woods[3][2] = 3; woods[3][18] = 3; woods[16][4] = 3; woods[15][13] = 3;

  const AREAS = [
    {
      id: 'town', name: 'Oakhaven Town', kind: 'outdoor', size: 20, music: 'town', map: town,
      warps: {
        '9,4': { to: 'tavern', x: 5, y: 8, dir: 'up' },
        '16,4': { to: 'smith', x: 5, y: 8, dir: 'up' },
        '4,9': { to: 'alchemist', x: 5, y: 8, dir: 'up' },
        '19,10': { to: 'woods', x: 1, y: 10, dir: 'right' },
      },
      signs: {
        '10,5': '🍺 The Rusty Tankard Tavern — beds, a notice board and a bard.',
        '15,5': '⚒ Blacksmith — weapons, armor and shields.',
        '18,9': '➡ East Gate: the Whispering Woods, the Goblin Outpost and the Abyssal Portal.',
        '5,11': '⚗ Alchemist — potions, scrolls and keys (the shop on the north side of the street).',
      },
      spawn: { x: 9, y: 10, dir: 'up' },
    },
    {
      id: 'tavern', name: 'The Rusty Tankard', kind: 'indoor', size: 10, music: 'tavern', map: tavern, signs: {},
      warps: { '5,9': { to: 'town', x: 9, y: 5, dir: 'down' } }, glyphs: ['🍺', '🛢️', '🍖'],
    },
    {
      id: 'smith', name: "Ironhand's Smithy", kind: 'indoor', size: 10, music: 'town', map: smith, signs: {},
      warps: { '5,9': { to: 'town', x: 16, y: 5, dir: 'down' } }, glyphs: ['⚔️', '🛡️', '🪓', '🏹'],
    },
    {
      id: 'alchemist', name: "Mirelda's Alchemy", kind: 'indoor', size: 10, music: 'town', map: alch, signs: {},
      warps: { '5,9': { to: 'town', x: 4, y: 10, dir: 'down' } }, glyphs: ['🧪', '📜', '⚗️', '🌿'],
    },
    {
      id: 'woods', name: 'Whispering Woods', kind: 'outdoor', size: 20, music: 'explore', map: woods, encounters: true,
      warps: {
        '0,10': { to: 'town', x: 18, y: 10, dir: 'left' },
        '10,2': { to: 'floor', floor: 0 },
        '16,17': { to: 'floor', floor: 3, needs: 'dragon', msg: 'The Abyssal Portal is warded by dragon-fire. Only a dragonslayer may pass.' },
      },
      signs: {
        '1,9': '⬅ West Gate: back to Oakhaven Town.',
        '11,4': '⬆ Goblin Outpost (Dungeon 1). Danger ahead — rest and stock up first!',
        '17,16': '⬇ The Abyssal Portal: an endless dungeon. Its wards open for those who have slain the Young Red Dragon.',
      },
      spawn: { x: 1, y: 10, dir: 'right' },
    },
  ];

  window.WorldTiles = W;
  window.worldAreas = AREAS;
})();
