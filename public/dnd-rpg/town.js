// Town NPC dialogue, shops, the tavern bed and the repeatable notice-board quests.
(() => {
  const { player: hero, log, toast, render } = window.HUD;
  const { ITEMS } = window.Items;
  const $ = (id) => document.getElementById(id);
  const root = $('talk');
  const sfx = (n) => { if (window.Sfx) window.Sfx[n](); };

  const PRICE = {
    'Potion of Healing': 25, 'Scroll of Fireball': 60, 'Town Portal Scroll': 30, 'Dungeon Key': 35, 'Blue Moonpetal': 16,
    Dagger: 5, 'Rusty Shortsword': 15, Shortsword: 20, Quarterstaff: 8, Mace: 20, Longsword: 40, Rapier: 35,
    Warhammer: 35, Longbow: 45, Greataxe: 55, '+1 Longsword': 160,
    Robes: 5, 'Leather Armor': 20, 'Studded Leather': 45, 'Chain Shirt': 60, Chainmail: 80, 'Plate Armor': 220, 'Wooden Shield': 20,
  };
  const price = (n) => PRICE[n] || 10;
  const sellPrice = (n) => Math.max(1, Math.floor(price(n) / 2));

  const SHOPS = {
    smith: {
      stock: ['Dagger', 'Rusty Shortsword', 'Shortsword', 'Mace', 'Longsword', 'Rapier', 'Warhammer', 'Longbow', 'Greataxe', '+1 Longsword',
        'Leather Armor', 'Studded Leather', 'Chain Shirt', 'Chainmail', 'Plate Armor', 'Wooden Shield'],
      buys: ['weapon', 'armor', 'shield'],
      greet: '"Fine steel for fine adventurers. Browse the tables, friend."',
    },
    alch: {
      stock: ['Potion of Healing', 'Scroll of Fireball', 'Town Portal Scroll', 'Dungeon Key'],
      buys: ['consumable', 'key', 'material'],
      greet: '"Potions, scrolls and keys, freshly brewed! What can I get you?"',
    },
  };

  const NPCS = {
    keeper: { name: 'Tavern Keeper', look: { skinColor: '#e8b998', hairStyle: 'Short', hairColor: '#c9c9d4', outfitColor: '#a0522d' } },
    board: { name: 'Notice Board', icon: '📋' },
    bard: { name: 'Pip the Bard', look: { skinColor: '#c68642', hairStyle: 'Ponytail', hairColor: '#d4a017', outfitColor: '#c0392b' } },
    smith: { name: 'Ironhand the Blacksmith', look: { skinColor: '#8a5a3c', hairStyle: 'Bald', hairColor: '#2b2b2b', outfitColor: '#555555' } },
    alch: { name: 'Mirelda the Alchemist', look: { skinColor: '#e8b998', hairStyle: 'Hooded', hairColor: '#5b3fa0', outfitColor: '#2f7d4a' } },
  };

  const QUESTS = {
    goblin: { title: 'Goblin Culling', foe: 'goblin', plural: 'Goblins', need: 3, gold: 40, xp: 75, blurb: 'Goblins from the outpost keep raiding the road.' },
    wolf: { title: 'Wolf Pack', foe: 'wolf', plural: 'Wolves', need: 2, gold: 35, xp: 60, blurb: 'Wolves in the Whispering Woods are scaring the herders.' },
    bandit: { title: 'Bandit Bounty', foe: 'bandit', plural: 'Bandits', need: 2, gold: 50, xp: 75, blurb: 'Bandits are robbing travelers on the forest trail.' },
  };
  let quest = null;

  const RUMORS = [
    '"They say a Young Red Dragon sleeps on the deepest floor of the Goblin Outpost. Bring healing and a good shield!"',
    '"Goblins carry keys now and then. A Dungeon Key saves a lot of fiddling with locks."',
    '"Tall grass in the Woods hides more than rabbits... wolves, bandits, even stray goblins."',
    '"Beyond the dragon lies a portal to the Abyss. Nobody has ever found the bottom."',
    '"Sleep at the Tankard for ten gold. No monsters sneak in while you rest."',
  ];
  let rumor = 0;

  // ---- dialogue box ----
  let current = null;
  const portrait = $('talk-portrait');

  function drawPortrait(npc) {
    const c = portrait.getContext('2d');
    c.clearRect(0, 0, portrait.width, portrait.height);
    c.fillStyle = '#3d3552';
    c.fillRect(0, 0, portrait.width, portrait.height);
    if (npc.look) window.Sprite.drawPlayerSprite(c, 0, 0, portrait.width, npc.look, 'down');
    else { c.font = '34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(npc.icon, portrait.width / 2, portrait.height / 2 + 2); }
  }

  function open(npc) {
    current = npc;
    $('talk-name').textContent = npc.name;
    drawPortrait(npc);
    root.hidden = false;
    document.body.classList.add('modal');
  }

  function close() {
    root.hidden = true;
    document.body.classList.remove('modal');
    current = null;
    render();
  }

  // rows: [{ name, info, label, disabled, fn }]; choices: [{ label, disabled, fn }]
  function show({ text, rows = [], choices = [] }) {
    const keep = $('talk-list').scrollTop;
    $('talk-text').textContent = text;
    $('talk-gold').textContent = `💰 ${hero.gold}`;
    const list = $('talk-list');
    list.innerHTML = '';
    list.hidden = !rows.length;
    for (const r of rows) {
      const row = document.createElement('div');
      row.className = 'bag-item';
      row.innerHTML = `<div class="bi-info"><b></b><span></span></div><div class="bi-btns"><button type="button"></button></div>`;
      row.querySelector('b').textContent = r.name;
      row.querySelector('span').textContent = r.info;
      const b = row.querySelector('button');
      b.textContent = r.label;
      b.disabled = !!r.disabled;
      b.addEventListener('click', r.fn);
      list.appendChild(row);
    }
    list.scrollTop = keep;
    const box = $('talk-choices');
    box.innerHTML = '';
    for (const c of choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.label;
      b.disabled = !!c.disabled;
      b.addEventListener('click', c.fn);
      box.appendChild(b);
    }
  }

  const leave = { label: 'Leave', fn: () => close() };

  // ---- shops ----
  function shop(id) {
    const def = SHOPS[id];
    let tab = 'buy', note = def.greet;
    const draw = () => {
      const rows = [];
      if (tab === 'buy') {
        for (const name of def.stock) {
          rows.push({
            name, info: ITEMS[name].desc, label: `Buy ${price(name)}g`, disabled: hero.gold < price(name),
            fn: () => {
              if (hero.gold < price(name)) return;
              hero.gold -= price(name);
              hero.add(name);
              note = `Bought ${name} for ${price(name)} gold.`;
              log(note);
              sfx('playLoot');
              render();
              draw();
            },
          });
        }
      } else {
        for (const name of Object.keys(hero.inventory)) {
          if (!def.buys.includes(ITEMS[name].type)) continue;
          const n = hero.count(name);
          rows.push({
            name: `${name}${n > 1 ? ' ×' + n : ''}`, info: ITEMS[name].desc, label: `Sell ${sellPrice(name)}g`,
            fn: () => {
              hero.remove(name);
              hero.gold += sellPrice(name);
              note = `Sold ${name} for ${sellPrice(name)} gold.`;
              log(note);
              sfx('playLoot');
              render();
              draw();
            },
          });
        }
        if (!rows.length) note = 'You have nothing this shop wants to buy.';
      }
      show({
        text: note, rows,
        choices: [{ label: tab === 'buy' ? '💰 Sell items' : '🛒 Buy items', fn: () => { tab = tab === 'buy' ? 'sell' : 'buy'; note = tab === 'buy' ? def.greet : 'Show me what you are selling.'; draw(); } }, leave],
      });
    };
    draw();
  }

  // ---- tavern ----
  const BED_COST = 10;
  function keeper() {
    const C = window.Companions;
    const cur = C.current();
    show({
      text: `"Welcome to the Rusty Tankard! A warm bed is ${BED_COST} gold. Sleep soundly: nothing creeps in while you rest."${cur ? ` ${cur.name} is travelling with you.` : ' Looking for a travelling companion? Two regulars are for hire.'}`,
      choices: [
        { label: `🛏 Rent a bed (${BED_COST}g) — full Long Rest`, disabled: hero.gold < BED_COST, fn: sleep },
        { label: cur ? '🤝 Companions' : '🤝 Hire a companion', fn: companions },
        leave,
      ],
    });
  }

  function companions(note) {
    const C = window.Companions;
    const cur = C.current();
    const choices = [];
    for (const id of ['pip', 'bram']) {
      const d = C.DEFS[id];
      choices.push({
        label: `${d.icon} ${d.name} — ${d.cost}g${cur && cur.id === id ? ' (with you)' : ''}`,
        disabled: !!cur || hero.gold < d.cost,
        fn: () => {
          hero.gold -= d.cost;
          C.set(id);
          sfx('playLoot');
          log(`${d.name} joins your party!`);
          render();
          if (window.Save) window.Save.auto();
          companions(`${d.name} grins and picks up their gear. "Lead the way!"`);
        },
      });
    }
    if (cur) {
      choices.push({
        label: `👋 Part ways with ${cur.name}`,
        fn: () => { const n = cur.name; C.set(null); log(`${n} stays behind at the Rusty Tankard.`); companions(`${n} waves goodbye.`); },
      });
    }
    choices.push({ label: 'Back', fn: keeper }, leave);
    const lines = ['pip', 'bram', 'pup'].map((id) => `${C.DEFS[id].icon} ${C.DEFS[id].name}: ${C.DEFS[id].blurb}`).join('\n');
    show({
      text: `${typeof note === 'string' ? note + '\n\n' : ''}You can have one companion at a time. They roll a d6 each combat round.\n${lines}${C.pupFreed ? '' : '\n(The pup is rumored to be tangled in a snare somewhere in the Whispering Woods.)'}`,
      choices,
    });
  }
  function sleep() {
    if (hero.gold < BED_COST) return;
    hero.gold -= BED_COST;
    window.Game.innRest();
    show({ text: 'You sleep like a log. HP, spell slots and class abilities are fully restored, and no monsters returned while you slept.', choices: [leave] });
  }

  function bard() {
    show({
      text: '"A tune for a weary traveler? Pip never plays the same song twice!"',
      choices: [
        { label: '🎵 Listen to a song', fn: () => { sfx('playLoot'); show({ text: RUMORS[rumor++ % RUMORS.length], choices: [{ label: 'Back', fn: bard }, leave] }); } },
        {
          label: '🪙 Tip 5g for a blessing', disabled: hero.gold < 5 || hero.inspire,
          fn: () => {
            hero.gold -= 5;
            hero.inspire = true;
            log('Pip strums a rousing chord: your next attack roll or skill check gets +1d6 (Inspiration).');
            sfx('playHeal');
            render();
            show({ text: '"Go forth and be legendary!" You feel inspired.', choices: [leave] });
          },
        },
        leave,
      ],
    });
  }

  // ---- notice board ----
  function board() {
    if (!quest) {
      show({
        text: 'Requests pinned to the board. Pick one; new ones appear whenever you finish.',
        choices: [
          ...Object.entries(QUESTS).map(([id, q]) => ({
            label: `${q.title}: slay ${q.need} ${q.plural} — ${q.gold}g + ${q.xp} XP`,
            fn: () => {
              quest = { id, have: 0 };
              log(`Quest accepted: ${q.title} (${q.need} ${q.plural}).`);
              toast(`📋 Quest: ${q.title}`);
              if (window.Save) window.Save.auto();
              board();
            },
          })),
          leave,
        ],
      });
      return;
    }
    const q = QUESTS[quest.id];
    if (quest.have >= q.need) {
      show({
        text: `${q.title}: complete! Reward ${q.gold} gold and ${q.xp} XP.`,
        choices: [{
          label: '✅ Turn in quest',
          fn: () => {
            hero.gold += q.gold;
            window.HUD.stats.gold += q.gold;
            quest = null;
            log(`Quest complete! +${q.gold} gold.`);
            sfx('playLoot');
            window.HUD.gainXp(q.xp, 'quest');
            if (window.Save) window.Save.auto();
            board();
          },
        }, leave],
      });
      return;
    }
    show({
      text: `${q.title}: ${q.blurb} Slain ${quest.have}/${q.need} ${q.plural}. Reward ${q.gold}g + ${q.xp} XP.`,
      choices: [{ label: '✖ Abandon quest', fn: () => { quest = null; log(`Quest abandoned: ${q.title}.`); board(); } }, leave],
    });
  }

  function talk(kind) {
    const npc = NPCS[kind];
    if (!npc) return;
    open(npc);
    if (kind === 'keeper') keeper();
    else if (kind === 'bard') bard();
    else if (kind === 'board') board();
    else shop(kind);
  }

  function onKill(type) {
    if (!quest) return;
    const q = QUESTS[quest.id];
    if (q.foe !== type || quest.have >= q.need) return;
    quest.have++;
    log(`Quest: ${q.title} ${quest.have}/${q.need}.`);
    if (quest.have >= q.need) toast(`📋 ${q.title} complete! Return to the notice board.`);
  }

  // ---- save integration ----
  function state() { return { quest: quest ? { ...quest } : null }; }
  function cleanState(s) {
    const q = s && s.quest;
    if (!q || !QUESTS[q.id] || !Number.isInteger(q.have) || q.have < 0 || q.have > QUESTS[q.id].need) return { quest: null };
    return { quest: { id: q.id, have: q.have } };
  }
  function setState(s) { quest = cleanState(s).quest; }

  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && current) close(); });

  window.Town = { talk, onKill, state, cleanState, setState, NPCS, SHOPS, get active() { return !!current; } };
})();
