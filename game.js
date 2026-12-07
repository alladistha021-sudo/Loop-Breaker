// Game states, menus, progression, HUD, hints and the fixed-timestep main loop.
(function () {
  const LB = window.LB;
  const $ = id => document.getElementById(id);
  const STEP = 1 / LB.TICK;
  const COUNT = LB.LEVELS.length;
  const SAVE = 'lb-progress';
  const renderer = new LB.Renderer($('game'));
  const screens = ['menu', 'levels', 'help', 'pause', 'win'];

  // checkpoint: unlocked levels and best times are saved after every level
  let progress = { unlocked: 1, best: [] };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE));
    if (s && s.unlocked >= 1 && Array.isArray(s.best)) progress = s;
  } catch (e) {}
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(progress)); } catch (e) {} };

  let index = Math.min(progress.unlocked, COUNT) - 1;
  let world = new LB.World(LB.LEVELS[index]);
  let state = 'menu', acc = 0, last = 0, clock = 0, rewind = 0, winT = -1, helpReturn = 'menu', portraitOk = false;
  let touchUsed = matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 1 && !matchMedia('(pointer: fine)').matches);

  function layout() {
    const app = $('app'), portrait = innerHeight > innerWidth;
    const reserve = touchUsed && portrait ? 120 : 0;
    const w = Math.floor(Math.min(app.clientWidth, (app.clientHeight - reserve) * 16 / 9));
    const h = Math.round(w * 9 / 16);
    $('stage').style.width = w + 'px';
    $('stage').style.height = h + 'px';
    renderer.resize(w, h);
    const ask = touchUsed && portrait && !portraitOk;
    $('rotate').hidden = !ask;
    if (ask && state === 'play') show('pause');
  }

  function show(next) {
    state = next;
    screens.forEach(s => { $(s).hidden = s !== next; });
    const inRoom = next === 'play' || next === 'pause';
    $('hud').hidden = $('hint').hidden = !inRoom;
    $('touch').hidden = !(touchUsed && next === 'play');
    document.body.classList.toggle('touching', touchUsed);
    LB.input.clear();
    // gameplayStart is sent on the first input (see tick), as Poki asks
    if (next !== 'play') LB.poki.gameplayStop();
    if (next === 'menu') $('btnPlay').textContent = progress.unlocked > 1 ? `Continue: level ${Math.min(progress.unlocked, COUNT)}` : 'Play';
    if (next === 'levels') buildGrid();
  }

  const fmt = ticks => {
    const t = Math.round(ticks / LB.TICK * 10), m = Math.floor(t / 600);
    return m + ':' + ((t % 600) / 10).toFixed(1).padStart(4, '0');
  };

  function buildGrid() {
    $('grid').replaceChildren(...LB.LEVELS.map((level, i) => {
      const b = document.createElement('button'), small = document.createElement('small');
      b.textContent = i + 1;
      b.title = level.name;
      b.disabled = i >= progress.unlocked;
      small.textContent = progress.best[i] ? fmt(progress.best[i]) : '';
      if (progress.best[i]) b.className = 'done';
      b.append(small);
      b.addEventListener('click', () => { LB.audio.unlock(); LB.audio.play('click'); load(i); });
      return b;
    }));
  }

  function load(i) {
    index = i;
    world = new LB.World(LB.LEVELS[i]);
    $('hudLevel').textContent = i + 1;
    $('hudName').textContent = LB.LEVELS[i].name;
    restart();
  }
  function clearEffects() { renderer.parts = []; rewind = 0; winT = -1; acc = 0; }
  function restart() {
    world.reset();
    clearEffects();
    renderer.bgFor = null;
    show('play');
  }
  const confetti = (x, y, n) => ['#b46bff', '#ff8a2a', '#4dff9a', '#58c8ff'].forEach(c => renderer.burst(x, y, c, n));

  function onEvents(events) {
    for (const e of events) {
      LB.audio.play(e);
      if (e === 'loop') rewind = 1;
      if (e === 'die') { rewind = 0.6; renderer.burst(world.deathAt.x, world.deathAt.y, '#ff8a2a', 26); }
      if (e === 'plateDown' || e === 'switch') {
        const all = world.level.plates.filter((p, i) => world.plates[i]);
        all.forEach(p => renderer.burst(p.x + p.w / 2, p.y - 6, '#4dff9a', 5));
      }
      if (e === 'win') {
        winT = 0;
        LB.poki.gameplayStop();
        const d = world.level.exit;
        confetti(d.x + d.w / 2, d.y + 40, 30);
        const best = progress.best[index];
        if (!best || world.totalTicks < best) progress.best[index] = world.totalTicks;
        progress.unlocked = Math.max(progress.unlocked, Math.min(COUNT, index + 2));
        save();
      }
    }
  }
  const canAct = () => state === 'play' && !rewind && winT < 0;
  function endLoopNow() {
    if (!canAct() || !world.moved) return;
    LB.audio.play('loop');
    world.endLoop();
    rewind = 1;
    LB.input.clear();
  }
  function undo() {
    if (!canAct() || !world.undoEcho()) return;
    LB.audio.play('loop');
    rewind = 0.6;
    LB.input.clear();
  }

  function finish() {
    const finalLevel = index === COUNT - 1;
    $('winTitle').textContent = finalLevel ? 'You broke the loop!' : `Level ${index + 1} complete`;
    let text = `Time ${fmt(world.totalTicks)}  ·  Best ${fmt(progress.best[index])}  ·  ${world.loop} loops`;
    if (finalLevel) {
      const total = progress.best.reduce((a, b) => a + (b || 0), 0);
      text = `The laboratory door is open and the robot is free. Sum of your best times: ${fmt(total)}.`;
    } else if (index % 5 === 4) text += `  ·  Checkpoint: ${LB.CHAPTERS[(index + 1) / 5]} unlocked`;
    $('winStats').textContent = text;
    $('btnNext').hidden = finalLevel;
    show('win');
  }

  // Short guidance that follows what is happening in the room.
  function hintText() {
    const L = world.level, tl = world.timeline;
    const key = (k, label) => touchUsed ? `tap ${label}` : `press ${k}`;
    if ((!L.exit.ch || world.on[L.exit.ch]) && (L.exit.ch || index < 2) && tl.ghosts.length) return 'The exit is open. Get to the purple door!';
    if (index === 0) {
      if (world.plates[0] && !tl.ghosts.length) return `The exit opens while the plate is held. Now ${key('E', 'End loop')}.`;
      if (tl.ghosts.length) return 'Your echo is repeating you. Head to the purple door.';
    }
    if (tl.full) return `All echoes in place. This run is yours. To redo one, ${key('Q', 'Undo echo')}.`;
    if (L.tip && !tl.ghosts.length) return L.tip;
    if (tl.ghosts.length) return `Echo ${tl.ghosts.length + 1} of ${tl.maxGhosts}: ${key('E', 'End loop')} when it is in place.`;
    return `${L.name}. You have ${tl.maxGhosts} echo${tl.maxGhosts > 1 ? 'es' : ''} here.`;
  }
  let hud = '';
  function updateHud() {
    const left = Math.ceil((world.loopTicks - world.tick) / LB.TICK);
    const text = [index, fmt(world.totalTicks), world.loop, left, world.timeline.ghosts.length, hintText()];
    const key = text.join('|');
    $('hudBar').style.transform = `scaleX(${1 - world.tick / world.loopTicks})`;
    if (key === hud) return;
    hud = key;
    $('hudTime').textContent = text[1];
    $('hudLoop').textContent = text[2];
    $('hudLeft').textContent = left + 's';
    $('hudGhosts').textContent = text[4] + '/' + world.level.maxGhosts;
    $('hint').textContent = text[5];
  }

  function tick(dt) {
    clock += dt;
    if (state === 'play') {
      if (rewind > 0) { rewind = Math.max(0, rewind - dt / 0.6); acc = 0; LB.input.dropPress(); }
      else {
        acc = Math.min(acc + dt, STEP * 5); // never spiral on slow machines
        while (acc >= STEP && !rewind && !world.won) {
          acc -= STEP;
          const input = LB.input.read();
          if (input.left || input.right || input.jumpPressed) LB.poki.gameplayStart();
          onEvents(world.step(input));
        }
      }
      if (winT >= 0) { winT += dt; if (winT > 1.3) finish(); }
      updateHud();
    } else if (state === 'win') {
      winT += dt;
      if (index === COUNT - 1 && Math.random() < dt * 3) confetti(150 + Math.random() * 660, 80 + Math.random() * 200, 10);
    }
    const inRoom = state === 'play' || state === 'pause';
    renderer.draw(world, { t: clock, dt: state === 'pause' ? 0 : dt, rewind: inRoom ? rewind : 0, winT,
      menu: !inRoom && state !== 'win' });
  }
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    requestAnimationFrame(frame);
  }

  function syncMute() {
    document.querySelectorAll('.mute').forEach(b => { b.textContent = 'Sound: ' + (LB.audio.muted ? 'off' : 'on'); });
  }
  let advancing = false;
  function nextLevel() {
    if (advancing || index >= COUNT - 1) return;
    advancing = true;
    LB.poki.commercialBreak().then(() => { advancing = false; load(index + 1); });
  }
  function act(name) {
    if (name === 'play') load(Math.min(progress.unlocked, COUNT) - 1);
    else if (name === 'restart') restart();
    else if (name === 'next') nextLevel();
    else if (name === 'resume') { acc = 0; show('play'); }
    else if (name === 'menu' || name === 'levels') { world.reset(); clearEffects(); show(name); }
    else if (name === 'help') { helpReturn = state; show('help'); }
    else if (name === 'back') show(helpReturn);
    else if (name === 'mute') { LB.audio.toggle(); syncMute(); }
  }
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
    LB.audio.unlock(); LB.audio.play('click'); b.blur(); act(b.dataset.act);
  }));
  const hudButton = (id, fn) => $(id).addEventListener('click', e => { e.currentTarget.blur(); fn(); });
  hudButton('btnLoop', endLoopNow);
  hudButton('btnUndo', undo);
  hudButton('btnRestart', () => { if (winT < 0) restart(); });
  hudButton('btnPause', () => { if (state === 'play' && winT < 0) show('pause'); });
  $('btnPortrait').addEventListener('click', () => { portraitOk = true; layout(); });

  LB.input.inGame = () => state === 'play';
  LB.input.onCommand = cmd => {
    if (cmd === 'mute') act('mute');
    else if (cmd === 'restart' && ((state === 'play' && winT < 0) || state === 'pause' || state === 'win')) restart();
    else if (cmd === 'loop') endLoopNow();
    else if (cmd === 'undo') undo();
    else if (cmd === 'next' && state === 'win') nextLevel();
    else if (cmd === 'pause') {
      if (state === 'play' && winT < 0) show('pause');
      else if (state === 'pause') act('resume');
      else if (state === 'help') act('back');
      else if (state === 'levels') act('menu');
    }
  };
  const autoPause = () => { if (state === 'play' && winT < 0) show('pause'); else LB.input.clear(); };
  addEventListener('blur', autoPause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { autoPause(); LB.audio.suspend(); }
  });
  addEventListener('pointerdown', e => {
    LB.audio.unlock();
    // only reveal the touch controls: re-running show() would rebuild the level grid mid-tap
    if (e.pointerType === 'touch' && !touchUsed) {
      touchUsed = true;
      document.body.classList.add('touching');
      $('touch').hidden = state !== 'play';
      layout();
    }
  });
  addEventListener('keydown', () => LB.audio.unlock());
  addEventListener('resize', layout);

  syncMute();
  show('menu');
  layout();
  LB.poki.init();
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
})();
