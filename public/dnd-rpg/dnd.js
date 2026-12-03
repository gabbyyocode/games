(() => {
  const ITEMS = window.Items.ITEMS;

  // Rolls `count` dice with `sides` sides. Returns { total, rolls }.
  function rollDice(sides, count = 1) {
    sides = Math.floor(sides);
    count = Math.floor(count);
    if (!(sides >= 2) || !(count >= 1)) throw new RangeError('rollDice needs sides >= 2 and count >= 1');
    const rolls = [];
    for (let i = 0; i < count; i++) rolls.push(1 + Math.floor(Math.random() * sides));
    return { total: rolls.reduce((a, b) => a + b, 0), rolls };
  }

  // D&D 5e ability modifier: floor((score - 10) / 2)
  function abilityMod(score) {
    return Math.floor((score - 10) / 2);
  }

  const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
  // XP needed to leave level N is XP_TO_LEVEL[N - 1]; the cap is level 2.
  const XP_TO_LEVEL = [300];

  const RACES = {
    Human: {
      icon: '🧑',
      bonus: { STR: 1, DEX: 1, CON: 1, INT: 1, WIS: 1, CHA: 1 },
      perks: '+1 to all six abilities.',
    },
    Elf: {
      icon: '🧝',
      bonus: { DEX: 2, INT: 1 },
      perception: 2, darkvision: true,
      perks: '+2 DEX, +1 INT. +2 Perception (+2 on trap saves). Darkvision: sees 4 tiles in the dark.',
    },
    Dwarf: {
      icon: '🧔',
      bonus: { CON: 2, STR: 1 },
      hpPerLevel: 1, darkvision: true,
      perks: '+2 CON, +1 STR. +1 max HP per level. Darkvision: sees 4 tiles in the dark.',
    },
    Halfling: {
      icon: '🧒',
      bonus: { DEX: 2, CHA: 1 },
      lucky: true,
      perks: '+2 DEX, +1 CHA. Lucky: rerolls natural 1s on d6 rolls.',
    },
  };

  // Class abilities. modes: where the button appears; uses: charges per rest (omit = unlimited).
  const AB = {
    inspire: { id: 'inspire', icon: '🎵', label: 'Inspire', uses: 2, modes: ['grid', 'combat'], desc: 'Bardic Inspiration: +1d6 on your next attack roll or skill check. 2 per rest.' },
    smite:   { id: 'smite', icon: '⚡', label: 'Smite', modes: ['combat'], desc: 'Divine Smite: your next melee hit spends a slot for +2d8 radiant.' },
    lay:     { id: 'lay', icon: '🙏', label: 'Lay on Hands', uses: 1, modes: ['grid', 'combat'], desc: 'Heal 5 × level HP. Once per rest.' },
    rage:    { id: 'rage', icon: '😡', label: 'Rage', uses: 2, modes: ['combat'], desc: '3 turns: half physical damage taken, +2 melee damage. 2 per rest.' },
    shoot:   { id: 'shoot', icon: '🏹', label: 'Shoot', modes: ['grid'], desc: 'Fire your Longbow at a foe up to 5 tiles ahead.' },
    mark:    { id: 'mark', icon: '🎯', label: "Hunter's Mark", modes: ['combat'], desc: "Cast Hunter's Mark (1 slot): +1d6 on weapon hits." },
    blast:   { id: 'blast', icon: '💥', label: 'Eldritch Blast', modes: ['grid', 'combat'], desc: 'Force bolt (d6 + CHA, 1d10). Grid range 4; hits push foes back 1 tile.' },
  };

  const CLASSES = {
    Fighter: {
      icon: '⚔️', hp: 12, hitDie: 10,
      gear: { weapon: 'Longsword', armor: 'Chainmail', shield: 'Wooden Shield' },
      spells: [], slots: 0, castStat: null, lockpick: 0,
      suggested: ['STR', 'CON', 'DEX', 'WIS', 'INT', 'CHA'],
      play: 'Sturdy front-liner. Hits hard and takes hits.',
    },
    Rogue: {
      icon: '🗡️', hp: 10, hitDie: 8,
      gear: { weapon: 'Shortsword', armor: 'Leather Armor', shield: null },
      spells: [], slots: 0, castStat: null, lockpick: 2,
      suggested: ['DEX', 'CON', 'INT', 'WIS', 'CHA', 'STR'],
      play: 'Nimble. +2 to lockpicking doors.',
    },
    Wizard: {
      icon: '🧙', hp: 8, hitDie: 6,
      gear: { weapon: 'Quarterstaff', armor: 'Robes', shield: null },
      spells: ['Fire Bolt', 'Magic Missile', 'Shield', 'Cure Wounds'], slots: 2, castStat: 'INT', lockpick: 0,
      suggested: ['INT', 'DEX', 'CON', 'WIS', 'CHA', 'STR'],
      play: 'Fragile glass cannon. Fire Bolt, Magic Missile, Shield. 2 spell slots.',
    },
    Cleric: {
      icon: '✝️', hp: 10, hitDie: 8,
      gear: { weapon: 'Mace', armor: 'Chainmail', shield: 'Wooden Shield' },
      spells: ['Sacred Flame', 'Cure Wounds'], slots: 2, castStat: 'WIS', lockpick: 0,
      suggested: ['WIS', 'STR', 'CON', 'DEX', 'CHA', 'INT'],
      play: 'Healer-fighter. Sacred Flame and Cure Wounds. 2 spell slots.',
    },
    Bard: {
      icon: '🎻', hp: 9, hitDie: 8,
      gear: { weapon: 'Rapier', armor: 'Leather Armor', shield: null },
      spells: ['Vicious Mockery', 'Cure Wounds'], slots: 2, castStat: 'CHA', lockpick: 0, social: 2,
      abilities: [AB.inspire],
      suggested: ['CHA', 'DEX', 'CON', 'WIS', 'INT', 'STR'],
      play: 'Support caster. Vicious Mockery, Cure Wounds, Bardic Inspiration, +2 Persuasion/Intimidation.',
    },
    Paladin: {
      icon: '🛡️', hp: 12, hitDie: 10,
      gear: { weapon: 'Warhammer', armor: 'Chainmail', shield: 'Wooden Shield' },
      spells: [], slots: 2, castStat: 'CHA', lockpick: 0,
      abilities: [AB.smite, AB.lay],
      suggested: ['STR', 'CHA', 'CON', 'WIS', 'DEX', 'INT'],
      play: 'Holy tank. Divine Smite (+2d8, uses a slot) and Lay on Hands. 2 slots.',
    },
    Barbarian: {
      icon: '🪓', hp: 14, hitDie: 12, unarmored: true,
      gear: { weapon: 'Greataxe', armor: null, shield: null },
      spells: [], slots: 0, castStat: null, lockpick: 0,
      abilities: [AB.rage],
      suggested: ['STR', 'CON', 'DEX', 'WIS', 'CHA', 'INT'],
      play: 'Berserker. AC 10 + DEX + CON. Rage: half physical damage, +2 melee damage.',
    },
    Ranger: {
      icon: '🏹', hp: 11, hitDie: 10,
      gear: { weapon: 'Longbow', armor: 'Studded Leather', shield: null },
      spells: ["Hunter's Mark"], slots: 2, castStat: 'WIS', lockpick: 0, senses: 2,
      abilities: [AB.shoot, AB.mark],
      suggested: ['DEX', 'WIS', 'CON', 'STR', 'INT', 'CHA'],
      play: "Sharpshooter. Arrows up to 5 tiles, spots traps within 2 tiles, Hunter's Mark (2 slots).",
    },
    Warlock: {
      icon: '👁️', hp: 9, hitDie: 8, pact: true,
      gear: { weapon: 'Dagger', armor: 'Leather Armor', shield: null },
      spells: ['Eldritch Blast'], slots: 1, castStat: 'CHA', lockpick: 0,
      abilities: [AB.blast],
      suggested: ['CHA', 'DEX', 'CON', 'WIS', 'INT', 'STR'],
      play: 'Pact caster. Eldritch Blast pushes foes back. 1 Pact slot refills every 2 fights.',
    },
  };

  function suggestedScores(className) {
    const order = CLASSES[className].suggested;
    const scores = {};
    order.forEach((a, i) => { scores[a] = STANDARD_ARRAY[i]; });
    return scores;
  }

  // AC from armor (+ DEX where allowed) and shield; unarmored is 10 + DEX.
  function armorClass(eq, abilities, unarmored) {
    const dex = abilityMod(abilities.DEX);
    const armor = eq.armor && ITEMS[eq.armor];
    let ac = 10 + dex;
    if (armor) ac = armor.base + (armor.dex ? Math.min(dex, armor.maxDex ?? Infinity) : 0);
    else if (unarmored) ac += abilityMod(abilities.CON);
    if (eq.shield) ac += ITEMS[eq.shield].ac;
    if (eq.accessory) ac += ITEMS[eq.accessory].ac || 0;
    return ac;
  }

  // Finesse weapons use the better of STR/DEX; `stat` weapons use that ability; the rest use STR.
  function weaponInfo(eq, abilities) {
    const str = abilityMod(abilities.STR), dex = abilityMod(abilities.DEX);
    const w = eq.weapon && ITEMS[eq.weapon];
    if (!w) return { name: 'Unarmed Strike', die: 0, count: 0, mod: str, hit: 0, bonusDmg: 0, dmgType: 'bludgeoning', ranged: false };
    return {
      name: eq.weapon, die: w.die, count: w.count || 1, mod: w.stat === 'DEX' ? dex : w.finesse ? Math.max(str, dex) : str,
      hit: w.hit || 0, bonusDmg: w.bonus || 0, dmgType: w.dmgType, ranged: !!w.ranged,
      extraDie: w.extraDie || 0, extraType: w.extraType || '',
    };
  }

  function createCharacter() {
    const c = {
      name: '', race: 'Human', class: 'Fighter', level: 1, xp: 0, gold: 0,
      maxHp: 12, hp: 12, tempAc: 0, speed: 30, hitDie: 10, hpPerLevel: 0,
      abilities: {},
      equipment: { weapon: null, shield: null, armor: null, accessory: null },
      inventory: {},
      appearance: { ...window.Sprite.DEFAULT },
      spells: [], slots: { cur: 0, max: 0 }, castStat: null,
      lockpickBonus: 0, perception: 0, lucky: false, darkvision: false,
      socialBonus: 0, senses: 0, uses: {}, pactFights: 0, inspire: false, rage: 0, smite: false,

      // Class-ability charges. Max comes from the class definition.
      maxUses(id) { const a = (CLASSES[this.class].abilities || []).find((x) => x.id === id); return a && a.uses ? a.uses : 0; },
      refreshUses() {
        this.uses = {};
        for (const a of CLASSES[this.class].abilities || []) if (a.uses) this.uses[a.id] = a.uses;
        this.slots.cur = this.slots.max;
        this.pactFights = 0;
      },
      // Consumes Bardic Inspiration, returning the d6 rolled (0 if none pending).
      takeInspire() {
        if (!this.inspire) return 0;
        this.inspire = false;
        return rollDice(6, 1).total;
      },
      get unarmored() { return !!CLASSES[this.class].unarmored; },
      get pact() { return !!CLASSES[this.class].pact; },

      count(name) { return this.inventory[name] || 0; },
      add(name, n = 1) { this.inventory[name] = this.count(name) + n; },
      remove(name, n = 1) {
        const left = this.count(name) - n;
        if (left > 0) this.inventory[name] = left; else delete this.inventory[name];
      },

      get ac() { return armorClass(this.equipment, this.abilities, this.unarmored) + this.tempAc; },
      // Modifiers are computed from current scores so they stay in sync.
      get mods() {
        const m = {};
        for (const a of ABILITIES) m[a] = abilityMod(this.abilities[a]);
        return m;
      },
      get proficiencyBonus() { return 2 + Math.floor((this.level - 1) / 4); },
      get levelBonus() { return this.level - 1; },
      get viewRadius() { return this.darkvision ? 4 : 3; },
      get spellMod() { return this.castStat ? this.mods[this.castStat] : 0; },
      get spellDC() { return 8 + this.proficiencyBonus + this.spellMod + this.levelBonus; },
      get weaponInfo() { return weaponInfo(this.equipment, this.abilities); },
      get attackBonus() { const w = this.weaponInfo; return this.proficiencyBonus + w.mod + w.hit + this.levelBonus; },
      get damageBonus() { const w = this.weaponInfo; return w.mod + w.bonusDmg; },
      get twoHanded() { const w = ITEMS[this.equipment.weapon]; return !!(w && w.twoHanded); },
      get trapBonus() { const a = this.equipment.accessory && ITEMS[this.equipment.accessory]; return a && a.trap ? a.trap : 0; },

      // Automatic d6 (used for enemy rolls and saves); Halflings reroll a 1 once. Returns { roll, text }.
      rollD6() {
        const first = rollDice(6, 1).total;
        if (this.lucky && first === 1) {
          const second = rollDice(6, 1).total;
          return { roll: second, text: `d6 (1→${second})` };
        }
        return { roll: first, text: `d6 (${first})` };
      },
      damage(n) { this.hp = Math.max(0, this.hp - n); },
      heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); },

      equip(name) {
        const item = ITEMS[name];
        if (!item || this.count(name) < 1) return { ok: false, msg: `You don't have a ${name}.` };
        const slot = { weapon: 'weapon', armor: 'armor', shield: 'shield', accessory: 'accessory' }[item.type];
        if (!slot) return { ok: false, msg: `${name} can't be equipped.` };
        if (item.str && this.abilities.STR < item.str) return { ok: false, msg: `${name} requires STR ${item.str}.` };
        if (slot === 'shield' && this.twoHanded) return { ok: false, msg: `You can't use a shield with a two-handed ${this.equipment.weapon}.` };
        this.remove(name);
        const old = this.equipment[slot];
        if (old) this.add(old);
        this.equipment[slot] = name;
        let msg = `You equip the ${name}.`;
        if (slot === 'weapon' && item.twoHanded && this.equipment.shield) {
          const shield = this.equipment.shield;
          this.add(shield);
          this.equipment.shield = null;
          msg += ` Your ${shield} is stowed (two-handed).`;
        }
        return { ok: true, msg };
      },
      unequip(slot) {
        const name = this.equipment[slot];
        if (!name) return { ok: false, msg: 'Nothing equipped there.' };
        this.add(name);
        this.equipment[slot] = null;
        return { ok: true, msg: `You unequip the ${name}.` };
      },

      // Adds XP and levels up when a threshold is crossed. Returns true if leveled.
      addXp(n) {
        this.xp += n;
        let leveled = false;
        while (XP_TO_LEVEL[this.level - 1] !== undefined && this.xp >= XP_TO_LEVEL[this.level - 1]) {
          this.level++;
          const gain = Math.max(1, Math.floor(this.hitDie / 2) + 1 + this.mods.CON) + this.hpPerLevel;
          this.maxHp += gain;
          this.hp += gain;
          leveled = true;
        }
        return leveled;
      },

      // build: { name, race, cls, scores } where scores are base (pre-racial) values.
      init(build) {
        const race = RACES[build.race], cls = CLASSES[build.cls];
        this.name = build.name || 'Adventurer';
        this.race = build.race;
        this.class = build.cls;
        this.level = 1;
        this.xp = 0;
        this.gold = 0;
        for (const a of ABILITIES) this.abilities[a] = build.scores[a] + (race.bonus[a] || 0);
        this.hitDie = cls.hitDie;
        this.hpPerLevel = race.hpPerLevel || 0;
        this.maxHp = cls.hp + this.hpPerLevel * this.level;
        this.hp = this.maxHp;
        this.tempAc = 0;
        this.equipment = { weapon: cls.gear.weapon, armor: cls.gear.armor, shield: cls.gear.shield, accessory: null };
        this.inventory = {};
        this.appearance = window.Sprite.sanitize(build.appearance);
        this.spells = [...cls.spells];
        this.castStat = cls.castStat;
        this.slots = { cur: cls.slots, max: cls.slots };
        this.lockpickBonus = cls.lockpick;
        this.socialBonus = cls.social || 0;
        this.senses = cls.senses || 0;
        this.inspire = false; this.rage = 0; this.smite = false;
        this.refreshUses();
        this.perception = race.perception || 0;
        this.darkvision = !!race.darkvision;
        this.lucky = !!race.lucky;
      },
    };
    c.init({ name: 'Adventurer', race: 'Human', cls: 'Fighter', scores: suggestedScores('Fighter') });
    return c;
  }

  const fmtMod = (m) => (m >= 0 ? '+' : '') + m;

  // True while a full-screen modal (creation, spellbook, bag, victory) owns the input.
  const locked = () => ['creating', 'modal', 'ended'].some((c) => document.body.classList.contains(c));

  window.DnD = {
    rollDice, abilityMod, createCharacter, fmtMod, locked, armorClass, weaponInfo,
    ABILITIES, STANDARD_ARRAY, XP_TO_LEVEL, RACES, CLASSES, suggestedScores,
  };
})();
