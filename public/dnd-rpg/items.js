(() => {
  const ITEMS = {
    // Weapons
    'Longsword':        { type: 'weapon', die: 8, dmgType: 'slashing', desc: '1d8 slashing.' },
    'Shortsword':       { type: 'weapon', die: 6, finesse: true, dmgType: 'piercing', desc: '1d6 piercing, finesse (uses the better of STR/DEX).' },
    'Quarterstaff':     { type: 'weapon', die: 6, dmgType: 'bludgeoning', desc: '1d6 bludgeoning.' },
    'Mace':             { type: 'weapon', die: 6, dmgType: 'bludgeoning', desc: '1d6 bludgeoning.' },
    'Rusty Shortsword': { type: 'weapon', die: 6, finesse: true, dmgType: 'piercing', desc: '1d6 piercing, finesse (uses the better of STR/DEX).' },
    'Greataxe':         { type: 'weapon', die: 6, count: 2, twoHanded: true, dmgType: 'slashing', desc: '2d6 slashing. Two-handed: cannot be used with a shield.' },
    '+1 Longsword':     { type: 'weapon', die: 8, bonus: 1, hit: 1, dmgType: 'slashing', desc: '1d8+1 slashing, +1 to hit.' },
    'Rapier':           { type: 'weapon', die: 8, stat: 'DEX', dmgType: 'piercing', desc: '1d8 piercing, uses DEX.' },
    'Warhammer':        { type: 'weapon', die: 8, dmgType: 'bludgeoning', desc: '1d8 bludgeoning.' },
    'Longbow':          { type: 'weapon', die: 8, stat: 'DEX', ranged: true, dmgType: 'piercing', desc: '1d8 piercing, ranged, uses DEX.' },
    'Dagger':           { type: 'weapon', die: 4, stat: 'DEX', dmgType: 'piercing', desc: '1d4 piercing, uses DEX.' },
    // Boss weapons
    'Venomfang Dagger':      { type: 'weapon', die: 6, stat: 'DEX', bonus: 2, extraDie: 4, extraType: 'poison', dmgType: 'piercing', desc: '1d6+2 piercing plus 1d4 poison, uses DEX. Grimfang\'s fang.' },
    'Minotaur Greataxe':     { type: 'weapon', die: 6, count: 2, bonus: 2, hit: 1, twoHanded: true, dmgType: 'slashing', desc: '2d6+2 slashing, +1 to hit. Two-handed. Krag\'s axe.' },
    'Dragonfire Greatsword': { type: 'weapon', die: 6, count: 2, bonus: 1, twoHanded: true, extraDie: 4, extraType: 'fire', dmgType: 'slashing', desc: '2d6+1 slashing plus 1d4 fire. Two-handed. Forged in Ignis\'s flame.' },
    'Staff of Flames':       { type: 'weapon', die: 8, finesse: true, bonus: 1, extraDie: 4, extraType: 'fire', dmgType: 'bludgeoning', desc: '1d8+1 bludgeoning plus 1d4 fire (better of STR/DEX). Ignis\'s ember.' },
    // Armor
    'Robes':             { type: 'armor', base: 10, dex: true, desc: 'AC 10 + DEX.' },
    'Leather Armor':    { type: 'armor', base: 11, dex: true, desc: 'AC 11 + DEX.' },
    'Studded Leather':  { type: 'armor', base: 12, dex: true, desc: 'AC 12 + DEX.' },
    'Chain Shirt':      { type: 'armor', base: 13, dex: true, maxDex: 2, desc: 'AC 13 + DEX (max +2).' },
    'Chainmail':        { type: 'armor', base: 14, dex: false, desc: 'AC 14.' },
    'Plate Armor':      { type: 'armor', base: 18, dex: false, str: 15, desc: 'AC 18. Requires STR 15.' },
    // Shield
    'Wooden Shield':    { type: 'shield', ac: 2, desc: '+2 AC. Needs a free off-hand.' },
    // Consumables
    'Potion of Healing':  { type: 'consumable', desc: 'Heals 2d4+2 HP. Usable anywhere.' },
    'Scroll of Fireball': { type: 'consumable', desc: 'Combat only. 3d6 fire damage, no spell slot needed. Single use.' },
    'Dungeon Key':        { type: 'key', desc: 'Opens a locked door automatically, no roll needed.' },
    'Town Portal Scroll': { type: 'consumable', desc: 'Outside combat: teleports you to the fountain in Oakhaven Town. Single use.' },
    'Blue Moonpetal':     { type: 'material', desc: 'A night-blooming herb that glows faintly. Sells to the alchemist.' },
    'Mithral Shard':      { type: 'material', desc: 'A sliver of living silver. Dropped by dragons and bosses.' },
    'Dragon Scale':       { type: 'material', desc: 'A hard, warm scale from a slain dragon.' },
    'Shadowsilk Cloak':   { type: 'accessory', ac: 1, trap: 2, desc: 'Accessory. +1 AC and +2 on trap saves. Spun by Vaelith.' },
    'Spell Scroll of Lightning Bolt': { type: 'consumable', desc: 'Combat only. 4d6 lightning damage, no spell slot needed. Single use.' },
  };

  // [item, weight]
  const LOOT_TABLE = [
    ['Potion of Healing', 24], ['Scroll of Fireball', 10], ['Dungeon Key', 10],
    ['Rusty Shortsword', 9], ['Greataxe', 6], ['+1 Longsword', 4],
    ['Studded Leather', 8], ['Chain Shirt', 6], ['Plate Armor', 3], ['Wooden Shield', 8],
  ];

  // gold = count d die + bonus; items = base, plus one more with probability `extra`.
  const LOOT_KINDS = {
    chest:  { count: 2, die: 10, bonus: 10, base: 1, extra: 0.5 },
    goblin: { count: 1, die: 8,  bonus: 1,  base: 1, extra: 0.3 },
    boss:   { count: 4, die: 20, bonus: 20, base: 2, extra: 0.5 },
    wolf:   { count: 1, die: 4,  bonus: 0,  base: 0, extra: 0.25 },
    bandit: { count: 2, die: 6,  bonus: 2,  base: 0, extra: 0.6 },
  };

  function pickItem() {
    const total = LOOT_TABLE.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [name, w] of LOOT_TABLE) {
      if ((r -= w) < 0) return name;
    }
    return LOOT_TABLE[0][0];
  }

  function rollLoot(kind) {
    const k = LOOT_KINDS[kind];
    const gold = window.DnD.rollDice(k.die, k.count).total + k.bonus;
    const n = k.base + (Math.random() < k.extra ? 1 : 0);
    const items = [];
    for (let i = 0; i < n; i++) items.push(pickItem());
    return { gold, items };
  }

  // Adds loot to the player's bag and announces it with a popup and a log line.
  function grantLoot(loot, label) {
    const { player, stats, log, toast, render } = window.HUD;
    player.gold += loot.gold;
    stats.gold += loot.gold;
    loot.items.forEach((n) => player.add(n));
    const text = `${loot.gold} gold${loot.items.length ? ', ' + loot.items.join(', ') : ''}`;
    log(`Loot (${label}): ${text}.`);
    toast(`💰 ${label}: ${text}`);
    if (window.Sfx) window.Sfx.playLoot();
    render();
  }

  window.Items = { ITEMS, LOOT_TABLE, rollLoot, grantLoot };
})();
