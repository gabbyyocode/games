(() => {
  const { player: hero, render: renderHud, log } = window.HUD;
  const { ITEMS } = window.Items;
  const $ = (id) => document.getElementById(id);
  const bag = $('bag');
  const SLOTS = [['weapon', 'Main Hand'], ['shield', 'Off-Hand'], ['armor', 'Armor'], ['accessory', 'Accessory']];
  let current = null;

  function why(name, item) {
    if (item.type === 'key') return 'Used automatically on doors';
    if (item.type === 'consumable') {
      if (name === 'Town Portal Scroll') return current.mode === 'combat' ? 'Not in combat' : window.Game.where === 'town' ? 'You are already in town' : '';
      if (name === 'Scroll of Fireball' || name === 'Spell Scroll of Lightning Bolt') return current.mode === 'combat' ? '' : 'Combat only';
      return hero.hp >= hero.maxHp ? 'HP is full' : '';
    }
    return '';
  }

  function render() {
    const w = hero.weaponInfo;
    $('bag-equipped').innerHTML = SLOTS.map(([slot, label]) => {
      const name = hero.equipment[slot];
      const locked = current.mode === 'combat';
      const btn = name ? `<button data-unequip="${slot}" ${locked ? 'disabled' : ''}>Unequip</button>` : '';
      const extra = slot === 'shield' && !name && hero.twoHanded ? 'Two-handed weapon' : (name || 'Empty');
      return `<div class="slot"><small>${label}</small><b>${extra}</b>${btn}</div>`;
    }).join('');
    const dmg = w.die ? `1d${w.die}` : '1';
    const bonus = hero.damageBonus;
    $('bag-stats').textContent = `AC ${hero.ac} · Attack +${hero.attackBonus} · Damage ${dmg}${bonus ? (bonus > 0 ? '+' : '') + bonus : ''}`;
    $('bag-gold').textContent = `💰 ${hero.gold} gold`;
    const names = Object.keys(hero.inventory);
    $('bag-list').innerHTML = names.length ? '' : '<p class="empty">Your backpack is empty.</p>';
    for (const name of names) {
      const item = ITEMS[name];
      const row = document.createElement('div');
      row.className = 'bag-item';
      const n = hero.count(name);
      let action = '';
      if (['weapon', 'armor', 'shield', 'accessory'].includes(item.type)) {
        let block = current.mode === 'combat' ? 'Not in combat' : '';
        if (!block && item.str && hero.abilities.STR < item.str) block = `Needs STR ${item.str}`;
        if (!block && item.type === 'shield' && hero.twoHanded) block = 'Two-handed weapon';
        action = `<button data-equip="${name}" ${block ? 'disabled' : ''}>Equip</button>`;
        if (block) row.dataset.why = block;
      } else {
        const block = why(name, item);
        action = `<button data-use="${name}" ${block ? 'disabled' : ''}>Use</button>`;
        if (block) row.dataset.why = block;
      }
      const dropBlock = current.mode === 'combat';
      row.innerHTML = `<div class="bi-info"><b>${name}${n > 1 ? ' ×' + n : ''}</b><span>${row.dataset.why || item.desc}</span></div>` +
        `<div class="bi-btns">${action}<button data-drop="${name}" ${dropBlock ? 'disabled' : ''}>Drop</button></div>`;
      $('bag-list').appendChild(row);
    }
  }

  function close() {
    bag.hidden = true;
    document.body.classList.remove('modal');
    current = null;
  }

  // mode: 'grid' | 'combat'. onUse(name) runs after the bag closes.
  function open(mode, onUse) {
    current = { mode, onUse };
    render();
    bag.hidden = false;
    document.body.classList.add('modal');
  }

  bag.addEventListener('click', (e) => {
    if (!current) return;
    if (e.target === bag) return close();
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.equip) {
      const r = hero.equip(b.dataset.equip);
      log(r.msg);
      if (r.ok) log(`AC is now ${hero.ac}.`);
    } else if (b.dataset.unequip) {
      const r = hero.unequip(b.dataset.unequip);
      log(r.msg);
      if (r.ok) log(`AC is now ${hero.ac}.`);
    } else if (b.dataset.drop) {
      hero.remove(b.dataset.drop);
      log(`You drop the ${b.dataset.drop}.`);
    } else if (b.dataset.use) {
      const { onUse } = current;
      close();
      onUse(b.dataset.use);
      return;
    }
    renderHud();
    render();
  });
  $('bag-close').addEventListener('click', close);
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && current) close(); });

  window.Bag = { open, close };
})();
