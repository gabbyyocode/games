// Achievements and endless-mode records. Stored under their own keys so they outlive any run or save.
(() => {
  const KEY = 'dnd_rpg_achievements_v1';
  const REC = 'dnd_rpg_records_v1';
  const $ = (id) => document.getElementById(id);

  const LIST = [
    { id: 'firstBlood', icon: '🗡️', name: 'First Blood', desc: 'Defeat your first Goblin.' },
    { id: 'lockpick', icon: '🔓', name: 'Master Lockpick', desc: 'Unlock 3 doors in a row without failing a lockpick check.' },
    { id: 'silverTongue', icon: '🗣️', name: 'Silver Tongue', desc: 'Succeed on 2 Charisma checks (Persuasion/Intimidation) in one run.' },
    { id: 'dragonslayer', icon: '🐉', name: 'Dragonslayer', desc: 'Defeat the Floor 3 boss.' },
    { id: 'pacifist', icon: '🕊️', name: 'Pacifist Survivor', desc: 'Reach Floor 2 without killing a single monster.' },
    { id: 'abyss', icon: '🌑', name: 'Abyss Walker', desc: 'Reach Floor 7 in Endless Mode.' },
    { id: 'alchemist', icon: '⚗️', name: 'Alchemist Apprentice', desc: 'Brew 3 potions at the Oakhaven Alchemist.' },
  ];

  // Dice skins. `ach` is the achievement that unlocks it (none = always available).
  const DICE_SKINS = [
    { id: 'ivory', name: 'Classic Ivory', hint: 'Default', body: '#f6efd8', body2: '#d9cfae', border: '#2a2418', pip: '#111111' },
    { id: 'gold', name: 'Royal Gold', ach: 'firstBlood', hint: 'Unlock: First Blood', body: '#ffe27a', body2: '#b8861b', border: '#7a5a10', pip: '#8b0a1e', shimmer: true, glow: '#ffd23f' },
    { id: 'obsidian', name: 'Shadow Obsidian', ach: 'lockpick', hint: 'Unlock: Master Lockpick', body: '#2a2a32', body2: '#15151b', border: '#4b4560', pip: '#c07bff', pipGlow: '#b05cff', glow: '#b05cff' },
    { id: 'emerald', name: 'Emerald Forest', ach: 'alchemist', hint: 'Unlock: Alchemist Apprentice (brew 3 potions)', body: '#2f9e57', body2: '#14612f', border: '#0c3a1c', pip: '#ffd23f', glow: '#7dff9a' },
    { id: 'dragon', name: 'Dragonscale Crimson', ach: 'dragonslayer', hint: 'Unlock: Dragonslayer', body: '#e0432b', body2: '#7a1208', border: '#3a0903', pip: '#ffb52e', pipGlow: '#ff8a00', scales: true, flame: true, glow: '#ff6a00' },
    { id: 'astral', name: 'Astral Celestial', ach: 'abyss', hint: 'Unlock: Abyss Walker', body: '#1c2a6e', body2: '#0a1038', border: '#5aa8ff', pip: '#6ff3ff', pipGlow: '#38e0ff', stars: true, glow: '#6ff3ff' },
  ];

  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function writeJson(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage unavailable */ }
  }

  // Stored as { unlocked: {id: time}, selectedDiceSkin, brewed }; a bare {id: time} map from older builds is also read.
  const unlocked = {};
  let selectedDiceSkin = 'ivory';
  let brewed = 0;
  const raw = readJson(KEY);
  if (raw && typeof raw === 'object') {
    const src = raw.unlocked && typeof raw.unlocked === 'object' ? raw.unlocked : raw;
    for (const a of LIST) if (Number.isFinite(src[a.id])) unlocked[a.id] = src[a.id];
    if (typeof raw.selectedDiceSkin === 'string' && DICE_SKINS.some((s) => s.id === raw.selectedDiceSkin)) selectedDiceSkin = raw.selectedDiceSkin;
    if (Number.isInteger(raw.brewed) && raw.brewed >= 0) brewed = raw.brewed;
  }
  const persist = () => writeJson(KEY, { unlocked, selectedDiceSkin, brewed });
  const skinOpen = (s) => !s.ach || !!unlocked[s.ach];
  const currentSkin = () => {
    const s = DICE_SKINS.find((x) => x.id === selectedDiceSkin);
    return s && skinOpen(s) ? s : DICE_SKINS[0];
  };
  const listeners = [];

  function selectSkin(id) {
    const s = DICE_SKINS.find((x) => x.id === id);
    if (!s || !skinOpen(s)) return false;
    selectedDiceSkin = id;
    persist();
    listeners.forEach((f) => f());
    return true;
  }

  // Consecutive successful lockpicks (reset by a failure); 3 in a row unlocks Master Lockpick.
  let lockStreak = 0;
  function lockpick(ok) {
    lockStreak = ok ? lockStreak + 1 : 0;
    if (lockStreak >= 3) unlock('lockpick');
  }
  function brewedPotion() {
    brewed++;
    persist();
    if (brewed >= 3) unlock('alchemist');
  }

  // Draws a die face for a skin onto a 2d context centred at (0,0) with half-size h.
  function paintDie(ctx, skin, n, h, t, glowOn) {
    const grad = ctx.createLinearGradient(-h, -h, h, h);
    grad.addColorStop(0, skin.body);
    grad.addColorStop(1, skin.body2);
    ctx.save();
    if (glowOn) { ctx.shadowColor = skin.glow || '#ffd23f'; ctx.shadowBlur = skin.flame ? 40 : 28; }
    ctx.fillStyle = grad;
    ctx.strokeStyle = glowOn ? (skin.glow || '#ffd23f') : skin.border;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-h, -h, h * 2, h * 2, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-h, -h, h * 2, h * 2, 14);
    ctx.clip();
    if (skin.scales) {
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.5;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.beginPath();
          ctx.arc(-h + c * h / 3.5 + (r % 2) * h / 7, -h + r * h / 4.5, h / 6, 0, Math.PI);
          ctx.stroke();
        }
      }
    }
    if (skin.shimmer) {
      const x = ((t / 900) % 2.4 - 0.7) * h * 2;
      const g = ctx.createLinearGradient(x - h * 0.4, -h, x + h * 0.4, h);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-h, -h, h * 2, h * 2);
    }
    if (skin.stars) {
      for (let i = 0; i < 14; i++) {
        const sx = ((i * 37) % 100) / 100 * h * 2 - h, sy = ((i * 61 + 13) % 100) / 100 * h * 2 - h;
        const a = 0.25 + 0.75 * Math.abs(Math.sin(t / 380 + i * 1.7));
        ctx.fillStyle = `rgba(190,245,255,${a})`;
        ctx.fillRect(sx, sy, 2.2, 2.2);
      }
    }
    ctx.restore();
    ctx.save();
    ctx.fillStyle = skin.pip;
    if (skin.pipGlow) { ctx.shadowColor = skin.pipGlow; ctx.shadowBlur = 12; }
    const step = (h * 2) / 3.6;
    const PIPS = {
      1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
      5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
    };
    for (const [gx, gy] of PIPS[n]) {
      ctx.beginPath();
      ctx.arc((gx - 1) * step, (gy - 1) * step, h * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (glowOn && skin.flame) {
      ctx.save();
      ctx.font = `${Math.round(h * 0.7)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('🔥', -h * 0.7, -h - 2 + Math.sin(t / 90) * 3);
      ctx.fillText('🔥', h * 0.7, -h - 2 + Math.cos(t / 90) * 3);
      ctx.restore();
    }
  }

  // A small preview swatch element for a skin (used by the tray and the trophy hall).
  function swatch(skin, onPick) {
    const open = skinOpen(skin);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'skin-sw' + (skin.id === currentSkin().id ? ' on' : '') + (open ? '' : ' locked');
    b.style.background = `linear-gradient(135deg, ${skin.body}, ${skin.body2})`;
    b.style.borderColor = skin.border;
    b.title = open ? skin.name : `${skin.name} — ${skin.hint}`;
    b.setAttribute('aria-label', b.title);
    const pip = document.createElement('span');
    pip.textContent = open ? '⚅' : '🔒';
    pip.style.color = skin.pip;
    if (open && skin.pipGlow) pip.style.textShadow = `0 0 6px ${skin.pipGlow}`;
    b.appendChild(pip);
    let touched = 0;
    b.addEventListener('touchstart', (e) => { e.preventDefault(); touched = Date.now(); onPick(skin); }, { passive: false });
    b.addEventListener('click', () => { if (Date.now() - touched > 500) onPick(skin); });
    return b;
  }

  const rec = { deepest: 0, high: 0 };
  const rr = readJson(REC);
  if (rr && Number.isInteger(rr.deepest) && rr.deepest >= 0) rec.deepest = rr.deepest;
  if (rr && Number.isInteger(rr.high) && rr.high >= 0) rec.high = rr.high;

  // ---- banner ----
  const queue = [];
  let showing = false;
  function pump() {
    const banner = $('ach-banner');
    if (showing || !queue.length || !banner) return;
    showing = true;
    const a = queue.shift();
    banner.innerHTML = '';
    const ico = document.createElement('span');
    ico.textContent = a.icon;
    const box = document.createElement('div');
    const small = document.createElement('small');
    small.textContent = 'Achievement Unlocked';
    const b = document.createElement('b');
    b.textContent = a.name;
    box.append(small, b);
    banner.append(ico, box);
    banner.classList.add('show');
    setTimeout(() => {
      banner.classList.remove('show');
      setTimeout(() => { showing = false; pump(); }, 450);
    }, 3200);
  }

  function unlock(id) {
    const a = LIST.find((x) => x.id === id);
    if (!a || unlocked[id]) return false;
    unlocked[id] = Date.now();
    persist();
    queue.push(a);
    const skin = DICE_SKINS.find((s) => s.ach === id);
    if (skin) queue.push({ icon: '🎲', name: `Dice skin: ${skin.name}` });
    listeners.forEach((f) => f());
    window.Sfx.playLevelUp();
    if (window.HUD) window.HUD.log(`Achievement unlocked: ${a.name}!`);
    pump();
    return true;
  }

  function recordRun(depth, score) {
    let changed = false;
    if (depth > rec.deepest) { rec.deepest = depth; changed = true; }
    if (score > rec.high) { rec.high = score; changed = true; }
    if (changed) writeJson(REC, rec);
  }

  // ---- trophy hall ----
  const hall = $('trophies');
  function renderHall() {
    const list = $('trophy-list');
    list.innerHTML = '';
    for (const a of LIST) {
      const on = !!unlocked[a.id];
      const row = document.createElement('div');
      row.className = 'trophy' + (on ? ' on' : '');
      const ico = document.createElement('span');
      ico.className = 't-ico';
      ico.textContent = on ? a.icon : '🔒';
      const box = document.createElement('div');
      const n = document.createElement('b');
      n.textContent = a.name;
      const d = document.createElement('small');
      d.textContent = a.desc;
      box.append(n, d);
      row.append(ico, box);
      list.appendChild(row);
    }
    const vet = !!unlocked.dragonslayer;
    $('trophy-perk').textContent = vet
      ? '⭐ Veteran Adventurer unlocked: new characters can start with +50 gold and an extra Potion of Healing.'
      : '🔒 Defeat the Dragon (Dragonslayer) to unlock the Veteran Adventurer perk for new characters.';
    $('trophy-rec').textContent = `Deepest floor: ${rec.deepest || '—'}  ·  High score: ${rec.high}`;
  }
  function renderSkins() {
    const box = $('trophy-skins');
    box.innerHTML = '';
    for (const s of DICE_SKINS) {
      const open = skinOpen(s);
      const row = document.createElement('div');
      row.className = 'skin-row';
      const sw = swatch(s, (sk) => { if (selectSkin(sk.id)) renderSkins(); else $('trophy-skin-msg').textContent = `🔒 ${sk.name}: ${sk.hint}`; });
      const box2 = document.createElement('div');
      const n = document.createElement('b');
      n.textContent = s.name + (s.id === currentSkin().id ? ' (equipped)' : '');
      const d = document.createElement('small');
      d.textContent = open ? 'Tap the die to equip.' : s.hint;
      box2.append(n, d);
      row.append(sw, box2);
      box.appendChild(row);
    }
    $('trophy-skin-msg').textContent = '';
  }
  const openHall = () => { renderHall(); renderSkins(); hall.hidden = false; };
  const closeHall = () => { hall.hidden = true; };
  const btn = $('cr-trophies');
  if (btn) btn.addEventListener('click', openHall);
  $('trophy-close').addEventListener('click', closeHall);
  hall.addEventListener('click', (e) => { if (e.target === hall) closeHall(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !hall.hidden) closeHall(); });

  const vetEl = $('cr-vet');
  const syncVet = () => { if (vetEl) vetEl.hidden = !unlocked.dragonslayer; };
  syncVet();
  listeners.push(syncVet);

  window.Ach = {
    LIST, unlock, recordRun, lockpick, brewedPotion,
    DICE_SKINS, skin: currentSkin, selectSkin, paintDie, swatch,
    onChange: (f) => listeners.push(f),
    has: (id) => !!unlocked[id],
    records: () => ({ ...rec }),
  };
})();
