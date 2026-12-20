/* Tinsel Trivia — synthesized sound effects and Christmas music (Web Audio, no files needed).
   Music: an original arrangement of "Jingle Bells" (James Lord Pierpont, 1857 — public domain). */
const Sound = (() => {
  let ctx = null, master, sfxBus, musicBus, noiseBuf;
  let sfxOn = localStorage.getItem('tt_sfx') !== '0';
  let musicOn = false, musicTimer = null, nextNoteTime = 0, step = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  function tone(freq, t, dur, { type = 'sine', vol = 0.2, attack = 0.005, dest, slide } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function bell(freq, t, vol = 0.18, dest) {
    tone(freq, t, 1.2, { vol, dest });
    tone(freq * 2.76, t, 0.5, { vol: vol * 0.35, dest });
    tone(freq * 5.4, t, 0.25, { vol: vol * 0.15, dest });
  }
  function noise(t, dur, { vol = 0.15, freq = 6000, q = 1, dest } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  const SFX = {
    click() { const t = ctx.currentTime; tone(880, t, 0.08, { type: 'triangle', vol: 0.12 }); },
    select() { const t = ctx.currentTime; bell(hz(84), t, 0.12); bell(hz(91), t + 0.06, 0.1); },
    join() { const t = ctx.currentTime; [76, 79, 84, 88].forEach((n, i) => bell(hz(n), t + i * 0.07, 0.12)); noise(t, 0.35, { vol: 0.08, freq: 8000 }); },
    tick() { const t = ctx.currentTime; tone(1200, t, 0.05, { type: 'square', vol: 0.05 }); },
    tickUrgent() { const t = ctx.currentTime; tone(1500, t, 0.07, { type: 'square', vol: 0.09 }); tone(750, t, 0.07, { type: 'square', vol: 0.05 }); },
    whoosh() { const t = ctx.currentTime; const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.45); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 0.6); },
    lock() { const t = ctx.currentTime; tone(520, t, 0.12, { type: 'triangle', vol: 0.15 }); tone(780, t + 0.07, 0.15, { type: 'triangle', vol: 0.12 }); },
    correct() { const t = ctx.currentTime; [72, 76, 79, 84].forEach((n, i) => { tone(hz(n), t + i * 0.08, 0.35, { type: 'triangle', vol: 0.16 }); bell(hz(n + 12), t + i * 0.08, 0.06); }); },
    wrong() { const t = ctx.currentTime; tone(220, t, 0.35, { type: 'sawtooth', vol: 0.08, slide: 140 }); tone(207, t + 0.12, 0.4, { type: 'sawtooth', vol: 0.07, slide: 110 }); },
    reveal() { const t = ctx.currentTime; noise(t, 0.6, { vol: 0.12, freq: 7000, q: 0.8 }); [79, 83, 86].forEach((n, i) => bell(hz(n), t + 0.05 * i, 0.1)); },
    timeup() { const t = ctx.currentTime; tone(660, t, 0.18, { type: 'square', vol: 0.08 }); tone(440, t + 0.18, 0.3, { type: 'square', vol: 0.08 }); },
    fanfare() { const t = ctx.currentTime; const seq = [[67, 0], [72, .15], [76, .3], [79, .45], [76, .7], [79, .85], [84, 1.05]]; seq.forEach(([n, d]) => { tone(hz(n), t + d, 0.5, { type: 'sawtooth', vol: 0.07 }); tone(hz(n - 12), t + d, 0.5, { type: 'triangle', vol: 0.09 }); bell(hz(n + 12), t + d, 0.05); }); for (let i = 0; i < 16; i++) noise(t + i * 0.09, 0.08, { vol: 0.06, freq: 9000 }); },
    drum() { const t = ctx.currentTime; for (let i = 0; i < 18; i++) noise(t + i * 0.06, 0.07, { vol: 0.04 + i * 0.006, freq: 300, q: 0.6 }); },
  };

  function play(name) {
    if (!sfxOn || !init() || !SFX[name]) return;
    try { SFX[name](); } catch (e) { /* audio is best-effort */ }
  }

  /* ---------------- music sequencer ---------------- */
  const BPM = 150, BEAT = 60 / BPM;
  // melody as [midi, beats]; 0 = rest
  const A = [[76,.5],[76,.5],[76,1],[76,.5],[76,.5],[76,1],[76,.5],[79,.5],[72,.75],[74,.25],[76,2],
             [77,.5],[77,.5],[77,.75],[77,.25],[77,.5],[76,.5],[76,.5],[76,.25],[76,.25]];
  const MELODY = [...A, [76,.5],[74,.5],[74,.5],[76,.5],[74,1],[79,1],
                  ...A, [79,.5],[79,.5],[77,.5],[74,.5],[72,2],
                  // verse-ish bridge (simple original variation)
                  [67,.5],[76,.5],[74,.5],[72,.5],[67,1.5],[67,.25],[67,.25],[67,.5],[76,.5],[74,.5],[72,.5],[69,2],
                  [69,.5],[77,.5],[76,.5],[74,.5],[71,2],[79,.5],[79,.5],[77,.5],[74,.5],[76,2]];
  const BASS = [48, 55, 48, 55, 53, 48, 50, 55, 48, 55, 48, 55, 53, 48, 55, 48, 48, 55, 48, 55, 50, 57, 55, 50];
  let melIdx = 0, melTime = 0, beatCount = 0;

  function scheduler() {
    while (nextNoteTime < ctx.currentTime + 0.15) {
      // eighth-note grid
      const t = nextNoteTime;
      if (step % 2 === 0) { // beat
        const b = BASS[Math.floor(beatCount / 2) % BASS.length];
        tone(hz(b), t, BEAT * 0.9, { type: 'triangle', vol: 0.22, dest: musicBus });
        if (beatCount % 2 === 1) tone(hz(b + 12), t, BEAT * 0.5, { type: 'sine', vol: 0.08, dest: musicBus });
        beatCount++;
      }
      noise(t, 0.07, { vol: step % 2 ? 0.035 : 0.06, freq: 9000, q: 1.2, dest: musicBus }); // sleigh bells
      if (melTime <= 0) {
        const [n, d] = MELODY[melIdx];
        if (n) { bell(hz(n), t, 0.13, musicBus); tone(hz(n), t, d * BEAT * 0.9, { type: 'triangle', vol: 0.06, dest: musicBus }); }
        melTime += d * 2; // in eighths
        melIdx = (melIdx + 1) % MELODY.length;
      }
      melTime -= 1;
      step++;
      nextNoteTime += BEAT / 2;
    }
  }
  function startMusic() {
    if (!init()) return;
    musicOn = true;
    melIdx = 0; melTime = 0; step = 0; beatCount = 0;
    nextNoteTime = ctx.currentTime + 0.1;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(0.32, ctx.currentTime);
    clearInterval(musicTimer);
    musicTimer = setInterval(scheduler, 40);
  }
  function stopMusic() {
    musicOn = false;
    clearInterval(musicTimer); musicTimer = null;
  }
  return {
    init, play,
    get sfxOn() { return sfxOn; },
    get musicOn() { return musicOn; },
    setSfx(on) { sfxOn = on; localStorage.setItem('tt_sfx', on ? '1' : '0'); },
    toggleMusic() { musicOn ? stopMusic() : startMusic(); return musicOn; },
    duck(on) { if (ctx && musicBus) musicBus.gain.setTargetAtTime(on ? 0.12 : 0.32, ctx.currentTime, 0.3); },
  };
})();
