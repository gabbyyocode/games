// Manual 6-sided dice tray: every player attack, spell attack and skill check goes through DnD.roll6().
(() => {
  const $ = (id) => document.getElementById(id);
  const root = $('tray');
  const cv = $('tray-die');
  const ctx = cv.getContext('2d');
  const btn = $('tray-roll');
  const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const PIPS = {
    1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  };

  let pending = null;
  let rolling = false;
  let face = 1;
  let idleOn = false;

  const defaultSkin = { body: '#f6efd8', body2: '#d9cfae', border: '#2a2418', pip: '#111111' };
  const skin = () => (window.Ach ? window.Ach.skin() : defaultSkin);

  function drawDie(n, wobble = 0, glow = false) {
    const s = cv.width;
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.translate(s / 2, s / 2);
    ctx.rotate(wobble);
    if (window.Ach) window.Ach.paintDie(ctx, skin(), n, s * 0.36, performance.now(), glow);
    ctx.restore();
  }

  // Keeps shimmer and sparkle skins alive while the tray waits for a tap.
  function idle() {
    if (idleOn) return;
    idleOn = true;
    (function loop() {
      if (root.hidden) { idleOn = false; return; }
      if (!rolling) drawDie(face, 0, false);
      requestAnimationFrame(loop);
    })();
  }

  function renderSkins() {
    const box = $('tray-skins');
    box.innerHTML = '';
    if (!window.Ach) return;
    for (const s of window.Ach.DICE_SKINS) {
      box.appendChild(window.Ach.swatch(s, (sk) => {
        if (rolling) return;
        if (window.Ach.selectSkin(sk.id)) renderSkins();
        else $('tray-result').textContent = `🔒 ${sk.hint}`;
      }));
    }
  }

  const d6 = () => 1 + Math.floor(Math.random() * 6);

  function open(o) {
    $('tray-title').textContent = o.label || 'Roll';
    const bits = [];
    if (o.mod || o.modText) bits.push(o.modText || `modifier ${o.mod >= 0 ? '+' : ''}${o.mod}`);
    if (o.dc) bits.push(`DC ${o.dc}`);
    if (o.ac) bits.push(`vs AC ${o.ac}`);
    $('tray-info').textContent = bits.join(' · ');
    $('tray-result').textContent = '';
    $('tray-result').className = '';
    btn.disabled = false;
    btn.textContent = '🎲 Roll d6!';
    face = d6();
    renderSkins();
    root.hidden = false;
    drawDie(face);
    idle();
    document.body.classList.add('modal');
  }

  function close() {
    root.hidden = true;
    document.body.classList.remove('modal');
  }

  function roll() {
    if (!pending || rolling) return;
    rolling = true;
    btn.disabled = true;
    if (window.Sfx) window.Sfx.playDice();
    const start = performance.now();
    const o = pending.opts;
    let final = d6();
    let text = `d6 (${final})`;
    if (o.lucky && final === 1) {
      const second = d6();
      text = `d6 (1→${second})`;
      final = second;
    }
    let shown = 1;
    function frame(t) {
      const e = t - start;
      if (e < 600) {
        if (Math.floor(e / 60) !== Math.floor((e - 16) / 60) || e < 20) shown = d6();
        drawDie(shown, Math.sin(e / 40) * 0.5 * (1 - e / 600));
        requestAnimationFrame(frame);
        return;
      }
      const crit = final === 6;
      face = final;
      drawDie(final, 0, crit);
      if (crit) { let k = 0; const flick = () => { if (!rolling || ++k > 40) return; drawDie(final, 0, true); requestAnimationFrame(flick); }; flick(); }
      $('tray-result').textContent = `${FACES[final - 1]} ${final}${crit ? ' — CRITICAL HIT!' : ''}`;
      $('tray-result').className = crit ? 'crit' : '';
      setTimeout(() => {
        const { resolve } = pending;
        pending = null;
        rolling = false;
        close();
        resolve({ roll: final, text, crit });
      }, crit ? 900 : 550);
    }
    requestAnimationFrame(frame);
  }

  // Resolves with { roll, text, crit } after the player rolls.
  function roll6(opts = {}) {
    return new Promise((resolve) => {
      pending = { opts, resolve };
      open(opts);
      btn.focus({ preventScroll: true });
    });
  }

  let lastTouch = 0;
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); lastTouch = Date.now(); roll(); }, { passive: false });
  btn.addEventListener('click', () => { if (Date.now() - lastTouch > 500) roll(); });
  window.addEventListener('keydown', (e) => {
    if (!pending) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) roll();
    }
  }, true);

  // DC conversion: a 5e DC maps onto the d6 scale (Easy 4, Medium 6, Hard 8).
  const d6dc = (dc) => (dc <= 10 ? 4 : dc <= 13 ? 6 : 8);
  // A natural 1 only truly misses 30% of the time (about 5% overall).
  const fumbles = (r) => r === 1 && Math.random() < 0.3;
  // Armor reduces damage instead of causing misses; always at least 1 gets through.
  const reduce = (dmg, ac) => Math.max(1, dmg - Math.max(0, Math.floor((ac - 10) / 3)));
  const reduction = (ac) => Math.max(0, Math.floor((ac - 10) / 3));

  Object.assign(window.DnD, { roll6, d6, d6dc, fumbles, reduce, reduction });
})();
