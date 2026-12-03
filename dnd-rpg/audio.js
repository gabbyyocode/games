// 8-bit sound engine: everything is synthesized with Web Audio oscillators and noise, no audio files.
(() => {
  const PREF = 'dnd_rpg_audio_v1';
  const prefs = { muted: false, music: true };
  try {
    const s = JSON.parse(localStorage.getItem(PREF) || '{}');
    if (typeof s.muted === 'boolean') prefs.muted = s.muted;
    if (typeof s.music === 'boolean') prefs.music = s.music;
  } catch (e) { /* use defaults */ }
  const savePrefs = () => {
    try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) { /* storage unavailable */ }
  };

  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let mode = 'off', timer = 0, nextT = 0, step = 0;
  let lastStep = 0, lastBump = 0, lastDice = 0, foot = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = prefs.muted ? 0 : 1;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.55;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.11;
    musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  const live = () => !!ctx && ctx.state === 'running' && !prefs.muted;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function tone(type, f0, f1, t, dur, vol, bus) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(t, dur, vol, type, f0, f1) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(sfxBus);
    s.start(t);
    s.stop(t + dur + 0.03);
  }

  // ---- sound effects (delay is in seconds, so a sound can follow the dice clatter) ----
  function playStep(delay = 0) {
    if (!live()) return;
    const now = ctx.currentTime;
    if (now - lastStep < 0.07) return;
    lastStep = now;
    const t = now + delay;
    foot ^= 1;
    tone('triangle', foot ? 150 : 120, 70, t, 0.06, 0.12);
    noise(t, 0.04, 0.05, 'lowpass', 600, 300);
  }

  function playBump(delay = 0) {
    if (!live()) return;
    const now = ctx.currentTime;
    if (now - lastBump < 0.25) return;
    lastBump = now;
    const t = now + delay;
    tone('sine', 110, 45, t, 0.16, 0.5);
    noise(t, 0.1, 0.18, 'lowpass', 260, 120);
  }

  function playDice(delay = 0) {
    if (!live()) return;
    const now = ctx.currentTime;
    if (now - lastDice < 0.3) return;
    lastDice = now;
    const t = now + delay;
    for (let i = 0; i < 9; i++) {
      const f = 900 + Math.random() * 1900;
      tone('square', f, f, t + i * 0.045, 0.03, 0.07);
    }
  }

  function playAttack(delay = 0) {
    if (!live()) return;
    const t = ctx.currentTime + delay;
    tone('sawtooth', 180, 40, t, 0.2, 0.5);
    tone('square', 90, 40, t, 0.12, 0.25);
    noise(t, 0.12, 0.25, 'lowpass', 1800, 300);
  }

  function playMiss(delay = 0) {
    if (!live()) return;
    noise(ctx.currentTime + delay, 0.2, 0.22, 'bandpass', 500, 2600);
  }

  // Sparkling frequency-sweeping zap (Fire Bolt, Magic Missile, other attack spells).
  function playSpell(delay = 0) {
    if (!live()) return;
    const t = ctx.currentTime + delay;
    tone('sawtooth', 2000, 180, t, 0.28, 0.22);
    tone('square', 1400, 300, t + 0.03, 0.22, 0.12);
    [0.08, 0.14, 0.2].forEach((o) => {
      const f = 2400 + Math.random() * 1600;
      tone('sine', f, f, t + o, 0.05, 0.1);
    });
  }

  // Rising bubbly arpeggio (Cure Wounds, potions).
  function playHeal(delay = 0) {
    if (!live()) return;
    const t = ctx.currentTime + delay;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone('triangle', f, f * 1.02, t + i * 0.07, 0.16, 0.35));
  }

  // Two-tone coin chime.
  function playLoot(delay = 0) {
    if (!live()) return;
    const t = ctx.currentTime + delay;
    tone('square', 987.77, 987.77, t, 0.08, 0.25);
    tone('square', 1318.5, 1318.5, t + 0.08, 0.3, 0.25);
  }

  // Four-note ascending fanfare.
  function playLevelUp(delay = 0) {
    if (!live()) return;
    let t = ctx.currentTime + delay;
    [[523.25, 0.13], [659.25, 0.13], [783.99, 0.13], [1046.5, 0.45]].forEach(([f, d]) => {
      tone('square', f, f, t, d, 0.28);
      tone('triangle', f / 2, f / 2, t, d, 0.3);
      t += d;
    });
  }

  // ---- chiptune music: a gentle bassline for exploring, a faster tense one for combat ----
  const SONGS = {
    explore: {
      bpm: 80, bassWave: 'triangle', bassVol: 1.0, leadVol: 0.3,
      bass: [45, 0, 0, 45, 48, 0, 45, 0, 43, 0, 0, 43, 47, 0, 43, 0],
      lead: [0, 0, 69, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 64, 0],
    },
    combat: {
      bpm: 150, bassWave: 'square', bassVol: 0.45, leadVol: 0.28,
      bass: [45, 45, 57, 45, 45, 57, 45, 57, 43, 43, 55, 43, 43, 55, 43, 55],
      lead: [69, 0, 72, 0, 76, 0, 72, 0, 67, 0, 71, 0, 74, 0, 71, 0],
    },
    town: {
      bpm: 100, bassWave: 'triangle', bassVol: 1.0, leadVol: 0.3,
      bass: [48, 0, 55, 0, 52, 0, 55, 0, 48, 0, 55, 0, 53, 0, 50, 0],
      lead: [72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 77, 81, 0, 77, 74, 0],
    },
    tavern: {
      bpm: 150, bassWave: 'triangle', bassVol: 1.0, leadVol: 0.32,
      bass: [48, 0, 55, 0, 48, 0, 55, 0, 53, 0, 60, 0, 53, 0, 55, 0],
      lead: [76, 79, 81, 79, 76, 72, 74, 0, 76, 79, 81, 84, 81, 79, 76, 0],
    },
  };

  function tick() {
    if (!live() || mode === 'off' || !prefs.music) return;
    const song = SONGS[mode];
    const dur = 60 / song.bpm / 2;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
    while (nextT < ctx.currentTime + 0.35) {
      const i = step % song.bass.length;
      const b = song.bass[i], l = song.lead[i];
      if (b) tone(song.bassWave, midi(b), midi(b), nextT, dur * 0.9, song.bassVol, musicBus);
      if (l) tone('square', midi(l), midi(l), nextT, dur * 0.7, song.leadVol, musicBus);
      nextT += dur;
      step++;
    }
  }

  function applyMusic() {
    clearInterval(timer);
    timer = 0;
    if (!ctx || mode === 'off' || !prefs.music || prefs.muted) return;
    step = 0;
    nextT = ctx.currentTime + 0.08;
    timer = setInterval(tick, 80);
    tick();
  }

  function setMusic(m) {
    if (m === mode) return;
    mode = m;
    applyMusic();
  }

  // ---- mobile unlock: the context must be created/resumed inside a user gesture ----
  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === 'running') return;
    c.resume().then(() => {
      const o = c.createOscillator(), g = c.createGain();
      g.gain.value = 0;
      o.connect(g);
      g.connect(c.destination);
      o.start();
      o.stop(c.currentTime + 0.01);
      applyMusic();
    }).catch(() => { /* a later gesture will retry */ });
  }
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((ev) =>
    window.addEventListener(ev, unlock, { capture: true, passive: true }));

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume().catch(() => {});
  });

  // ---- UI ----
  function updateUi() {
    const b = document.getElementById('btn-mute');
    if (b) {
      b.textContent = prefs.muted ? '🔇' : '🔊';
      b.setAttribute('aria-label', prefs.muted ? 'Unmute sound' : 'Mute sound');
      b.setAttribute('aria-pressed', String(prefs.muted));
    }
    const m = document.getElementById('opt-music');
    if (m) m.textContent = `🎵 Music: ${prefs.music ? 'On' : 'Off'}`;
  }

  function setMuted(m) {
    prefs.muted = !!m;
    savePrefs();
    if (master) master.gain.setTargetAtTime(prefs.muted ? 0 : 1, ctx.currentTime, 0.02);
    applyMusic();
    updateUi();
  }

  function setMusicOn(on) {
    prefs.music = !!on;
    savePrefs();
    applyMusic();
    updateUi();
  }

  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) muteBtn.addEventListener('click', () => { setMuted(!prefs.muted); muteBtn.blur(); });
  const musicBtn = document.getElementById('opt-music');
  if (musicBtn) musicBtn.addEventListener('click', () => { setMusicOn(!prefs.music); musicBtn.blur(); });
  updateUi();

  window.Sfx = {
    playStep, playBump, playDice, playAttack, playMiss, playSpell, playHeal, playLoot, playLevelUp,
    setMusic, setMuted, setMusicOn, unlock,
    get muted() { return prefs.muted; },
    get musicOn() { return prefs.music; },
    get state() { return ctx ? ctx.state : 'none'; },
  };
})();
