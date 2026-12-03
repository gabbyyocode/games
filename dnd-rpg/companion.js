// Companions: one active ally that trails the player and rolls its own d6 each combat round.
(() => {
  const DEFS = {
    pip: {
      id: 'pip', name: 'Pip the Bard', icon: '🎻', cost: 20,
      look: { skinColor: '#c68642', hairStyle: 'Ponytail', hairColor: '#d4a017', outfitColor: '#c0392b' },
      blurb: 'Rolls d6 each round: 2-3 rapier jab, 4-5 inspiring song (+1 to your next roll), 6 healing tune. A 1 is a bad note.',
    },
    bram: {
      id: 'bram', name: 'Bram the Dwarf Cleric', icon: '🔨', cost: 30,
      look: { skinColor: '#d08a6a', hairStyle: 'Long', hairColor: '#b5401f', outfitColor: '#e4e4ea' },
      blurb: 'Rolls d6 each round: 2-3 mace strike, 4-5 healing prayer, 6 Bless (heal + 1 to your next roll). A 1 is a stumble.',
    },
    pup: {
      id: 'pup', name: 'Dire Wolf Pup', icon: '🐺', cost: 0,
      blurb: 'Rolls d6 each round: 2-6 it bites for 1d4+1 (a 6 is a crit and doubles). A 1 is a tumble.',
    },
  };

  let id = null;
  let pupFreed = false;
  let buff = 0;

  const R = (ctx, x, y, u, flip, c, gx, gy, w, h) => {
    ctx.fillStyle = c;
    const fx = flip ? 16 - gx - w : gx;
    ctx.fillRect(Math.round(x + fx * u), Math.round(y + gy * u), Math.ceil(w * u), Math.ceil(h * u));
  };

  function drawPup(ctx, x, y, size, dir) {
    const u = size / 16, flip = dir === 'right';
    const c = '#7b7f8c', d = '#565a66', l = '#c9ccd6', dark = '#1b1b24', eye = '#ffd23f';
    const r = (col, gx, gy, w, h) => R(ctx, x, y, u, flip, col, gx, gy, w, h);
    r('rgba(0,0,0,0.25)', 3, 15, 10, 1);
    if (dir === 'left' || dir === 'right') {
      r(d, 4, 12, 2, 2); r(d, 6, 12, 2, 2); r(d, 9, 12, 2, 2); r(d, 11, 12, 2, 2);
      r(c, 4, 8, 8, 4); r(l, 5, 11, 6, 1);
      r(d, 12, 7, 2, 2); r(c, 13, 6, 1, 2);
      r(c, 2, 6, 4, 4); r(d, 0, 8, 3, 2); r(dark, 0, 8, 1, 1);
      r(d, 3, 4, 2, 2); r(eye, 3, 7, 1, 1);
    } else if (dir === 'down') {
      r(d, 5, 13, 2, 1); r(d, 9, 13, 2, 1);
      r(c, 5, 8, 6, 5); r(l, 6, 10, 4, 2);
      r(c, 5, 4, 6, 5); r(d, 4, 3, 2, 3); r(d, 10, 3, 2, 3);
      r(eye, 6, 6, 1, 1); r(eye, 9, 6, 1, 1); r(dark, 7, 8, 2, 1);
    } else {
      r(d, 5, 13, 2, 1); r(d, 9, 13, 2, 1);
      r(c, 5, 8, 6, 5); r(d, 7, 12, 2, 2);
      r(c, 5, 4, 6, 5); r(d, 4, 3, 2, 3); r(d, 10, 3, 2, 3);
    }
  }

  function drawSprite(ctx, x, y, size, cid, dir) {
    const def = DEFS[cid];
    if (!def) return;
    if (cid === 'pup') return drawPup(ctx, x, y, size, dir);
    window.Sprite.drawPlayerSprite(ctx, x, y, size, def.look, dir);
    const u = size / 16;
    const r = (col, gx, gy, w, h) => R(ctx, x, y, u, dir === 'right', col, gx, gy, w, h);
    if (cid === 'bram' && dir !== 'up') {
      r('#b5401f', 5, 8, 6, 2); r('#b5401f', 6, 10, 4, 1);
      r('#ffd23f', 7, 11, 2, 1);
    } else if (cid === 'pip' && dir !== 'up') {
      r('#8b5a2b', 11, 10, 3, 3); r('#d4a017', 12, 11, 1, 1);
    }
  }

  const current = () => (id ? DEFS[id] : null);
  function set(next) {
    id = next && DEFS[next] ? next : null;
    if (window.Game && window.Game.refreshCompanion) window.Game.refreshCompanion();
  }

  window.Companions = {
    DEFS, drawSprite, current, set,
    setBuff(n) { buff = n; },
    takeBuff() { const b = buff; buff = 0; return b; },
    get id() { return id; },
    get pupFreed() { return pupFreed; },
    freePup() { pupFreed = true; },
    state: () => ({ id, pupFreed }),
    cleanState(s) {
      const ok = s && typeof s === 'object';
      return { id: ok && DEFS[s.id] ? s.id : null, pupFreed: ok && !!s.pupFreed };
    },
    setState(s) {
      const c = window.Companions.cleanState(s);
      pupFreed = c.pupFreed;
      buff = 0;
      id = c.id;
      if (window.Game && window.Game.refreshCompanion) window.Game.refreshCompanion();
    },
  };
})();
