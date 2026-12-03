(() => {
  const { createCharacter, fmtMod, ABILITIES, XP_TO_LEVEL } = window.DnD;
  const MAX_LOG = 40;

  const player = createCharacter();
  const stats = { turns: 0, gold: 0, slain: 0 };
  let floorInfo = { name: '', depth: 1, total: 1 };
  const $ = (id) => document.getElementById(id);
  const logEl = $('log');

  function render() {
    $('hud-name').textContent = player.name;
    $('hud-class').textContent = `${player.race} ${player.class} ${player.level}`;
    $('hud-ac').querySelector('b').textContent = player.ac;
    $('hud-spd').querySelector('b').textContent = `${player.speed} ft`;
    $('hud-inv').querySelector('b').textContent = player.count('Potion of Healing');
    const casts = player.spells.length > 0;
    $('hud-slots').hidden = !player.slots.max;
    $('hud-slots').querySelector('b').textContent = `${player.slots.cur}/${player.slots.max}`;
    $('btn-spells').hidden = !casts;
    const status = [player.inspire && '🎵 Inspired', player.rage && `😡 Rage ${player.rage}`].filter(Boolean).join(' · ');
    renderClassButtons();
    const next = XP_TO_LEVEL[player.level - 1];
    $('hud-xp').textContent = next === undefined ? `XP ${player.xp} (max)` : `XP ${player.xp}/${next}`;
    $('hud-gold').textContent = `💰 ${player.gold}`;
    $('hud-floor').textContent = !floorInfo.depth ? `📍 ${floorInfo.name}` : floorInfo.total
      ? `Floor ${floorInfo.depth}/${floorInfo.total} · ${floorInfo.name}`
      : `Floor ${floorInfo.depth} · ${floorInfo.name}`;
    const pct = (player.hp / player.maxHp) * 100;
    $('hp-fill').style.width = pct + '%';
    $('hp-fill').style.background = pct > 50 ? '#3fae5a' : pct > 25 ? '#d4a017' : '#c0392b';
    $('hp-text').textContent = `HP ${player.hp}/${player.maxHp}${status ? ' · ' + status : ''}`;
    $('abilities').innerHTML = ABILITIES.map((a) =>
      `<div class="ab"><span>${a}</span><b>${player.abilities[a]}</b><i>${fmtMod(player.mods[a])}</i></div>`
    ).join('');
  }

  // Exploration class-ability buttons (Inspire, Lay on Hands, Shoot, Eldritch Blast).
  function renderClassButtons() {
    const box = $('class-btns');
    const list = (window.DnD.CLASSES[player.class].abilities || []).filter((a) => a.modes.includes('grid'));
    const sig = list.map((a) => `${a.id}:${player.uses[a.id] ?? ''}`).join('|') + player.class;
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.innerHTML = '';
    for (const a of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.ab = a.id;
      b.title = a.desc;
      b.setAttribute('aria-label', a.label);
      const n = a.uses ? ` <small>${player.uses[a.id] ?? 0}/${a.uses}</small>` : '';
      b.innerHTML = `${a.icon} ${a.label}${n}`;
      box.appendChild(b);
    }
  }

  // Appends to the rolling log; newest entry shown at the bottom.
  function log(msg) {
    const line = document.createElement('div');
    line.textContent = msg;
    logEl.appendChild(line);
    while (logEl.children.length > MAX_LOG) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function toast(msg, ms = 3400) {
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = msg;
    $('toast').appendChild(el);
    setTimeout(() => el.remove(), ms);
  }

  function gainXp(n, why) {
    const leveled = player.addXp(n);
    log(`+${n} XP (${why}).`);
    if (leveled) {
      toast(`⭐ Level up! You are now level ${player.level}.`);
      if (window.Sfx) window.Sfx.playLevelUp();
      log(`LEVEL UP! You are now level ${player.level}: max HP ${player.maxHp}, +1 to attack and spell rolls.`);
      if (window.Save) window.Save.auto();
    }
    render();
  }

  function setFloor(info) {
    floorInfo = info;
    render();
  }

  render();
  window.HUD = { player, stats, render, log, toast, gainXp, setFloor };
})();
