(() => {
  const KEY = 'dnd_rpg_save_v1';
  const PREFIX = 'DNDRPG1:';
  const D = window.DnD, HUD = window.HUD, Game = window.Game;
  const { ITEMS } = window.Items;
  const hero = HUD.player;
  const $ = (id) => document.getElementById(id);
  const SIZE = 15;
  const DIRS = ['up', 'down', 'left', 'right'];
  const WALKABLE = [0, 4, 10, 7, 8];
  const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;

  function snapshot() {
    return {
      v: 1,
      savedAt: Date.now(),
      player: {
        name: hero.name, race: hero.race, class: hero.class, level: hero.level, xp: hero.xp, gold: hero.gold,
        hp: hero.hp, maxHp: hero.maxHp, ac: hero.ac, hitDie: hero.hitDie, hpPerLevel: hero.hpPerLevel, speed: hero.speed,
        abilities: { ...hero.abilities }, slots: { ...hero.slots }, spells: [...hero.spells], castStat: hero.castStat,
        lockpickBonus: hero.lockpickBonus, perception: hero.perception, lucky: hero.lucky, darkvision: hero.darkvision,
        socialBonus: hero.socialBonus, senses: hero.senses, uses: { ...hero.uses }, pactFights: hero.pactFights,
        equipment: { ...hero.equipment }, inventory: { ...hero.inventory },         appearance: { ...hero.appearance },
      },
      ...Game.snapshot(),
      town: window.Town.state(),
      companion: window.Companions.state(),
    };
  }

  // Validates untrusted save data (localStorage or an imported code). Returns a cleaned copy or null.
  function clean(d) {
    try {
      if (!d || d.v !== 1 || !d.player) return null;
      const p = d.player;
      if (!D.RACES[p.race] || !D.CLASSES[p.class]) return null;
      const abilities = {};
      for (const a of D.ABILITIES) {
        if (!int(p.abilities && p.abilities[a], 1, 30)) return null;
        abilities[a] = p.abilities[a];
      }
      if (!int(p.level, 1, D.XP_TO_LEVEL.length + 1) || !int(p.xp, 0, 1e6) || !int(p.gold, 0, 1e9)) return null;
      if (!int(p.maxHp, 1, 999) || !int(p.hp, 0, 999)) return null;
      if (!int(p.hitDie, 4, 12) || !int(p.hpPerLevel, 0, 5) || !int(p.speed, 0, 120)) return null;
      if (!int(p.lockpickBonus, 0, 10) || !int(p.perception, 0, 10)) return null;
      if (!p.slots || !int(p.slots.max, 0, 20) || !int(p.slots.cur, 0, p.slots.max)) return null;
      if (p.castStat !== null && !D.ABILITIES.includes(p.castStat)) return null;
      const spells = Array.isArray(p.spells) ? p.spells.filter((s) => window.Spells.SPELLS[s]) : [];
      // Ability charges: missing (older saves) or invalid values default to full.
      const uses = {};
      for (const a of D.CLASSES[p.class].abilities || []) {
        if (!a.uses) continue;
        const v = p.uses && p.uses[a.id];
        uses[a.id] = int(v, 0, a.uses) ? v : a.uses;
      }
      const equipment = { weapon: null, shield: null, armor: null, accessory: null };
      for (const slot of Object.keys(equipment)) {
        const n = p.equipment && p.equipment[slot];
        if (n != null) {
          if (!ITEMS[n] || ITEMS[n].type !== slot) return null;
          equipment[slot] = n;
        }
      }
      const inventory = {};
      for (const [n, c] of Object.entries(p.inventory || {})) {
        if (!ITEMS[n] || !int(c, 1, 999)) return null;
        inventory[n] = c;
      }
      const total = Game.floorCount;
      if (!Array.isArray(d.floors) || d.floors.length < total || d.floors.length > 200) return null;
      if (!int(d.fi, 0, d.floors.length - 1)) return null;
      const grid = (m, size, max) => {
        if (!Array.isArray(m) || m.length !== size) throw new Error('map');
        return m.map((row) => {
          if (!Array.isArray(row) || row.length !== size || !row.every((v) => int(v, 0, max))) throw new Error('row');
          return [...row];
        });
      };
      const floors = d.floors.map((f) => {
        if (!f) throw new Error('floor');
        const map = grid(f.map, SIZE, 11);
        if (!Array.isArray(f.seen) || f.seen.length !== SIZE * SIZE) throw new Error('seen');
        const monsters = {};
        for (const [k, hp] of Object.entries(f.monsters || {})) if (/^\d+,\d+$/.test(k) && int(hp, 1, 999)) monsters[k] = hp;
        return { map, monsters, seen: f.seen.map((v) => (v ? 1 : 0)) };
      });
      // Older saves have no location: they were always inside the dungeon.
      const where = d.where === undefined ? 'dungeon' : d.where;
      const areas = {};
      for (const id of Game.areaIds) {
        const def = Game.areaMap(id);
        const sv = d.areas && d.areas[id];
        if (sv) areas[id] = grid(sv, def.length, 60);
      }
      if (where !== 'dungeon' && !Game.areaIds.includes(where)) return null;
      const map = where === 'dungeon' ? floors[d.fi].map : areas[where] || Game.areaMap(where);
      const size = map.length;
      const pos = d.pos;
      if (!pos || !int(pos.x, 0, size - 1) || !int(pos.y, 0, size - 1) || !DIRS.includes(pos.dir)) return null;
      if (!Game.isWalkable(map[pos.y][pos.x])) return null;
      const town = window.Town.cleanState(d.town);
      const companion = window.Companions.cleanState(d.companion);
      const clock = int(d.clock, 0, 1e9) ? d.clock : 0;
      const s = d.stats || {};
      const stats = { turns: int(s.turns, 0, 1e9) ? s.turns : 0, gold: int(s.gold, 0, 1e9) ? s.gold : 0, slain: int(s.slain, 0, 1e6) ? s.slain : 0 };
      return {
        v: 1, fi: d.fi, where, pos: { x: pos.x, y: pos.y, dir: pos.dir }, floors, areas, stats, town, companion, clock,
        player: {
          name: String(p.name || 'Adventurer').slice(0, 16), race: p.race, class: p.class, level: p.level, xp: p.xp, gold: p.gold,
          hp: Math.min(p.hp, p.maxHp), maxHp: p.maxHp, hitDie: p.hitDie, hpPerLevel: p.hpPerLevel, speed: p.speed,
          abilities, slots: { cur: p.slots.cur, max: p.slots.max }, spells, castStat: p.castStat,
          lockpickBonus: p.lockpickBonus, perception: p.perception, lucky: !!p.lucky, darkvision: !!p.darkvision,
          socialBonus: int(p.socialBonus, 0, 10) ? p.socialBonus : 0, senses: int(p.senses, 0, 10) ? p.senses : 0,
          uses, pactFights: int(p.pactFights, 0, 1) ? p.pactFights : 0,
          equipment, inventory, appearance: window.Sprite.sanitize(p.appearance),
        },
      };
    } catch (e) {
      return null;
    }
  }

  function readStored() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? clean(JSON.parse(raw)) : null;
    } catch (e) {
      return null;
    }
  }

  // ---- saved toast ----
  let toastTimer = 0;
  function savedToast(msg) {
    const el = $('save-toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
  }

  function save(quiet) {
    if (!Game.started) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(snapshot()));
      savedToast('💾 Game Saved');
      return true;
    } catch (e) {
      if (!quiet) HUD.log('Could not save: browser storage is unavailable.');
      savedToast('⚠ Save failed');
      return false;
    }
  }

  // Autosave is coalesced so a level-up and combat end in the same moment save once.
  let autoTimer = 0;
  function auto() {
    if (!Game.started) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => save(true), 80);
  }

  function apply(data) {
    Object.assign(hero, data.player, { tempAc: 0, inspire: false, rage: 0, smite: false });
    window.Companions.setState(data.companion);
    Game.restore(data);
    window.Town.setState(data.town);
    $('creation').hidden = true;
    document.body.classList.remove('creating');
    closeOptions();
    HUD.log(`Welcome back, ${hero.name}! Save loaded.`);
    HUD.render();
  }

  function load() {
    const data = readStored();
    if (!data) return false;
    apply(data);
    return true;
  }

  // ---- export / import ----
  function encode() {
    return PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(snapshot()))));
  }
  function decode(text) {
    try {
      const t = text.replace(/\s+/g, '');
      if (!t.startsWith(PREFIX)) return null;
      return clean(JSON.parse(decodeURIComponent(escape(atob(t.slice(PREFIX.length))))));
    } catch (e) {
      return null;
    }
  }

  // ---- options modal ----
  const opts = $('opts');
  let fromTitle = false;
  const msg = (t, bad) => { $('opt-msg').textContent = t; $('opt-msg').classList.toggle('bad', !!bad); };

  function openOptions(title) {
    if (!title && (!Game.started || window.Combat.active || window.DnD.locked())) return;
    fromTitle = !!title;
    $('opt-save').hidden = fromTitle;
    $('opt-export').hidden = fromTitle;
    $('opt-new').hidden = fromTitle;
    $('opt-confirm').hidden = true;
    $('opt-code').value = '';
    msg(fromTitle ? 'Paste a save code below and tap Import.' : '');
    opts.hidden = false;
    document.body.classList.add('modal');
  }
  function closeOptions() {
    opts.hidden = true;
    document.body.classList.remove('modal');
  }

  $('btn-opts').addEventListener('click', () => openOptions(false));
  $('cr-import').addEventListener('click', () => openOptions(true));
  $('opt-close').addEventListener('click', closeOptions);
  opts.addEventListener('click', (e) => { if (e.target === opts) closeOptions(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !opts.hidden) closeOptions(); });

  $('opt-save').addEventListener('click', () => {
    const ok = save();
    msg(ok ? 'Game saved.' : 'Save failed.', !ok);
  });
  $('opt-export').addEventListener('click', async () => {
    const code = encode();
    $('opt-code').value = code;
    try {
      await navigator.clipboard.writeText(code);
      msg('Save code copied to the clipboard. Paste it on your other device.');
    } catch (e) {
      $('opt-code').focus();
      $('opt-code').select();
      msg('Copy the code from the box below.');
    }
  });
  $('opt-import').addEventListener('click', () => {
    const data = decode($('opt-code').value);
    if (!data) return msg('That save code is not valid.', true);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* still load it for this session */ }
    apply(data);
  });
  $('opt-new').addEventListener('click', () => { $('opt-confirm').hidden = false; });
  $('opt-cancel').addEventListener('click', () => { $('opt-confirm').hidden = true; });
  $('opt-wipe').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ }
    location.reload();
  });

  // ---- title screen ----
  const cont = $('cr-continue');
  const stored = readStored();
  if (stored) {
    const p = stored.player;
    cont.hidden = false;
    cont.innerHTML = `<b>▶ Continue Saved Run</b><span>${p.name} · ${p.race} ${p.class} · Level ${p.level} · ${stored.where === 'dungeon' ? `Floor ${stored.fi + 1}` : Game.areaName(stored.where)}</span>`;
    cont.addEventListener('click', () => { if (!load()) cont.hidden = true; });
  }

  window.Save = { save, load, auto, KEY };
})();
