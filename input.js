// Keyboard and multi-touch input, merged into one state object.
(function () {
  const LB = window.LB;
  const MAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
                Space: 'jump', KeyW: 'jump', ArrowUp: 'jump' };
  const keys = new Set(), touches = new Map(); // touches: pointerId -> action
  let pressed = false;
  const held = name => [...keys].some(k => MAP[k] === name) || [...touches.values()].includes(name);

  LB.input = {
    read() {
      const s = { left: held('left'), right: held('right'), jump: held('jump'), jumpPressed: pressed };
      pressed = false;
      return s;
    },
    dropPress() { pressed = false; },
    clear() { keys.clear(); touches.clear(); pressed = false;
      document.querySelectorAll('#touch .down').forEach(b => b.classList.remove('down')); },
    onCommand: () => {},
    inGame: () => false
  };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (MAP[e.code]) {
      // keep the host page from scrolling; leave Space usable on menu buttons
      if (LB.input.inGame() || e.code.startsWith('Arrow')) e.preventDefault();
      if (MAP[e.code] === 'jump' && !e.repeat) pressed = true;
      keys.add(e.code);
    } else if (!e.repeat) {
      const cmd = { KeyR: 'restart', KeyE: 'loop', KeyQ: 'undo', Enter: 'next', KeyP: 'pause', Escape: 'pause', KeyM: 'mute' }[e.code];
      // Enter must still activate a focused button
      if (cmd && !(cmd === 'next' && e.target.tagName === 'BUTTON')) { e.preventDefault(); LB.input.onCommand(cmd); }
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));

  const pad = document.getElementById('touch');
  pad.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      touches.set(e.pointerId, btn.dataset.key);
      if (btn.dataset.key === 'jump') pressed = true;
      btn.classList.add('down');
      // release implicit capture so a thumb can slide off the button
      if (btn.hasPointerCapture(e.pointerId)) btn.releasePointerCapture(e.pointerId);
    });
    const up = e => { touches.delete(e.pointerId); btn.classList.remove('down'); };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => btn.addEventListener(t, up));
  });
  addEventListener('contextmenu', e => e.preventDefault());
})();
