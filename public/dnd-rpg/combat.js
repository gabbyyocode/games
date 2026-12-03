(() => {
  const { rollDice, fmtMod, abilityMod } = window.DnD;
  const { player: hero, log: hudLog, render: renderHud } = window.HUD;
  const $ = (id) => document.getElementById(id);
  const root = $('combat');
  const logEl = $('cb-log');
  const POTION = 'Potion of Healing';

  const ENEMIES = {
    goblin: { name: 'Goblin', maxHp: 7, ac: 15, atk: 4, dex: 2, wis: -1, dmg: { count: 1, die: 6, bonus: 2 }, xp: 50, loot: 'goblin', boss: false },
    dragon: { name: 'Young Red Dragon', maxHp: 40, ac: 15, atk: 5, dex: 0, wis: 1, dmg: { count: 1, die: 8, bonus: 3 }, xp: 200, loot: 'boss', boss: true },
    wolf: { name: 'Wolf', maxHp: 11, ac: 13, atk: 4, dex: 2, wis: 1, dmg: { count: 2, die: 4, bonus: 2 }, xp: 50, loot: 'wolf', boss: false },
    bandit: { name: 'Bandit', maxHp: 11, ac: 12, atk: 3, dex: 1, wis: 0, dmg: { count: 1, die: 6, bonus: 1 }, xp: 25, loot: 'bandit', boss: false },
    direwolf: { name: 'Dire Wolf', maxHp: 18, ac: 14, atk: 5, dex: 2, wis: 1, dmg: { count: 2, die: 6, bonus: 2 }, xp: 90, loot: 'wolf', boss: false },
    wisp: { name: 'Shadow Wisp', maxHp: 9, ac: 15, atk: 4, dex: 3, wis: 2, dmg: { count: 1, die: 8, bonus: 1 }, xp: 70, loot: 'goblin', boss: false },
  };
  const sfx = (n, d) => { if (window.Sfx) window.Sfx[n](d); };

  let st = null;
  const sum = (r) => r.rolls.join('+');

  function say(msg) {
    const line = document.createElement('div');
    line.textContent = msg;
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
    hudLog(msg);
  }

  function bar(fill, text, hp, max) {
    const pct = Math.max(0, (hp / max) * 100);
    $(fill).style.width = pct + '%';
    $(fill).style.background = pct > 50 ? '#3fae5a' : pct > 25 ? '#d4a017' : '#c0392b';
    $(text).textContent = `${Math.max(0, hp)}/${max}`;
  }

  function refresh() {
    bar('cb-foe-fill', 'cb-foe-text', st.hp, st.foe.maxHp);
    bar('cb-me-fill', 'cb-me-text', hero.hp, hero.maxHp);
    $('cb-me-name').textContent = hero.name;
    $('cb-me-ac').textContent = `AC ${hero.ac}`;
    $('cb-foe-name').textContent = st.foe.name;
    $('cb-foe-ac').textContent = `AC ${st.foe.ac}`;
    $('cb-slots').textContent = hero.slots.max ? `${hero.slots.cur}/${hero.slots.max}` : '';
    $('cb-potions').textContent = `×${hero.count(POTION)}`;
    $('cb-spells-btn').hidden = !hero.spells.length;
    $('cb-warn').hidden = !st.warn;
    renderAbilityButtons();
    renderHud();
  }

  function abilityStatus(a) {
    if (a.id === 'smite') return hero.smite ? 'ARMED' : '';
    if (a.id === 'rage' && hero.rage) return `${hero.rage} turns`;
    if (a.id === 'inspire' && hero.inspire) return 'ready';
    if (a.id === 'mark') return st.marked ? 'marked' : '';
    if (a.uses) return `${hero.uses[a.id] ?? 0}/${a.uses}`;
    return '';
  }

  function renderAbilityButtons() {
    root.querySelectorAll('#cb-actions .cb-ab').forEach((b) => b.remove());
    for (const a of window.DnD.CLASSES[hero.class].abilities || []) {
      if (!a.modes.includes('combat')) continue;
      const b = document.createElement('button');
      b.className = 'cb-ab';
      b.dataset.act = 'ab:' + a.id;
      b.title = a.desc;
      b.disabled = st.busy;
      const s = abilityStatus(a);
      b.innerHTML = `${a.icon} ${a.label}${s ? `<small>${s}</small>` : ''}`;
      $('cb-actions').appendChild(b);
    }
  }

  function setBusy(b) {
    st.busy = b;
    root.querySelectorAll('#cb-actions button').forEach((x) => { x.disabled = b; });
  }

  function end(result) {
    const { onEnd, hp } = st;
    hero.tempAc = 0;
    hero.rage = 0;
    hero.smite = false;
    if (hero.pact && ++hero.pactFights >= 2) {
      hero.pactFights = 0;
      if (hero.slots.cur < hero.slots.max) { hero.slots.cur = hero.slots.max; hudLog('Your Pact slot refills after two encounters.'); }
    }
    st = null;
    root.hidden = true;
    document.body.classList.remove('fighting');
    if (window.Game) sfx('setMusic', window.Game.music);
    renderHud();
    onEnd(result, hp);
  }

  // Enemy action; the boss breathes fire on every third turn.
  function enemyTurn() {
    if (!st) return;
    const f = st.foe;
    st.eTurns++;
    st.warn = false;
    if (f.boss && st.eTurns % 3 === 0) {
      const save = hero.rollD6();
      const total = save.roll + hero.mods.DEX;
      const dc = window.DnD.d6dc(13);
      const dmg = rollDice(6, 3);
      const saved = total >= dc;
      const n = saved ? Math.max(1, Math.floor(dmg.total / 2)) : dmg.total;
      say(`${f.name} unleashes FIRE BREATH! DEX save: ${save.text} ${fmtMod(hero.mods.DEX)} = ${total} vs DC ${dc}.`);
      hero.damage(n);
      say(`${saved ? 'You brace and take half: ' : 'Direct hit: '}3d6 (${sum(dmg)}) = ${n} fire damage.`);
    } else if (st.stagger) {
      st.stagger = false;
      st.staggered = true;
      say(`${f.name} stumbles back and spends its turn closing the distance.`);
    } else {
      let roll = rollDice(6, 1).total, note = '';
      if (st.disadv) {
        const r2 = rollDice(6, 1).total;
        note = ` (disadvantage: ${roll}, ${r2})`;
        roll = Math.min(roll, r2);
        st.disadv = false;
      }
      st.staggered = false;
      if (window.DnD.fumbles(roll)) say(`${f.name} attacks: d6 (1)${note} — Critical Miss!`);
      else {
        const crit = roll === 6;
        const d = rollDice(f.dmg.die, f.dmg.count * (crit ? 2 : 1));
        const raw = d.total + f.dmg.bonus;
        const cut = window.DnD.reduction(hero.ac);
        let dmg = window.DnD.reduce(raw, hero.ac);
        let half = '';
        if (hero.rage) { dmg = Math.max(1, Math.floor(dmg / 2)); half = ' (halved by Rage)'; }
        hero.damage(dmg);
        if (crit) sfx('playAttack');
        say(`${f.name} attacks: d6 (${roll})${note} — ${crit ? 'CRITICAL HIT! ' : 'hit! '}${f.dmg.count * (crit ? 2 : 1)}d${f.dmg.die}+${f.dmg.bonus} (${sum(d)}) = ${raw}${cut ? `, AC ${hero.ac} armor −${cut}` : ''} → ${dmg}${half}.`);
      }
    }
    if (hero.rage && --hero.rage === 0) say('Your Rage subsides.');
    if (hero.tempAc) { hero.tempAc = 0; say('Your Shield spell fades.'); }
    if (hero.hp <= 0) { refresh(); setBusy(true); say('You fall unconscious...'); return setTimeout(() => end('lost'), 900); }
    if (f.boss && (st.eTurns + 1) % 3 === 0) {
      st.warn = true;
      say(`${f.name} inhales deeply... Fire Breath is coming next turn!`);
    }
    refresh();
    setBusy(false);
  }

  // The active companion rolls its own d6 after each player action.
  function companionAct() {
    const C = window.Companions;
    const c = C && C.current();
    if (!c || !st || st.hp <= 0) return;
    const roll = rollDice(6, 1).total;
    const crit = roll === 6;
    const hurt = hero.hp < hero.maxHp;
    const strike = (verb, die, bonus) => {
      const d = rollDice(die, crit && c.id === 'pup' ? 2 : 1);
      const dmg = window.DnD.reduce(d.total + bonus, st.foe.ac);
      hitFoe(dmg);
      sfx('playAttack');
      say(`${c.icon} ${c.name} ${verb}: d6 (${roll}) — ${dmg} damage.`);
    };
    const heal = (die, bonus, verb) => {
      const d = rollDice(die, 1);
      const before = hero.hp;
      hero.heal(d.total + bonus);
      sfx('playHeal');
      say(`${c.icon} ${c.name} ${verb}: d6 (${roll}) — you recover ${hero.hp - before} HP.`);
    };
    const buff = (verb) => {
      C.setBuff(1);
      say(`${c.icon} ${c.name} ${verb}: d6 (${roll}) — your next d6 roll gets +1.`);
    };
    if (window.DnD.fumbles(roll)) return say(`${c.icon} ${c.name}: d6 (1) — ${c.id === 'pup' ? 'trips over its own paws' : c.id === 'pip' ? 'plays a sour note' : 'stumbles'}. No effect.`);
    if (c.id === 'pup') strike('bites', 4, 1);
    else if (c.id === 'pip') {
      if (roll <= 3) strike('jabs with a rapier', 6, 1);
      else if (roll <= 5) buff('plays an inspiring song');
      else if (hurt) heal('plays a healing tune', 4, 2); else buff('plays a rousing finale');
    } else if (roll <= 3) strike('swings a mace', 6, 1);
    else if (roll <= 5) { if (hurt) heal(4, 1, 'prays for healing'); else strike('smites', 6, 1); }
    else { if (hurt) heal(4, 1, 'casts Bless'); buff('blesses you'); }
  }

  function afterPlayer() {
    companionAct();
    refresh();
    if (st.hp <= 0) {
      say(`${st.foe.name} is defeated!`);
      setBusy(true);
      return setTimeout(() => end('won'), 900);
    }
    setBusy(true);
    setTimeout(enemyTurn, 800);
  }

  function hitFoe(n) { st.hp = Math.max(0, st.hp - n); }
  const turn = () => { window.HUD.stats.turns++; };

  function inspired() {
    const n = hero.takeInspire();
    if (n) say(`Bardic Inspiration! +1d6 (${n}) to this roll.`);
    const b = window.Companions ? window.Companions.takeBuff() : 0;
    if (b) say(`Your companion's boost: +${b} to this roll.`);
    return n + b;
  }
  const insTxt = (n) => (n ? ` +${n} (Inspiration)` : '');

  // Bonus damage from Rage, Hunter's Mark and Divine Smite on a weapon hit. Returns { dmg, notes }.
  function weaponExtras(w, crit) {
    let dmg = 0;
    const notes = [];
    if (hero.rage && !w.ranged) { dmg += 2; notes.push('+2 Rage'); }
    if (st.marked) {
      const m = rollDice(6, crit ? 2 : 1);
      dmg += m.total;
      notes.push(`+${m.total} Hunter's Mark (${crit ? '2d6' : '1d6'})`);
    }
    if (hero.smite && !w.ranged) {
      hero.smite = false;
      if (hero.slots.cur >= 1) {
        hero.slots.cur--;
        const s = rollDice(8, crit ? 4 : 2);
        dmg += s.total;
        notes.push(`+${s.total} Divine Smite (${crit ? '4d8' : '2d8'} radiant)`);
      } else notes.push('(Smite fizzles: no slots)');
    }
    return { dmg, notes };
  }

  async function attack() {
    turn();
    const w = hero.weaponInfo;
    const ins = inspired();
    const r = await window.DnD.roll6({ label: `Attack: ${w.name}`, mod: hero.attackBonus + ins, ac: st.foe.ac, lucky: hero.lucky });
    const head = `${w.name}: ${r.text}${insTxt(ins)}`;
    if (window.DnD.fumbles(r.roll)) { sfx('playMiss'); say(`${head} — Critical Miss!`); }
    else {
      sfx('playAttack');
      const crit = r.crit;
      const n = (w.count || 1) * (crit ? 2 : 1);
      const d = w.die ? rollDice(w.die, n) : { total: 1, rolls: [1] };
      const x = weaponExtras(w, crit);
      const raw = d.total + hero.damageBonus + x.dmg;
      const dmg = window.DnD.reduce(raw, st.foe.ac);
      const cut = window.DnD.reduction(st.foe.ac);
      hitFoe(dmg);
      say(`${head} — ${crit ? 'CRITICAL HIT! ' : 'hit! '}${sum(d)}${hero.damageBonus ? fmtMod(hero.damageBonus) : ''}${x.notes.length ? ' ' + x.notes.join(' ') : ''} = ${raw}${cut ? `, AC ${st.foe.ac} armor −${cut}` : ''} → ${dmg} ${w.dmgType}.`);
    }
    afterPlayer();
  }

  function drink() {
    if (hero.count(POTION) < 1) return say('You have no potions left.');
    if (hero.hp >= hero.maxHp) return say('You are already at full HP.');
    turn();
    sfx('playHeal');
    hero.remove(POTION);
    const d = rollDice(4, 2);
    const before = hero.hp;
    hero.heal(d.total + 2);
    say(`Potion: 2d4 (${sum(d)}) +2 = ${d.total + 2}. HP ${before} → ${hero.hp}.`);
    afterPlayer();
  }

  function fireball() {
    turn();
    sfx('playSpell');
    hero.remove('Scroll of Fireball');
    const d = rollDice(6, 3);
    hitFoe(d.total);
    say(`Scroll of Fireball! 3d6 (${sum(d)}) = ${d.total} fire damage. The scroll crumbles.`);
    afterPlayer();
  }

  function flee() {
    turn();
    const me = hero.rollD6();
    const foe = rollDice(6, 1).total;
    const a = me.roll + hero.mods.DEX, b = foe + st.foe.dex;
    say(`Flee (contested DEX): you ${me.text} ${fmtMod(hero.mods.DEX)} = ${a} vs ${st.foe.name} d6 (${foe}) ${fmtMod(st.foe.dex)} = ${b}.`);
    if (a > b) { say('You escape!'); setBusy(true); return setTimeout(() => end('fled'), 600); }
    say('You cannot get away!');
    afterPlayer();
  }

  // Ranged spell attack shared by Fire Bolt and Eldritch Blast. Resolves true on a hit.
  async function spellAttack(label, mod, dmgType) {
    const f = st.foe;
    const ins = inspired();
    const bonus = mod + hero.levelBonus;
    const r = await window.DnD.roll6({ label, mod: bonus + ins, ac: f.ac, lucky: hero.lucky });
    const head = `${label}: ${r.text}${insTxt(ins)}`;
    if (window.DnD.fumbles(r.roll)) { sfx('playMiss'); say(`${head} — Critical Miss!`); return false; }
    const d = rollDice(10, r.crit ? 2 : 1);
    const dmg = window.DnD.reduce(d.total, f.ac);
    hitFoe(dmg);
    say(`${head} — ${r.crit ? 'CRITICAL HIT! ' : 'hit! '}${r.crit ? '2d10' : '1d10'} (${sum(d)}) → ${dmg} ${dmgType}.`);
    return true;
  }

  async function cast(name) {
    const S = window.Spells;
    if (name === "Hunter's Mark" && st.marked) return say(`${st.foe.name} is already marked.`);
    if (!S.spend(name)) return say('No spell slots left.');
    turn();
    sfx(name === 'Cure Wounds' || name === 'Shield' ? 'playHeal' : 'playSpell');
    const f = st.foe;
    if (name === 'Fire Bolt') {
      await spellAttack('Fire Bolt', hero.mods.INT, 'fire');
    } else if (name === 'Eldritch Blast') {
      if (await spellAttack('Eldritch Blast', hero.mods.CHA, 'force') && st.hp > 0) {
        if (f.boss) say(`${f.name} is far too massive to be pushed.`);
        else if (st.staggered) say(`${f.name} braces and resists the knockback.`);
        else { st.stagger = true; say(`${f.name} is blasted back one tile!`); }
      }
    } else if (name === 'Vicious Mockery') {
      const roll = rollDice(6, 1).total;
      const wis = f.wis ?? 0;
      const total = roll + wis;
      const dc = window.DnD.d6dc(hero.spellDC);
      const saved = total >= dc;
      const head = `Vicious Mockery: ${f.name} WIS save d6 (${roll}) ${fmtMod(wis)} = ${total} vs DC ${dc}`;
      const d = rollDice(4, 1);
      const n = saved ? Math.max(1, Math.floor(d.total / 2)) : d.total;
      hitFoe(n);
      if (saved) say(`${head} — saves, but still takes half: ${n} psychic.`);
      else {
        st.disadv = true;
        say(`${head} — stung! 1d4 (${d.total}) psychic. ${f.name} has disadvantage on its next attack.`);
      }
    } else if (name === "Hunter's Mark") {
      st.marked = true;
      say(`Hunter's Mark! ${f.name} is marked: your weapon hits deal +1d6.`);
    } else if (name === 'Sacred Flame') {
      const roll = rollDice(6, 1).total;
      const total = roll + f.dex;
      const dc = window.DnD.d6dc(hero.spellDC);
      const saved = total >= dc;
      const d = rollDice(8, 1);
      const n = saved ? Math.max(1, Math.floor(d.total / 2)) : d.total;
      hitFoe(n);
      say(`Sacred Flame: ${f.name} DEX save d6 (${roll}) ${fmtMod(f.dex)} = ${total} vs DC ${dc} — ${saved ? 'saves for half' : 'fails'}! 1d8 (${d.total}) → ${n} radiant.`);
    } else if (name === 'Magic Missile') {
      const d = rollDice(4, 3);
      hitFoe(d.total + 3);
      say(`Magic Missile: 3d4 (${sum(d)}) +3 = ${d.total + 3} force damage. Auto-hit!`);
    } else if (name === 'Cure Wounds') {
      const d = rollDice(8, 1);
      const before = hero.hp;
      hero.heal(d.total + hero.spellMod);
      say(`Cure Wounds: 1d8 (${d.total}) ${fmtMod(hero.spellMod)}. HP ${before} → ${hero.hp}.`);
    } else if (name === 'Shield') {
      hero.tempAc = 5;
      say(`Shield! +5 AC until the enemy's turn ends (AC ${hero.ac}).`);
    }
    afterPlayer();
  }

  function useItem(name) {
    if (name === POTION) return drink();
    if (name === 'Scroll of Fireball') return fireball();
  }

  // Class abilities. Bonus-action style ones (Inspire, Smite, Rage) don't spend the turn.
  function ability(id) {
    const left = hero.uses[id] ?? 0;
    if (id === 'inspire') {
      if (hero.inspire) return say('You are already inspired.');
      if (left < 1) return say('No Bardic Inspiration left until you rest.');
      hero.uses.inspire--;
      hero.inspire = true;
      say('You strum a lute riff! Your next attack roll gets +1d6.');
      refresh();
    } else if (id === 'smite') {
      hero.smite = !hero.smite;
      say(hero.smite ? 'Divine Smite readied: your next melee hit spends a slot for +2d8 radiant.' : 'Divine Smite stood down.');
      refresh();
    } else if (id === 'lay') {
      if (left < 1) return say('Lay on Hands is spent until you rest.');
      if (hero.hp >= hero.maxHp) return say('You are already at full HP.');
      turn();
      hero.uses.lay--;
      const n = 5 * hero.level, before = hero.hp;
      hero.heal(n);
      say(`Lay on Hands: 5 × level ${hero.level} = ${n}. HP ${before} → ${hero.hp}.`);
      afterPlayer();
    } else if (id === 'rage') {
      if (hero.rage) return say('You are already raging.');
      if (left < 1) return say('No Rages left until you rest.');
      hero.uses.rage--;
      hero.rage = 3;
      say('RAGE! 3 turns: half physical damage taken, +2 melee damage.');
      refresh();
    } else if (id === 'mark') cast("Hunter's Mark");
    else if (id === 'blast') cast('Eldritch Blast');
  }

  function act(a) {
    if (!st || st.busy || window.DnD.locked()) return;
    if (a === 'attack') attack();
    else if (a.startsWith('ab:')) ability(a.slice(3));
    else if (a === 'spells') window.Spells.open('combat', cast);
    else if (a === 'potion') drink();
    else if (a === 'items') window.Bag.open('combat', useItem);
    else if (a === 'flee') flee();
  }

  // click handles mouse and touch; a touchstart fast path avoids tap delay.
  let lastTouch = 0;
  function onPress(e) {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    if (e.type === 'touchstart') { lastTouch = Date.now(); e.preventDefault(); }
    else if (Date.now() - lastTouch < 500) return;
    act(b.dataset.act);
  }
  $('cb-actions').addEventListener('touchstart', onPress, { passive: false });
  $('cb-actions').addEventListener('click', onPress);

  window.addEventListener('keydown', (e) => {
    if (!st) return;
    const map = { Digit1: 'attack', Space: 'attack', Digit2: 'spells', Digit3: 'potion', KeyP: 'potion', Digit4: 'items', KeyI: 'items', Digit5: 'flee' };
    if (map[e.code]) { e.preventDefault(); if (!e.repeat) act(map[e.code]); }
    else if (e.code === 'Digit6') {
      const a = (window.DnD.CLASSES[hero.class].abilities || []).find((x) => x.modes.includes('combat'));
      if (a && !e.repeat) act('ab:' + a.id);
    }
  });

  function start({ type, hp, scale, onEnd }) {
    const base = ENEMIES[type];
    // Endless Mode: deeper monsters get a little tougher.
    const foe = scale ? { ...base, maxHp: base.maxHp + (scale.hp || 0), ac: base.ac + (scale.ac || 0), atk: base.atk + (scale.atk || 0) } : base;
    st = { foe, hp: hp ?? foe.maxHp, onEnd, busy: false, eTurns: 0, warn: false, marked: false, disadv: false, stagger: false, staggered: false };
    sfx('setMusic', 'combat');
    logEl.innerHTML = '';
    hero.tempAc = 0;
    hero.rage = 0;
    hero.smite = false;
    root.hidden = false;
    document.body.classList.add('fighting');
    say(`A ${foe.name} attacks! (AC ${foe.ac}, HP ${st.hp}/${foe.maxHp})`);
    const mine = rollDice(6, 1).total + hero.mods.DEX;
    const theirs = rollDice(6, 1).total + foe.dex;
    say(`Initiative: you ${mine} (d6 ${fmtMod(hero.mods.DEX)}) vs ${foe.name} ${theirs}.`);
    refresh();
    if (mine >= theirs) { say('You go first!'); setBusy(false); }
    else { say(`${foe.name} goes first!`); setBusy(true); setTimeout(enemyTurn, 800); }
  }

  window.Combat = { ENEMIES, start, get active() { return !!st; } };
})();
