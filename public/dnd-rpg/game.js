(() => {
  const { rollDice, fmtMod } = window.DnD;
  const HUD = window.HUD;
  const hero = HUD.player;
  const { stats, log } = HUD;
  const $ = (id) => document.getElementById(id);
  const POTION = 'Potion of Healing', KEY = 'Dungeon Key';

  const CANVAS_PX = 480, MOVE_MS = 150, STATIC_FLOORS = window.dungeonFloors.length;
  let TILE = 32, SIZE = 15; // per-location: tile = canvas / grid size
  const T = {
    FLOOR: 0, WALL: 1, DOOR: 2, CHEST: 3, TRAP: 4, GOBLIN: 5, FIRE: 6, DOWN: 7, UP: 8, BOSS: 9, SPRUNG: 10, OPEN: 11,
    ...window.WorldTiles,
  };
  const WALKABLE = new Set([
    T.FLOOR, T.TRAP, T.SPRUNG, T.DOWN, T.UP,
    T.GRASS, T.PATH, T.TALL, T.BRIDGE, T.DIRT, T.GATE, T.CAVE, T.PORTAL, T.ENTRY, T.EXIT, T.WOOD, T.RUG,
  ]);
  const NPC_TILES = { [T.KEEPER]: 'keeper', [T.BOARD]: 'board', [T.BARD]: 'bard', [T.SMITH]: 'smith', [T.ALCH]: 'alch' };
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const monsterType = (v) => (v === T.BOSS ? 'dragon' : 'goblin');
  const isMonster = (v) => v === T.GOBLIN || v === T.BOSS;
  const PORTAL_SCROLL = 'Town Portal Scroll';
  const ENDLESS_KEY = 'dnd_rpg_endless_v1';

  const canvas = $('game');
  const ctx = canvas.getContext('2d');

  // ---- floors ----
  function openNeighbour(map, x, y) {
    let best = null;
    for (const [dx, dy] of Object.values(DIRS)) {
      const v = map[y + dy]?.[x + dx];
      if (v === T.FLOOR) return { x: x + dx, y: y + dy, dir: dx ? (dx > 0 ? 'left' : 'right') : 'down' };
      if (v !== undefined && WALKABLE.has(v) && !best) best = { x: x + dx, y: y + dy, dir: 'down' };
    }
    return best || { x, y, dir: 'down' };
  }

  function find(map, tile) {
    for (let y = 0; y < map.length; y++) for (let x = 0; x < map.length; x++) if (map[y][x] === tile) return { x, y };
    return null;
  }

  // Endless floors (index 3+) scale gently with depth.
  const scaleOf = (depth) => {
    const s = Math.max(0, depth - STATIC_FLOORS);
    return { s, hp: Math.floor(s * 1.5), ac: Math.floor(s / 3), atk: Math.floor(s / 4), gold: s * 4 };
  };
  const goblinHp = (depth) => window.Combat.ENEMIES.goblin.maxHp + scaleOf(depth).hp;

  function makeFloor(src, i) {
    const map = src.map.map((r) => [...r]);
    const depth = i + 1;
    const monsters = {};
    map.forEach((row, y) => row.forEach((v, x) => {
      if (isMonster(v)) monsters[`${x},${y}`] = v === T.BOSS ? window.Combat.ENEMIES.dragon.maxHp : goblinHp(depth);
    }));
    const up = find(map, T.UP);
    const start = openNeighbour(map, up.x, up.y);
    return { id: 'dungeon', kind: 'dungeon', fog: true, size: 15, name: src.name, depth, map, monsters, seen: new Uint8Array(15 * 15), start };
  }

  const floors = window.dungeonFloors.map(makeFloor);

  const locs = {};
  const areaDefaults = {};
  for (const a of window.worldAreas) {
    locs[a.id] = {
      id: a.id, kind: a.kind, fog: false, size: a.size, name: a.name, music: a.music, depth: 0, map: a.map.map((r) => [...r]),
      monsters: {}, seen: new Uint8Array(a.size * a.size), warps: a.warps, signs: a.signs, encounters: !!a.encounters,
      glyphs: a.glyphs || [], spawn: a.spawn,
    };
    areaDefaults[a.id] = a.map;
  }

  function ensureFloor(i) {
    while (floors.length <= i) {
      const depth = floors.length + 1;
      floors.push(makeFloor(window.generateEndlessFloor(depth), floors.length));
    }
  }
  const dragonSlain = () => !floors[STATIC_FLOORS - 1].map.some((r) => r.includes(T.BOSS));

  let fi = 0;
  let F = locs.town;
  const p = { x: 1, y: 1, rx: 1, ry: 1, dir: 'down', moving: null };
  let started = false, fade = 0, transitioning = false, fledKey = null, encCooldown = 0;
  let vis = new Uint8Array(SIZE * SIZE);

  // Companion trails one tile behind; day clock counts outdoor steps (a tick every 25).
  const comp = { x: 1, y: 1, fx: 1, fy: 1, dir: 'down' };
  const STEPS_PER_TICK = 25, TICKS_PER_DAY = 16, PUP = { x: 14, y: 15 };
  let clock = 0;
  const moons = new Set();
  const tick = () => Math.floor(clock / STEPS_PER_TICK) % TICKS_PER_DAY;
  const hourOf = () => tick() * (12 / TICKS_PER_DAY);
  const phaseOf = () => { const h = hourOf(); return h < 6.5 ? 'Day' : h < 8.5 ? 'Dusk' : h < 11 ? 'Night' : 'Dawn'; };
  const isNight = () => F.kind === 'outdoor' && phaseOf() === 'Night';
  const TINT = [[0, 255, 140, 40, 0], [6.5, 255, 140, 40, 0], [7.5, 255, 140, 40, 0.2], [8.5, 255, 120, 60, 0.26],
    [9, 20, 40, 120, 0.4], [10.5, 20, 40, 120, 0.4], [11.25, 255, 150, 70, 0.16], [12, 255, 150, 70, 0]];
  function tintNow() {
    const h = hourOf();
    for (let i = 1; i < TINT.length; i++) {
      if (h <= TINT[i][0]) {
        const a = TINT[i - 1], b = TINT[i], t = (h - a[0]) / (b[0] - a[0] || 1);
        return a.map((v, k) => (k ? v + (b[k] - v) * t : 0)).slice(1);
      }
    }
    return [255, 150, 70, 0];
  }

  function setFloorHud() {
    if (F.kind === 'dungeon') HUD.setFloor({ name: F.name, depth: F.depth, total: F.depth <= STATIC_FLOORS ? STATIC_FLOORS : 0 });
    else HUD.setFloor({ name: F.name, depth: 0, total: 0 });
  }

  function setLoc(loc) {
    F = loc;
    SIZE = loc.size;
    TILE = CANVAS_PX / SIZE;
    vis = new Uint8Array(SIZE * SIZE);
    fledKey = null;
    encCooldown = 0;
    setFloorHud();
    syncMoons();
    if (window.Sfx) window.Sfx.setMusic(music());
  }
  const music = () => F.music || 'explore';

  function place(s) {
    p.x = p.rx = s.x; p.y = p.ry = s.y;
    p.dir = s.dir || 'down';
    p.moving = null;
    comp.x = comp.fx = p.x; comp.y = comp.fy = p.y; comp.dir = p.dir;
  }

  let moonNight = -1;
  function syncMoons() {
    if (!isNight()) { moons.clear(); moonNight = -1; return; }
    const id = Math.floor(clock / (STEPS_PER_TICK * TICKS_PER_DAY));
    if (F.id !== 'woods' || moonNight === id) return;
    moonNight = id;
    moons.clear();
    const spots = [];
    F.map.forEach((row, y) => row.forEach((v, x) => {
      if (v === T.GRASS && !(x === PUP.x && y === PUP.y) && Math.abs(x - p.x) + Math.abs(y - p.y) > 2) spots.push(key(x, y));
    }));
    for (let i = 0; i < 5 && spots.length; i++) moons.add(spots.splice(Math.floor(Math.random() * spots.length), 1)[0]);
    log('Moonpetal blossoms glow faintly in the night grass.');
  }

  // Moves to an area id ('town', 'woods', ...) or a dungeon floor ({to:'floor', floor}).
  function goTo(t) {
    if (t.to === 'floor') {
      ensureFloor(t.floor);
      fi = t.floor;
      setLoc(floors[fi]);
      const up = find(F.map, T.UP);
      place(openNeighbour(F.map, up.x, up.y));
      recordDepth();
    } else {
      setLoc(locs[t.to]);
      place(t);
    }
  }

  // Fades out, runs fn at the darkest moment, then fades back in.
  function transition(fn) {
    if (transitioning) return;
    transitioning = true;
    const t0 = performance.now(), half = 225;
    let swapped = false;
    (function step(now) {
      const t = now - t0;
      if (t < half) fade = t / half;
      else {
        if (!swapped) { swapped = true; fn(); }
        fade = Math.max(0, 1 - (t - half) / half);
      }
      if (t < half * 2) requestAnimationFrame(step);
      else { fade = 0; transitioning = false; checkAdjacent(); }
    })(performance.now());
  }

  function changeFloor(delta) {
    if (transitioning) return;
    const ni = fi + delta;
    if (ni < 0) {
      return transition(() => {
        goTo({ to: 'woods', x: 10, y: 3, dir: 'down' });
        log('You climb out of the Goblin Outpost into the Whispering Woods.');
        HUD.toast(`📍 ${F.name}`);
        if (window.Save) window.Save.auto();
      });
    }
    if (ni >= STATIC_FLOORS && !dragonSlain()) return log('The stairs are sealed by dragon-fire wards. Slay the Young Red Dragon to pass.');
    transition(() => {
      ensureFloor(ni);
      fi = ni;
      setLoc(floors[fi]);
      const stairs = find(F.map, delta > 0 ? T.UP : T.DOWN);
      place(openNeighbour(F.map, stairs.x, stairs.y));
      log(`${delta > 0 ? 'You descend to' : 'You climb back up to'} Floor ${F.depth}: ${F.name}.`);
      HUD.toast(`Floor ${F.depth}: ${F.name}`);
      if (F.depth === 2 && stats.slain === 0 && window.Ach) window.Ach.unlock('pacifist');
      recordDepth();
      if (window.Save) window.Save.auto();
    });
  }

  // Endless Mode records: deepest floor and best score, kept apart from run saves.
  function recordDepth() {
    if (F.depth <= STATIC_FLOORS) return;
    let rec = { deepest: 0, best: 0 };
    try { rec = { ...rec, ...JSON.parse(localStorage.getItem(ENDLESS_KEY) || '{}') }; } catch (e) { /* defaults */ }
    const score = F.depth * 100 + stats.slain * 10 + stats.gold;
    if (window.Ach) { window.Ach.recordRun(F.depth, score); if (F.depth >= 7) window.Ach.unlock('abyss'); }
    const deeper = F.depth > rec.deepest;
    if (deeper) rec.deepest = F.depth;
    if (score > rec.best) rec.best = score;
    try { localStorage.setItem(ENDLESS_KEY, JSON.stringify(rec)); } catch (e) { /* storage unavailable */ }
    if (deeper) log(`Deepest floor reached: ${rec.deepest}. High score: ${rec.best}.`);
  }

  // ---- helpers ----
  const canAct = () => started && !p.moving && !window.Combat.active && !window.DnD.locked() && !transitioning;
  const facing = () => ({ x: p.x + DIRS[p.dir][0], y: p.y + DIRS[p.dir][1] });
  const pupAt = (x, y) => F.id === 'woods' && window.Companions && !window.Companions.pupFreed && x === PUP.x && y === PUP.y;

  async function rescuePup() {
    const C = window.Companions;
    if (C.id) return log('A stray Dire Wolf Pup whimpers. You already travel with a companion; ask the Tavern Keeper to part ways first.');
    log('A Dire Wolf Pup is tangled in a hunter\'s snare, eyes wide and wary.');
    const r = await check('Animal Handling (WIS)', hero.mods.WIS, 10);
    if (!r.ok) return log('The pup snarls and shies away. Try again.');
    C.freePup();
    C.set('pup');
    if (window.Sfx) window.Sfx.playHeal();
    log('You free the Dire Wolf Pup. It licks your hand and follows you!');
    HUD.toast('🐺 Dire Wolf Pup joined you!');
    if (window.Save) window.Save.auto();
  }

  async function harvestMoon(x, y) {
    const r = await check('Nature (WIS)', hero.mods.WIS, 10);
    const n = r.ok ? 2 : 1;
    moons.delete(key(x, y));
    hero.add('Blue Moonpetal', n);
    if (window.Sfx) window.Sfx.playLoot();
    log(`You gather ${n} Blue Moonpetal.`);
    HUD.render();
  }
  const tileAt = (x, y) => F.map[y]?.[x];
  const key = (x, y) => `${x},${y}`;

  // d6 check (DCs are scaled to the d6 range: Easy 4, Medium 6, Hard 8); returns { ok, total }.
  async function check(label, mod, dc, extra = 0, extraLabel = '', canInspire = true) {
    const ins = (canInspire ? hero.takeInspire() : 0) + (window.Companions ? window.Companions.takeBuff() : 0);
    if (ins) log(`Inspiration/companion boost: +${ins} to this check.`);
    const dc6 = window.DnD.d6dc(dc);
    const r = await window.DnD.roll6({ label, mod: mod + extra + ins, dc: dc6, lucky: hero.lucky });
    const total = r.roll + mod + extra + ins;
    const ok = total >= dc6;
    log(`${label}: ${r.text} ${fmtMod(mod)}${extra ? ` ${fmtMod(extra)} ${extraLabel}` : ''}${ins ? ` +${ins} (Inspiration)` : ''} = ${total} vs DC ${dc6} — ${ok ? 'success' : 'failure'}.`);
    return { ok, total };
  }

  function die() {
    hero.hp = hero.maxHp;
    if (F.kind === 'dungeon') {
      log('You collapse... and wake at the start of the floor, fully healed.');
      place(F.start);
    } else {
      log('You collapse... and wake by the fountain in Oakhaven, fully healed.');
      goTo({ to: 'town', ...locs.town.spawn });
    }
    HUD.render();
  }

  // Returns true if the hero died from the damage.
  function hurt(n, why) {
    hero.damage(n);
    HUD.render();
    log(`You take ${n} ${why} damage. HP ${hero.hp}/${hero.maxHp}.`);
    if (hero.hp <= 0) { die(); return true; }
    return false;
  }

  function drinkPotion() {
    if (hero.count(POTION) < 1) return log('You have no Potions of Healing.');
    if (hero.hp >= hero.maxHp) return log('You are already at full HP.');
    stats.turns++;
    hero.remove(POTION);
    if (window.Sfx) window.Sfx.playHeal();
    const d = rollDice(4, 2);
    const before = hero.hp;
    hero.heal(d.total + 2);
    log(`Potion: 2d4 (${d.rolls.join('+')}) +2 = ${d.total + 2}. HP ${before} → ${hero.hp}.`);
    HUD.render();
  }

  // Endless floors pay a little extra gold per depth.
  function withDepthGold(loot) {
    if (F.kind === 'dungeon') loot.gold += scaleOf(F.depth).gold;
    return loot;
  }

  function slay(x, y) {
    const type = monsterType(tileAt(x, y));
    const foe = window.Combat.ENEMIES[type];
    F.map[y][x] = T.FLOOR;
    delete F.monsters[key(x, y)];
    stats.slain++;
    log(`The ${foe.name} is slain!`);
    HUD.gainXp(foe.xp, foe.name);
    window.Items.grantLoot(withDepthGold(window.Items.rollLoot(foe.loot)), foe.name);
    window.Town.onKill(type);
    if (window.Ach && type === 'goblin') window.Ach.unlock('firstBlood');
    if (foe.boss) { if (window.Ach) window.Ach.unlock('dragonslayer'); victory(); }
  }

  function victory() {
    if (window.Sfx) window.Sfx.playLevelUp();
    document.body.classList.add('ended');
    $('v-turns').textContent = stats.turns;
    $('v-gold').textContent = stats.gold;
    $('v-slain').textContent = stats.slain;
    $('victory').hidden = false;
  }

  function startCombat(x, y) {
    const k = key(x, y);
    const type = monsterType(tileAt(x, y));
    p.moving = null;
    window.Combat.start({
      type, hp: F.monsters[k], scale: type === 'goblin' ? scaleOf(F.depth) : null,
      onEnd(result, foeHp) {
        if (result === 'won') slay(x, y);
        else {
          F.monsters[k] = foeHp;
          if (result === 'fled') { fledKey = k; log('You back away from the fight.'); }
          if (result === 'lost') die();
        }
        HUD.render();
        if (window.Save) window.Save.auto();
      },
    });
  }

  // Classic random encounter when stepping through tall grass.
  function wildEncounter() {
    const roll = Math.random();
    let type = roll < 0.4 ? 'wolf' : roll < 0.75 ? 'bandit' : 'goblin';
    if (isNight() && Math.random() < 0.3) type = Math.random() < 0.5 ? 'direwolf' : 'wisp';
    const foe = window.Combat.ENEMIES[type];
    p.moving = null;
    log(`The tall grass rustles... ${type === 'direwolf' || type === 'wisp' ? 'a nocturnal' : 'a wild'} ${foe.name} appears!`);
    encCooldown = 5;
    window.Combat.start({
      type,
      onEnd(result) {
        if (result === 'won') {
          stats.slain++;
          log(`The ${foe.name} is slain!`);
          HUD.gainXp(foe.xp, foe.name);
          window.Items.grantLoot(window.Items.rollLoot(foe.loot), foe.name);
          window.Town.onKill(type);
          if (window.Ach && type === 'goblin') window.Ach.unlock('firstBlood');
        } else if (result === 'fled') log('You slip away through the grass.');
        else if (result === 'lost') die();
        HUD.render();
        if (window.Save) window.Save.auto();
      },
    });
  }

  // Combat starts when stepping next to a monster (unless we just fled from it).
  function checkAdjacent() {
    if (!canAct()) return;
    let near = null;
    for (const [dx, dy] of Object.values(DIRS)) {
      const x = p.x + dx, y = p.y + dy;
      if (isMonster(tileAt(x, y))) {
        if (key(x, y) === fledKey) near = near || 'fled';
        else return startCombat(x, y);
      }
    }
    if (!near) fledKey = null;
  }

  // ---- movement ----
  function tryMove(dir) {
    if (!canAct()) return;
    p.dir = dir;
    const [dx, dy] = DIRS[dir];
    const nx = p.x + dx, ny = p.y + dy;
    const v = tileAt(nx, ny);
    if (v === undefined || !WALKABLE.has(v) || pupAt(nx, ny)) { if (window.Sfx) window.Sfx.playBump(); return; }
    const w = F.warps && F.warps[key(nx, ny)];
    if (w && w.needs === 'dragon' && !dragonSlain()) { log(w.msg); if (window.Sfx) window.Sfx.playBump(); return; }
    if (window.Sfx) window.Sfx.playStep();
    p.moving = { fx: p.x, fy: p.y, t0: performance.now() };
    comp.fx = comp.x; comp.fy = comp.y; comp.x = p.x; comp.y = p.y;
    if (comp.x !== comp.fx || comp.y !== comp.fy) comp.dir = comp.x > comp.fx ? 'right' : comp.x < comp.fx ? 'left' : comp.y > comp.fy ? 'down' : 'up';
    p.x = nx; p.y = ny;
  }

  function useWarp(w) {
    transition(() => {
      goTo(w);
      log(`You arrive at ${F.name}${F.kind === 'dungeon' ? ` (Floor ${F.depth})` : ''}.`);
      HUD.toast(`📍 ${F.name}`);
      if (window.Save) window.Save.auto();
    });
  }

  function arrive() {
    stats.turns++;
    const v = tileAt(p.x, p.y);
    const w = F.warps && F.warps[key(p.x, p.y)];
    if (w) return useWarp(w);
    if (F.kind === 'outdoor') {
      const before = phaseOf();
      clock++;
      const after = phaseOf();
      if (after !== before) {
        const msg = { Dusk: '🌇 Dusk falls over the land.', Night: '🌙 Night falls. Lanterns glow, and nocturnal creatures stir.', Dawn: '🌅 Dawn breaks.', Day: '☀️ A new day begins.' }[after];
        log(msg); HUD.toast(msg);
        syncMoons();
      }
    }
    if (encCooldown > 0) encCooldown--;
    if (v === T.TALL && F.encounters && encCooldown === 0 && Math.random() < 0.14) return wildEncounter();
    if (v === T.TRAP) return springTrap();
    if (v === T.DOWN) return changeFloor(1);
    if (v === T.UP) return changeFloor(-1);
    checkAdjacent();
  }

  async function springTrap() {
    F.map[p.y][p.x] = T.SPRUNG;
    if (F.spotted && F.spotted.has(key(p.x, p.y))) {
      log('Keen Senses: you carefully step over the spotted trap and disarm it.');
      HUD.gainXp(25, 'disarmed a trap');
      return checkAdjacent();
    }
    log('You step on a hidden pressure plate!');
    const r = await check('DEX save', hero.mods.DEX, 12, hero.perception, hero.perception ? '(Perception)' : '', false);
    if (r.ok) { log('You leap clear of the spikes!'); HUD.gainXp(25, 'avoided a trap'); }
    else {
      const d = rollDice(4, 2);
      log(`Spikes! 2d4 (${d.rolls.join('+')}).`);
      if (hurt(d.total, 'piercing')) return;
    }
    checkAdjacent();
  }

  // ---- interaction ----
  async function interact() {
    if (!canAct()) return;
    const { x, y } = facing();
    const v = tileAt(x, y);
    stats.turns++;
    if (pupAt(x, y)) return rescuePup();
    if (F.id === 'woods' && moons.has(key(x, y))) return harvestMoon(x, y);
    if (v === T.DOOR) {
      if (hero.count(KEY) > 0) {
        hero.remove(KEY);
        F.map[y][x] = T.FLOOR;
        log('You unlock the door with your Dungeon Key. No roll needed!');
        HUD.render();
      } else {
        const bonus = hero.lockpickBonus;
        const r = await check('Lockpick (DEX)', hero.mods.DEX, 13, bonus, '(Rogue)');
        if (window.Ach) window.Ach.lockpick(r.ok);
        if (r.ok) { F.map[y][x] = T.FLOOR; log('Click! The door swings open.'); }
        else log('The lock holds. Try again.');
      }
    } else if (v === T.CHEST) {
      const r = await check('Investigation (INT)', hero.mods.INT, 10);
      if (r.ok) { log('You disarm the needle trap.'); HUD.gainXp(25, 'disarmed a trap'); }
      else {
        const d = rollDice(4, 1);
        log(`A needle jabs you! 1d4 (${d.total}).`);
        if (hurt(d.total, 'piercing')) return;
      }
      F.map[y][x] = T.OPEN;
      log('The chest creaks open.');
      window.Items.grantLoot(withDepthGold(window.Items.rollLoot('chest')), 'Chest');
    } else if (v === T.OPEN) log('The chest is empty.');
    else if (v === T.FIRE) rest();
    else if (v === T.DOWN) changeFloor(1);
    else if (v === T.UP) changeFloor(-1);
    else if (isMonster(v)) startCombat(x, y);
    else if (NPC_TILES[v]) window.Town.talk(NPC_TILES[v]);
    else if (F.signs && F.signs[key(x, y)]) { log(F.signs[key(x, y)]); HUD.toast(F.signs[key(x, y)], 4200); }
    else if (v === T.FOUNTAIN) log('Clear water bubbles in the town fountain. Town Portal Scrolls bring you back here.');
    else if (v === T.WALL) log('A solid wall.');
    else if (v === T.WATER) log('Deep water. You cannot swim across.');
    else if (v === T.TREE) log('A thick tree trunk.');
    else if (v === T.TABLE || v === T.DISPLAY) log('Goods on display. Talk to the shopkeeper behind the counter.');
    else log('Nothing there.');
  }

  // Shared by campfires and the tavern bed.
  function fullRest() {
    hero.hp = hero.maxHp;
    hero.refreshUses();
    hero.inspire = false;
    HUD.render();
  }

  function innRest() {
    fullRest();
    clock = 0;
    syncMoons();
    if (window.Sfx) window.Sfx.playHeal();
    log('You sleep in a warm bed at the Rusty Tankard. HP, spell slots and class abilities fully restored. No monsters stir.');
    if (window.Save) window.Save.auto();
  }

  function rest() {
    fullRest();
    log('You rest by the campfire. HP, spell slots and class abilities fully restored.');
    const spots = [];
    F.map.forEach((row, y) => row.forEach((v, x) => {
      if (v === T.FLOOR && Math.abs(x - p.x) + Math.abs(y - p.y) >= 4) spots.push([x, y]);
    }));
    if (spots.length) {
      const [x, y] = spots[Math.floor(Math.random() * spots.length)];
      F.map[y][x] = T.GOBLIN;
      F.monsters[key(x, y)] = goblinHp(F.depth);
      log('Something stirs in the dark... a Goblin has appeared on this floor.');
    }
    if (window.Save) window.Save.auto();
  }

  function townPortal() {
    if (hero.count(PORTAL_SCROLL) < 1) return;
    if (F.id === 'town') return log('You are already in Oakhaven Town.');
    hero.remove(PORTAL_SCROLL);
    HUD.render();
    if (window.Sfx) window.Sfx.playSpell();
    log('You read the Town Portal Scroll. A shimmering gate whisks you to the Oakhaven fountain!');
    transition(() => {
      goTo({ to: 'town', ...locs.town.spawn });
      HUD.toast('📍 Oakhaven Town');
      if (window.Save) window.Save.auto();
    });
  }

  // ---- spells on the grid ----
  function castGrid(name) {
    if (name === 'Cure Wounds') {
      if (hero.hp >= hero.maxHp) return log('You are already at full HP.');
      if (!window.Spells.spend(name)) return log('No spell slots left.');
      stats.turns++;
      const d = rollDice(8, 1);
      const before = hero.hp;
      hero.heal(d.total + hero.spellMod);
      log(`Cure Wounds: 1d8 (${d.total}) ${fmtMod(hero.spellMod)}. HP ${before} → ${hero.hp}.`);
      HUD.render();
    } else if (name === 'Fire Bolt') {
      rangedAttack({ name: 'Fire Bolt', range: 4, bonus: hero.mods.INT + hero.levelBonus, count: 1, die: 10, dmgBonus: 0, dmgType: 'fire' });
    } else if (name === 'Eldritch Blast') {
      rangedAttack({ name: 'Eldritch Blast', range: 4, bonus: hero.mods.CHA + hero.levelBonus, count: 1, die: 10, dmgBonus: 0, dmgType: 'force', push: true });
    }
  }

  // Ranged attack down the facing line at the first creature or obstacle within `range`.
  async function rangedAttack(o) {
    const [dx, dy] = DIRS[p.dir];
    for (let i = 1; i <= o.range; i++) {
      const x = p.x + dx * i, y = p.y + dy * i;
      const v = tileAt(x, y);
      if (v === undefined) break;
      if (isMonster(v)) {
        stats.turns++;
        if (v === T.BOSS) return log('The dragon is too mighty to snipe from afar — fight it up close.');
        const foe = window.Combat.ENEMIES.goblin;
        const ins = hero.takeInspire();
        if (ins) log(`Bardic Inspiration! +1d6 (${ins}) to this roll.`);
        const r = await window.DnD.roll6({ label: `${o.name} (${i} tiles)`, mod: o.bonus + ins, ac: foe.ac, lucky: hero.lucky });
        const head = `${o.name} (${i} tiles): ${r.text}${ins ? ` +${ins} (Inspiration)` : ''}`;
        if (!window.DnD.fumbles(r.roll)) {
          const n = o.count * (r.crit ? 2 : 1);
          const d = rollDice(o.die, n);
          const raw = d.total + o.dmgBonus;
          const dmg = window.DnD.reduce(raw, foe.ac);
          const k = key(x, y);
          F.monsters[k] -= dmg;
          if (window.Sfx) window.Sfx.playAttack();
          log(`${head} — ${r.crit ? 'CRITICAL HIT! ' : 'hit! '}${n}d${o.die}${o.dmgBonus ? fmtMod(o.dmgBonus) : ''} (${d.rolls.join('+')}) → ${dmg} ${o.dmgType}.`);
          if (F.monsters[k] <= 0) slay(x, y);
          else if (o.push) pushBack(x, y, dx, dy);
        } else { if (window.Sfx) window.Sfx.playMiss(); log(`${head} — Critical Miss!`); }
        return;
      }
      if (v !== T.FLOOR && v !== T.TRAP && v !== T.SPRUNG) break;
    }
    log(`Your ${o.name} finds no enemy within ${o.range} tiles ahead.`);
  }

  // Knocks a monster one tile away from the shooter if that tile is open floor.
  function pushBack(x, y, dx, dy) {
    const nx = x + dx, ny = y + dy;
    if (tileAt(nx, ny) !== T.FLOOR) return log('The blast slams the enemy into an obstacle — it cannot be pushed.');
    const k = key(x, y), nk = key(nx, ny);
    F.map[ny][nx] = F.map[y][x];
    F.map[y][x] = T.FLOOR;
    F.monsters[nk] = F.monsters[k];
    delete F.monsters[k];
    log('The enemy is pushed back one tile!');
  }

  // ---- class abilities on the grid ----
  function gridAbility(id) {
    if (!canAct()) return;
    const left = hero.uses[id] ?? 0;
    if (id === 'inspire') {
      if (hero.inspire) return log('You are already inspired.');
      if (left < 1) return log('No Bardic Inspiration left until you rest.');
      hero.uses.inspire--;
      hero.inspire = true;
      log('You strum a lute riff! Your next attack roll or skill check gets +1d6.');
    } else if (id === 'lay') {
      if (left < 1) return log('Lay on Hands is spent until you rest.');
      if (hero.hp >= hero.maxHp) return log('You are already at full HP.');
      stats.turns++;
      hero.uses.lay--;
      const n = 5 * hero.level, before = hero.hp;
      hero.heal(n);
      log(`Lay on Hands: 5 × level ${hero.level} = ${n}. HP ${before} → ${hero.hp}.`);
    } else if (id === 'shoot') {
      const w = hero.weaponInfo;
      if (!w.ranged) return log('Equip a ranged weapon (like your Longbow) to shoot.');
      rangedAttack({ name: w.name, range: 5, bonus: hero.attackBonus, count: 1, die: w.die, dmgBonus: hero.damageBonus, dmgType: w.dmgType });
    } else if (id === 'blast') castGrid('Eldritch Blast');
    HUD.render();
  }


  // ---- fog of war ----
  function lineClear(x0, y0, x1, y1) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    while (x !== x1 || y !== y1) {
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
      if (x === x1 && y === y1) break;
      const v = tileAt(x, y);
      if (v === T.WALL || v === T.DOOR) return false;
    }
    return true;
  }

  function updateFog() {
    if (!F.fog) return;
    const cx = Math.round(p.rx), cy = Math.round(p.ry);
    const r = hero.viewRadius;
    vis.fill(0);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy > r * r + r) continue;
        if (!lineClear(cx, cy, x, y)) continue;
        vis[y * SIZE + x] = 1;
        F.seen[y * SIZE + x] = 1;
        if (hero.senses && started && Math.abs(dx) <= hero.senses && Math.abs(dy) <= hero.senses && tileAt(x, y) === T.TRAP) {
          F.spotted = F.spotted || new Set();
          if (!F.spotted.has(key(x, y))) { F.spotted.add(key(x, y)); log('Keen Senses: you spot a hidden trap!'); }
        }
      }
    }
  }

  // ---- drawing ----
  const COLORS = { floor: '#4a4358', floor2: '#433d50', wall: '#1d1a26', wallTop: '#2c2838' };

  function glyph(ch, x, y, size = 22) {
    ctx.font = `${Math.round(size * TILE / 32)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x * TILE + TILE / 2, y * TILE + TILE / 2 + 1);
  }

  const NPC_LOOKS = {
    keeper: { skinColor: '#e0ac69', hairStyle: 'Short', hairColor: '#8a8a8a', outfitColor: '#a33' },
    bard: { skinColor: '#c68642', hairStyle: 'Ponytail', hairColor: '#b5651d', outfitColor: '#7b3fa0' },
    smith: { skinColor: '#8d5524', hairStyle: 'Bald', hairColor: '#222222', outfitColor: '#555555' },
    alch: { skinColor: '#f1c27d', hairStyle: 'Hooded', hairColor: '#2e8b57', outfitColor: '#2e8b57' },
  };

  const OUT = {
    [T.GRASS]: ['#4f9a3c', '#489135'], [T.PATH]: ['#b9a88a', '#b0a082'], [T.DIRT]: ['#8a6a43', '#82633e'],
    [T.WATER]: ['#2f6fb5', '#2a67aa'], [T.TREE]: ['#3d8a30', '#3d8a30'], [T.ROOF]: ['#a0422f', '#943b2a'],
    [T.BWALL]: ['#8b6a43', '#8b6a43'], [T.FOUNTAIN]: ['#b9a88a', '#b9a88a'], [T.TALL]: ['#3f8a2c', '#3f8a2c'],
    [T.BRIDGE]: ['#8b6a43', '#7d5e3a'], [T.SIGN]: ['#4f9a3c', '#489135'], [T.GATE]: ['#b9a88a', '#b9a88a'],
    [T.CAVE]: ['#4a4358', '#4a4358'], [T.PORTAL]: ['#4a4358', '#4a4358'], [T.WOOD]: ['#a4763f', '#9a6f3a'],
    [T.TABLE]: ['#7a5230', '#7a5230'], [T.DISPLAY]: ['#7a5230', '#7a5230'], [T.EXIT]: ['#a33', '#a33'],
    [T.RUG]: ['#8a2f3f', '#822a3a'],
  };
  const OUT_GLYPH = {
    [T.TREE]: ['🌲', 24], [T.FOUNTAIN]: ['⛲', 24], [T.TALL]: ['🌿', 18], [T.SIGN]: ['🪧', 20],
    [T.GATE]: ['🚪', 20], [T.CAVE]: ['🕳️', 24], [T.PORTAL]: ['🌀', 24], [T.TABLE]: ['🍺', 16],
    [T.EXIT]: ['🚪', 16], [T.CHEST]: ['🧰', 22], [T.OPEN]: ['📭', 22], [T.FIRE]: ['🔥', 22],
  };

  function drawArea(x, y, v) {
    const c = OUT[v] || (F.kind === 'outdoor' ? OUT[T.GRASS] : OUT[T.WOOD]);
    ctx.fillStyle = (x + y) % 2 ? c[0] : c[1];
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (v === T.WALL) { ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x * TILE, y * TILE, TILE, TILE); ctx.fillStyle = '#7d5a37'; ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4); }
    if (v === T.WATER) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x * TILE + TILE * .2, y * TILE + TILE * .4, TILE * .5, 2); }
    if (v === T.ENTRY) { ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x * TILE, y * TILE, TILE, TILE); glyph('🚪', x, y, 22); return; }
    if (v === T.BRIDGE) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x * TILE, y * TILE + TILE / 3, TILE, 2); ctx.fillRect(x * TILE, y * TILE + 2 * TILE / 3, TILE, 2); }
    if (v === T.DISPLAY) { const g = (F.glyphs || ['⚔️']); glyph(g[(x + y) % g.length], x, y, 18); return; }
    const g = OUT_GLYPH[v];
    if (g) glyph(g[0], x, y, g[1]);
    const npc = NPC_TILES[v];
    if (npc) {
      const keyN = npc === 'board' ? null : npc;
      if (keyN) window.Sprite.drawPlayerSprite(ctx, x * TILE, y * TILE, TILE, NPC_LOOKS[keyN], 'down');
      else glyph('📋', x, y, 22);
      const bob = Math.sin(performance.now() / 250) * 2;
      ctx.fillStyle = '#ffd24a';
      ctx.font = `bold ${Math.round(14 * TILE / 32)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', x * TILE + TILE / 2, y * TILE + 4 + bob);
    }
  }

  function drawTile(x, y, v, visible) {
    if (F.kind !== 'dungeon') return drawArea(x, y, v);
    if (v === T.WALL) {
      ctx.fillStyle = COLORS.wall;
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.fillStyle = COLORS.wallTop;
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      return;
    }
    ctx.fillStyle = (x + y) % 2 ? COLORS.floor : COLORS.floor2;
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    if (v === T.SPRUNG) { ctx.fillStyle = 'rgba(180,60,60,.5)'; ctx.fillRect(x * TILE + TILE / 4, y * TILE + TILE / 4, TILE / 2, TILE / 2); }
    else if (v === T.TRAP && F.spotted && F.spotted.has(key(x, y))) glyph('⚠️', x, y, 18);
    else if (v === T.DOOR) glyph('🚪', x, y);
    else if (v === T.CHEST) glyph('🧰', x, y);
    else if (v === T.OPEN) glyph('📭', x, y);
    else if (v === T.FIRE) glyph('🔥', x, y);
    else if (v === T.DOWN) glyph('⬇️', x, y);
    else if (v === T.UP) glyph('⬆️', x, y);
    else if (visible && v === T.GOBLIN) glyph('👺', x, y);
    else if (visible && v === T.BOSS) glyph('🐉', x, y, 28);
  }

  function glow(cx, cy, r, rgb, a) {
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Tint plus lit windows and lanterns in town once the sun is low.
  function drawDaylight() {
    const [r, g, b, a] = tintNow();
    if (a > 0) {
      ctx.fillStyle = `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (F.id !== 'town') return;
    const lit = Math.max(0, Math.min(1, (a - 0.12) / 0.2));
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const v = F.map[y][x];
        const cx = x * TILE + TILE / 2, cy = y * TILE + TILE / 2;
        if (v === T.BWALL && (x * 7 + y * 3) % 3 === 0) {
          ctx.fillStyle = lit ? `rgba(255,214,102,${0.4 + 0.6 * lit})` : 'rgba(40,60,90,0.7)';
          ctx.fillRect(cx - TILE * 0.18, cy - TILE * 0.18, TILE * 0.36, TILE * 0.36);
          if (lit) glow(cx, cy, TILE * 1.1, '255,200,90', 0.45 * lit);
        } else if (v === T.PATH && (x * 3 + y * 5) % 7 === 0) {
          ctx.fillStyle = '#3a2f26'; ctx.fillRect(cx - 1, cy - TILE * 0.05, 2, TILE * 0.4);
          ctx.fillStyle = lit ? '#ffd966' : '#b8964a'; ctx.fillRect(cx - TILE * 0.12, cy - TILE * 0.22, TILE * 0.24, TILE * 0.22);
          if (lit) glow(cx, cy - TILE * 0.1, TILE * 1.5, '255,196,80', 0.55 * lit);
        }
      }
    }
  }

  function draw() {
    updateFog();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        if (F.fog && !F.seen[i]) { ctx.fillStyle = '#000000'; ctx.fillRect(x * TILE, y * TILE, TILE, TILE); continue; }
        drawTile(x, y, F.map[y][x], !!vis[i]);
        if (F.fog && !vis[i]) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x * TILE, y * TILE, TILE, TILE); }
      }
    }
    const now = performance.now();
    if (F.id === 'woods') {
      for (const k of moons) {
        const [mx, my] = k.split(',').map(Number);
        const cx = mx * TILE + TILE / 2, cy = my * TILE + TILE / 2;
        const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, TILE * 0.8);
        g.addColorStop(0, `rgba(120,220,255,${0.55 + 0.2 * Math.sin(now / 300)})`);
        g.addColorStop(1, 'rgba(120,220,255,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - TILE, cy - TILE, TILE * 2, TILE * 2);
        ctx.fillStyle = '#e8fbff'; glyph('🌸', mx, my, 16);
      }
      if (window.Companions && !window.Companions.pupFreed) window.Companions.drawSprite(ctx, PUP.x * TILE, PUP.y * TILE, TILE, 'pup', 'down');
    }
    if (window.Companions && window.Companions.id) {
      const t = p.moving ? Math.min(1, (now - p.moving.t0) / MOVE_MS) : 1;
      const cx = (comp.fx + (comp.x - comp.fx) * t) * TILE, cy = (comp.fy + (comp.y - comp.fy) * t) * TILE;
      window.Companions.drawSprite(ctx, cx, cy, TILE, window.Companions.id, comp.dir);
    }
    const px = p.rx * TILE, py = p.ry * TILE;
    window.Sprite.drawPlayerSprite(ctx, px, py, TILE, hero.appearance, p.dir);
    if (F.kind === 'outdoor') drawDaylight();
    if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }

  // ---- input ----
  const held = [];
  const keyDirs = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const hold = (d) => { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); held.push(d); };
  const release = (d) => { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); };

  window.addEventListener('keydown', (e) => {
    if (!started || window.Combat.active || window.DnD.locked() || e.target.tagName === 'INPUT') return;
    if (keyDirs[e.code]) { e.preventDefault(); hold(keyDirs[e.code]); if (!e.repeat) tryMove(keyDirs[e.code]); }
    else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) interact(); }
    else if (e.code === 'KeyI' || e.code === 'KeyB') { if (!e.repeat) openBag(); }
    else if (e.code === 'KeyP') { if (!e.repeat) usePotion(); }
    else if (e.code === 'KeyC') { if (!e.repeat) openSpells(); }
    else if (e.code === 'KeyQ') {
      const a = (window.DnD.CLASSES[hero.class].abilities || []).find((x) => x.modes.includes('grid'));
      if (a && !e.repeat) gridAbility(a.id);
    }
  });
  window.addEventListener('keyup', (e) => { if (keyDirs[e.code]) release(keyDirs[e.code]); });
  window.addEventListener('blur', () => { held.length = 0; });

  // Touch fires immediately; the click handler is ignored right after a touch.
  let lastTouch = 0;
  function bind(el, onDown, onUp) {
    el.addEventListener('touchstart', (e) => { e.preventDefault(); lastTouch = Date.now(); onDown(); }, { passive: false });
    const up = (e) => { e.preventDefault(); if (onUp) onUp(); };
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
    el.addEventListener('click', () => { if (Date.now() - lastTouch > 500) onDown(); });
  }

  document.querySelectorAll('.dbtn').forEach((b) => {
    const d = b.dataset.dir;
    const stop = (e) => { e.preventDefault(); release(d); };
    b.addEventListener('touchstart', (e) => { e.preventDefault(); lastTouch = Date.now(); hold(d); tryMove(d); }, { passive: false });
    b.addEventListener('touchend', stop, { passive: false });
    b.addEventListener('touchcancel', stop, { passive: false });
    b.addEventListener('mousedown', () => { if (Date.now() - lastTouch > 500) { hold(d); tryMove(d); } });
    b.addEventListener('mouseup', () => release(d));
    b.addEventListener('mouseleave', () => release(d));
    // click with detail 0 = keyboard/assistive activation
    b.addEventListener('click', (e) => { if (e.detail === 0) tryMove(d); });
  });

  function openBag() { if (canAct()) window.Bag.open('grid', (n) => { if (n === POTION) drinkPotion(); else if (n === PORTAL_SCROLL) townPortal(); }); }
  function openSpells() { if (canAct() && hero.spells.length) window.Spells.open('grid', castGrid); }
  function usePotion() { if (canAct()) drinkPotion(); }
  bind($('interact'), interact);
  bind($('btn-potion'), usePotion);
  bind($('btn-bag'), openBag);
  bind($('btn-spells'), openSpells);
  {
    const box = $('class-btns');
    const fire = (e) => { const b = e.target.closest('button[data-ab]'); if (b) gridAbility(b.dataset.ab); };
    box.addEventListener('touchstart', (e) => { if (e.target.closest('button[data-ab]')) { e.preventDefault(); lastTouch = Date.now(); fire(e); } }, { passive: false });
    box.addEventListener('click', (e) => { if (Date.now() - lastTouch > 500) fire(e); });
  }

  // Block page scrolling/zooming gestures except inside scrollable panels.
  document.addEventListener('touchmove', (e) => {
    if (!e.target.closest('#bag-list, #bag-panel, #sb-panel, #cr-panel, #log, #cb-log, #cb-panel, #opts-panel, #talk-panel, #talk-list')) e.preventDefault();
  }, { passive: false });

  $('v-again').addEventListener('click', () => location.reload());

  // ---- main loop ----
  function frame(now) {
    if (p.moving) {
      const t = Math.min(1, (now - p.moving.t0) / MOVE_MS);
      p.rx = p.moving.fx + (p.x - p.moving.fx) * t;
      p.ry = p.moving.fy + (p.y - p.moving.fy) * t;
      if (t >= 1) { p.rx = p.x; p.ry = p.y; p.moving = null; arrive(); }
    } else if (held.length && canAct()) tryMove(held[held.length - 1]);
    draw();
    requestAnimationFrame(frame);
  }

  window.addEventListener('adventure-start', () => {
    started = true;
    clock = 0;
    window.Companions.setState(null);
    setLoc(locs.town);
    place(locs.town.spawn);
    if (!hero.count(PORTAL_SCROLL)) hero.add(PORTAL_SCROLL);
    hero.gold += 25;
    log(`${hero.name} the ${hero.race} ${hero.class} arrives in Oakhaven Town. Move: arrows/WASD. Action: Space. Bag: I. Potion: P. Spells: C.`);
    log('Visit the Rusty Tankard, the smithy and the alchemist, then leave by the East Gate for the Whispering Woods.');
    HUD.render();
  });

  $('v-abyss').addEventListener('click', () => {
    $('victory').hidden = true;
    document.body.classList.remove('ended');
    transition(() => {
      goTo({ to: 'floor', floor: STATIC_FLOORS });
      log(`You descend into the Abyssal Depths: Floor ${F.depth}.`);
      if (window.Save) window.Save.auto();
    });
  });
  $('v-town').addEventListener('click', () => {
    $('victory').hidden = true;
    document.body.classList.remove('ended');
    transition(() => {
      goTo({ to: 'town', ...locs.town.spawn });
      if (window.Save) window.Save.auto();
    });
  });

  window.Game = {
    get started() { return started; },
    get where() { return F.kind === 'dungeon' ? 'dungeon' : F.id; },
    get music() { return music(); },
    floorCount: floors.length,
    innRest,
    areaIds: Object.keys(locs),
    areaName: (id) => (locs[id] ? locs[id].name : ''),
    areaMap: (id) => areaDefaults[id],
    isWalkable: (v) => WALKABLE.has(v),
    refreshCompanion() { comp.x = comp.fx = p.x; comp.y = comp.fy = p.y; },
    get clock() { return clock; },
    snapshot() {
      const areas = {};
      for (const id of Object.keys(locs)) if (locs[id].encounters) areas[id] = locs[id].map.map((r) => [...r]);
      return {
        where: F.kind === 'dungeon' ? 'dungeon' : F.id,
        fi,
        pos: { x: p.x, y: p.y, dir: p.dir },
        floors: floors.map((f) => ({ map: f.map.map((r) => [...r]), monsters: { ...f.monsters }, seen: Array.from(f.seen) })),
        areas,
        stats: { ...stats },
        clock,
      };
    },
    restore(s) {
      s.floors.forEach((sf, i) => {
        if (i >= STATIC_FLOORS) ensureFloor(i);
        floors[i].map = sf.map;
        floors[i].monsters = sf.monsters;
        floors[i].seen = Uint8Array.from(sf.seen);
        const up = find(sf.map, T.UP);
        if (up) floors[i].start = openNeighbour(sf.map, up.x, up.y);
      });
      floors.length = Math.max(STATIC_FLOORS, s.floors.length);
      for (const id of Object.keys(s.areas || {})) if (locs[id]) locs[id].map = s.areas[id];
      fi = s.fi;
      clock = Number.isInteger(s.clock) ? s.clock : 0;
      Object.assign(stats, s.stats);
      const where = s.where && locs[s.where] ? s.where : 'dungeon';
      setLoc(where === 'dungeon' ? floors[fi] : locs[where]);
      place(s.pos);
      held.length = 0;
      fade = 0;
      transitioning = false;
      started = true;
      HUD.render();
    },
  };

  setLoc(locs.town);
  place(locs.town.spawn);
  requestAnimationFrame(frame);
})();
