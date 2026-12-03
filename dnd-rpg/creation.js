(() => {
  const D = window.DnD;
  const { ITEMS } = window.Items;
  const $ = (id) => document.getElementById(id);
  const hero = window.HUD.player;

  const sel = { race: 'Human', cls: 'Fighter' };
  let scores = D.suggestedScores('Fighter');

  function cards(el, data, key, text) {
    el.innerHTML = '';
    for (const name of Object.keys(data)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.dataset.name = name;
      b.innerHTML = `<span class="card-icon">${data[name].icon}</span><b class="card-title">${name}</b><small class="card-text">${text(data[name])}</small>`;
      b.addEventListener('click', () => {
        sel[key] = name;
        if (key === 'cls') scores = D.suggestedScores(name);
        render();
      });
      el.appendChild(b);
    }
  }

  function gearText(c) {
    return `${c.hp} HP · ${c.gear.weapon}, ${c.gear.armor || 'Unarmored'}${c.gear.shield ? ' + Shield' : ''}. ${c.play}`;
  }

  // Swapping keeps the standard array a valid permutation.
  function assign(ab, value) {
    const other = D.ABILITIES.find((a) => a !== ab && scores[a] === value);
    if (other) scores[other] = scores[ab];
    scores[ab] = value;
    render();
  }

  function render() {
    document.querySelectorAll('#cr-races .card').forEach((c) => c.classList.toggle('sel', c.dataset.name === sel.race));
    document.querySelectorAll('#cr-classes .card').forEach((c) => c.classList.toggle('sel', c.dataset.name === sel.cls));
    const race = D.RACES[sel.race], cls = D.CLASSES[sel.cls];
    const rows = $('cr-abilities');
    rows.innerHTML = '';
    const total = {};
    for (const a of D.ABILITIES) {
      const bonus = race.bonus[a] || 0;
      total[a] = scores[a] + bonus;
      const row = document.createElement('div');
      row.className = 'ab-row';
      const opts = D.STANDARD_ARRAY.map((v) => `<option value="${v}" ${v === scores[a] ? 'selected' : ''}>${v}</option>`).join('');
      row.innerHTML = `<b class="ab-name">${a}</b><select aria-label="${a} base score">${opts}</select><span class="ab-bonus">${bonus ? '+' + bonus : '—'}</span><span class="ab-final">${total[a]}</span><span class="ab-mod">${D.fmtMod(D.abilityMod(total[a]))}</span>`;
      row.querySelector('select').addEventListener('change', (e) => assign(a, +e.target.value));
      rows.appendChild(row);
    }
    const eq = { weapon: cls.gear.weapon, armor: cls.gear.armor, shield: cls.gear.shield };
    const ac = D.armorClass(eq, total, cls.unarmored);
    const w = D.weaponInfo(eq, total);
    const hp = cls.hp + (race.hpPerLevel || 0);
    const spells = cls.spells.length ? ` Spells: ${cls.spells.join(', ')}.` : '';
    const abil = (cls.abilities || []).length ? ` Ability: ${cls.abilities.map((a) => a.icon + ' ' + a.label).join(', ')}.` : '';
    const slots = cls.slots ? ` ${cls.slots} slot${cls.slots > 1 ? 's' : ''}.` : '';
    $('cr-summary').innerHTML = `<b>${sel.race} ${sel.cls}</b> — HP ${hp}, AC ${ac}, ${w.name} 1d${w.die}${D.fmtMod(w.mod + w.bonusDmg)}.${spells}${slots}${abil}<br><small>${race.perks}</small>`;
  }

  // ---- appearance ----
  const S = window.Sprite;
  const look = { ...S.DEFAULT };
  const previewDirs = ['down', 'left', 'up', 'right'];
  let previewDir = 0;
  const pctx = $('cr-preview').getContext('2d');

  function drawPreview() {
    pctx.fillStyle = '#4a4358';
    pctx.fillRect(0, 0, 96, 96);
    pctx.fillStyle = '#433d50';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) pctx.fillRect(i * 32, j * 32, 32, 32);
    S.drawPlayerSprite(pctx, 0, 0, 96, look, previewDirs[previewDir]);
  }

  function swatches(el, list, key) {
    el.innerHTML = '';
    for (const s of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sw';
      b.style.background = s.color;
      b.title = s.name;
      b.setAttribute('aria-label', s.name);
      b.dataset.color = s.color;
      b.addEventListener('click', () => { look[key] = s.color; renderLook(); });
      el.appendChild(b);
    }
  }

  function renderLook() {
    document.querySelectorAll('#sw-skin .sw').forEach((b) => b.classList.toggle('sel', b.dataset.color === look.skinColor));
    document.querySelectorAll('#sw-hair .sw').forEach((b) => b.classList.toggle('sel', b.dataset.color === look.hairColor));
    document.querySelectorAll('#sw-outfit .sw').forEach((b) => b.classList.toggle('sel', b.dataset.color === look.outfitColor));
    $('hs-name').textContent = look.hairStyle;
    drawPreview();
  }

  function stepHair(d) {
    const n = S.HAIR_STYLES.length;
    look.hairStyle = S.HAIR_STYLES[(S.HAIR_STYLES.indexOf(look.hairStyle) + d + n) % n];
    renderLook();
  }
  swatches($('sw-skin'), S.SKINS, 'skinColor');
  swatches($('sw-hair'), S.HAIR_COLORS, 'hairColor');
  swatches($('sw-outfit'), S.OUTFITS, 'outfitColor');
  $('hs-prev').addEventListener('click', () => stepHair(-1));
  $('hs-next').addEventListener('click', () => stepHair(1));
  $('cr-preview').addEventListener('click', () => { previewDir = (previewDir + 1) % 4; drawPreview(); });
  renderLook();

  cards($('cr-races'), D.RACES, 'race', (r) => r.perks);
  cards($('cr-classes'), D.CLASSES, 'cls', gearText);
  $('cr-suggest').addEventListener('click', () => { scores = D.suggestedScores(sel.cls); render(); });

  $('cr-start').addEventListener('click', () => {
    hero.init({ name: $('cr-name').value.trim(), race: sel.race, cls: sel.cls, scores, appearance: look });
    if (window.Ach && window.Ach.has('dragonslayer') && $('cr-vet-box').checked) {
      hero.gold += 50;
      hero.add('Potion of Healing');
    }
    window.HUD.render();
    $('creation').hidden = true;
    document.body.classList.remove('creating');
    window.dispatchEvent(new Event('adventure-start'));
  });

  render();
})();
