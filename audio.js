// All sound is synthesised with WebAudio, so there are no audio files to licence or download.
(function () {
  const LB = window.LB;
  let ctx = null, master = null, musicTimer = null, step = 0, next = 0;
  let muted = false;
  try { muted = localStorage.getItem('lb-muted') === '1'; } catch (e) {}

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    jump: () => tone(240, 0.14, 'square', 0.09, 0, 520),
    land: () => tone(120, 0.07, 'triangle', 0.12, 0, 60),
    plateDown: () => { tone(440, 0.09, 'square', 0.1); tone(660, 0.14, 'square', 0.1, ctx.currentTime + 0.07); },
    plateUp: () => tone(330, 0.12, 'square', 0.07, 0, 180),
    doorOpen: () => tone(110, 0.4, 'sawtooth', 0.08, 0, 440),
    loop: () => tone(900, 0.45, 'sine', 0.16, 0, 120),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, ctx.currentTime + i * 0.12)),
    die: () => tone(300, 0.35, 'sawtooth', 0.14, 0, 50),
    switch: () => tone(880, 0.12, 'square', 0.09, 0, 1320),
    click: () => tone(600, 0.05, 'triangle', 0.1)
  };
  // Original 16-step ambient sequence
  const BASS = [55, 0, 0, 55, 0, 0, 65.4, 0, 49, 0, 0, 49, 0, 0, 58.3, 0];
  const LEAD = [220, 0, 330, 0, 262, 0, 0, 392, 196, 0, 294, 0, 247, 0, 370, 0];
  function schedule() {
    if (!ctx) return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.3) {
      const i = step++ % 16;
      if (BASS[i]) tone(BASS[i] * 2, 0.4, 'triangle', 0.09, next);
      if (LEAD[i]) tone(LEAD[i], 0.22, 'sine', 0.035, next);
      next += 0.22;
    }
  }
  LB.audio = {
    // must be called from a user gesture
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 1;
        master.connect(ctx.destination);
        musicTimer = setInterval(schedule, 100);
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    play(name) { if (ctx && !muted && SFX[name]) SFX[name](); },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 1;
      try { localStorage.setItem('lb-muted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    },
    suspend() { if (ctx) ctx.suspend(); },
    get muted() { return muted; }
  };
})();
