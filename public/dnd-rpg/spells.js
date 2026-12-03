(() => {
  const hero = window.HUD.player;
  const $ = (id) => document.getElementById(id);
  const book = $('spellbook');
  const list = $('sb-list');

  const SPELLS = {
    'Fire Bolt':     { level: 0, modes: ['grid', 'combat'], desc: 'Ranged attack (d6 + INT). 1d10 fire. On the map: hits a foe up to 4 tiles ahead.' },
    'Sacred Flame':  { level: 0, modes: ['combat'], desc: 'Foe makes a DEX save or takes 1d8 radiant damage.' },
    'Magic Missile': { level: 1, modes: ['combat'], desc: 'Auto-hit. 3d4 + 3 force damage.' },
    'Cure Wounds':   { level: 1, modes: ['grid', 'combat'], desc: 'Heal 1d8 + spellcasting modifier HP.' },
    'Shield':        { level: 1, modes: ['combat'], desc: 'Reaction. +5 AC until your next turn.' },
    'Vicious Mockery': { level: 0, modes: ['combat'], desc: 'Foe makes a WIS save or takes 1d4 psychic and has disadvantage on its next attack.' },
    "Hunter's Mark": { level: 1, modes: ['combat'], desc: 'Mark the foe: your weapon hits deal +1d6 damage for this fight.' },
    'Eldritch Blast': { level: 0, modes: ['grid', 'combat'], desc: 'Ranged attack (d6 + CHA). 1d10 force. Pushes the foe back. On the map: range 4 tiles.' },
  };

  let current = null;

  // Spends a spell slot for level 1+ spells. Returns false if none are left.
  function spend(name) {
    if (SPELLS[name].level === 0) return true;
    if (hero.slots.cur < 1) return false;
    hero.slots.cur--;
    window.HUD.render();
    return true;
  }

  function render() {
    $('sb-slots').textContent = `Level 1 Slots ${hero.slots.cur}/${hero.slots.max}`;
    list.innerHTML = '';
    for (const name of hero.spells) {
      const s = SPELLS[name];
      let blocked = '';
      if (!s.modes.includes(current.mode)) blocked = current.mode === 'grid' ? 'Combat only' : 'Not usable in combat';
      else if (s.level > 0 && hero.slots.cur < 1) blocked = 'No slots left';
      const btn = document.createElement('button');
      btn.className = 'spell';
      btn.dataset.spell = name;
      btn.disabled = !!blocked;
      btn.innerHTML = `<span class="sp-name">${name}</span><span class="sp-cost">${s.level === 0 ? 'Cantrip' : '1 slot'}</span>` +
        `<span class="sp-desc">${blocked || s.desc}</span>`;
      list.appendChild(btn);
    }
  }

  function close() {
    book.hidden = true;
    document.body.classList.remove('modal');
    current = null;
  }

  // mode: 'grid' | 'combat'. onCast(name) is called after the book closes.
  function open(mode, onCast) {
    if (!hero.spells.length) return;
    current = { mode, onCast };
    render();
    book.hidden = false;
    document.body.classList.add('modal');
  }

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button.spell');
    if (!btn || btn.disabled || !current) return;
    const { onCast } = current;
    close();
    onCast(btn.dataset.spell);
  });
  $('sb-close').addEventListener('click', close);
  book.addEventListener('click', (e) => { if (e.target === book) close(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && current) close(); });

  window.Spells = { SPELLS, spend, open, close };
})();
