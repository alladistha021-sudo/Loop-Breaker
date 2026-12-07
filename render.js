// Canvas drawing. Static scenery is drawn once to an offscreen canvas for low-end devices.
(function () {
  const LB = window.LB;
  const W = 960, H = 540;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function box(c, x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.stroke(); }
  }
  function glow(color, size) {
    const c = make(size, size), x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return c;
  }

  // Robot drawn with feet at (0,0)
  function robot(c, a, pal, t) {
    c.save();
    c.scale(a.face, 1);
    const air = !a.ground;
    const swing = air ? 0 : Math.sin(a.anim) * 6;
    const bob = air ? 0 : a.anim ? Math.abs(Math.cos(a.anim)) * 2 : Math.sin(t * 3) * 1;
    c.lineWidth = 2; c.lineJoin = 'round';
    box(c, -11 + swing, air ? -12 : -9, 9, air ? 8 : 9, 3, pal.dark, pal.line);
    box(c, 2 - swing, air ? -15 : -9, 9, air ? 8 : 9, 3, pal.dark, pal.line);
    c.translate(0, -bob);
    box(c, -12, -23, 24, 16, 6, pal.body, pal.line);
    box(c, -16, -45, 32, 24, 9, pal.body, pal.line);
    box(c, -9, -40, 23, 13, 6, pal.visor);
    const blink = (t % 3.4) < 0.12 ? 1.5 : 6;
    c.fillStyle = pal.eye;
    c.fillRect(-2, -34 - blink / 2, 4, blink);
    c.fillRect(7, -34 - blink / 2, 4, blink);
    c.strokeStyle = pal.line; c.beginPath(); c.moveTo(-4, -45); c.lineTo(-7, -52); c.stroke();
    c.fillStyle = pal.eye; c.beginPath(); c.arc(-7, -53, 3, 0, 7); c.fill();
    box(c, -5, -19, 8, 8, 4, pal.eye);
    box(c, -3 - swing * 0.5, air ? -26 : -20, 7, 12, 3, pal.dark, pal.line);
    c.restore();
  }
  const ORANGE = { body: '#ff8a2a', dark: '#d95f0e', line: '#6d2a00', visor: '#2a1c3a', eye: '#fff3b0' };
  const BLUE = { body: '#58c8ff', dark: '#2f8fd6', line: '#d6f3ff', visor: '#0d4a78', eye: '#eaffff' };

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.green = glow('rgba(77,255,154,.55)', 128);
      this.purple = glow('rgba(180,107,255,.6)', 256);
      this.sprite = make(160, 160); // ghosts are composed here, then blitted with transparency
      this.parts = [];
      this.doorAnim = [];
      this.scale = 1;
    }
    resize(cssW, cssH) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.scale = this.canvas.width / W;
      this.bgFor = null;
    }
    background(level) {
      const bg = make(this.canvas.width, this.canvas.height), c = bg.getContext('2d');
      c.scale(this.scale, this.scale);
      // each chapter has its own wall colour
      const tint = [[225, 'blue'], [200, 'teal'], [255, 'violet'], [190, 'cyan'], [330, 'red'], [275, 'core']];
      const hue = tint[Math.floor(Math.max(0, LB.LEVELS.indexOf(level)) / 5) % 6][0];
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `hsl(${hue},48%,16%)`); g.addColorStop(1, `hsl(${hue},44%,26%)`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.lineWidth = 2;
      for (let x = 40; x < 920; x += 110) for (let y = 40; y < 480; y += 110)
        box(c, x + 4, y + 4, 102, 102, 12, null, 'rgba(150,180,240,.12)');
      [[250, 130], [450, 130], [650, 130]].forEach(([x, y], i) => {
        box(c, x, y, 60, 140, 28, 'rgba(70,190,220,.10)', 'rgba(150,220,255,.22)');
        box(c, x - 6, y - 10, 72, 18, 6, 'rgba(60,76,125,.8)');
        box(c, x - 6, y + 132, 72, 18, 6, 'rgba(60,76,125,.8)');
        c.fillStyle = 'rgba(150,230,255,.2)';
        for (let b = 0; b < 6; b++) { c.beginPath(); c.arc(x + 14 + (b * 23 + i * 11) % 34, y + 28 + b * 17, 2 + b % 3, 0, 7); c.fill(); }
      });
      // moving platform tracks
      c.strokeStyle = 'rgba(190,210,255,.3)'; c.setLineDash([5, 8]);
      for (const m of level.movers) {
        c.beginPath(); c.moveTo(m.x + m.w / 2, m.y + 6); c.lineTo(m.tx + m.w / 2, m.ty + 6); c.stroke();
      }
      c.setLineDash([]);
      for (const s of level.solids) {
        if (s.crate) {
          box(c, s.x, s.y, s.w, s.h, 6, '#6c7bb0', '#c3ceff');
          c.beginPath(); c.moveTo(s.x + 8, s.y + 8); c.lineTo(s.x + s.w - 8, s.y + s.h - 8);
          c.moveTo(s.x + s.w - 8, s.y + 8); c.lineTo(s.x + 8, s.y + s.h - 8); c.stroke();
        } else {
          c.fillStyle = '#1b2547'; c.fillRect(s.x, s.y, s.w, s.h);
          c.fillStyle = '#2d3b69';
          for (let y = s.y; y < s.y + s.h - 8; y += 40) for (let x = s.x; x < s.x + s.w - 8; x += 40)
            c.fillRect(x + 5, y + 8, Math.min(30, s.x + s.w - x - 10), Math.min(24, s.y + s.h - y - 12));
          if (s.y >= 480) { c.fillStyle = '#7f94d6'; c.fillRect(s.x, s.y, s.w, 5); }
        }
      }
      for (const l of level.ledges) {
        box(c, l.x, l.y, l.w, 14, 5, '#46599a', '#9fb4f5');
        c.fillStyle = '#58c8ff';
        for (let x = l.x + 12; x < l.x + l.w - 8; x += 26) c.fillRect(x, l.y + 6, 10, 3);
      }
      for (const s of level.spikes) {
        c.fillStyle = '#ff7b8a'; c.beginPath();
        for (let x = s.x; x < s.x + s.w; x += 20) { c.moveTo(x, s.y + s.h); c.lineTo(x + 10, s.y); c.lineTo(x + 20, s.y + s.h); }
        c.fill();
      }
      this.bg = bg; this.bgFor = level;
      this.doorAnim = level.doors.map(() => 0);
    }
    badge(x, y, text, lit) {
      const c = this.ctx, w = Math.max(18, text.length * 8 + 10);
      c.lineWidth = 2;
      box(c, x - w / 2, y - 9, w, 18, 6, '#0d1530', lit ? '#4dff9a' : '#ff6b81');
      c.fillStyle = lit ? '#4dff9a' : '#ffd0d8';
      c.fillText(text, x, y + 1);
    }
    label(world, ch) {
      const [held, need] = world.count(ch);
      return ch.toUpperCase() + (need > 1 ? ` ${held}/${need}` : '');
    }
    exitDoor(world, t) {
      const c = this.ctx, d = world.level.exit, cx = d.x + d.w / 2;
      const open = !d.ch || world.on[d.ch] ? 1 : 0;
      if (open) c.drawImage(this.purple, cx - 100, d.y - 50, 200, 200);
      c.lineWidth = 4;
      box(c, d.x, d.y, d.w, d.h, 18, '#6f36b8', '#d9b0ff');
      box(c, d.x + 8, d.y + 10, d.w - 16, d.h - 12, 12, '#1a0b30');
      if (open) {
        c.strokeStyle = '#d9a8ff'; c.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const k = (t * 0.6 + i / 4) % 1;
          c.globalAlpha = 1 - k;
          c.beginPath(); c.ellipse(cx, d.y + d.h / 2 + 4, 4 + k * 24, 6 + k * 38, 0, 0, 7); c.stroke();
        }
        c.globalAlpha = 1;
      } else {
        c.fillStyle = '#9b54e8'; c.fillRect(d.x + 8, d.y + 10, d.w - 16, d.h - 12);
        c.fillStyle = '#5b259c'; c.fillRect(cx - 3, d.y + 10, 6, d.h - 12);
      }
      this.badge(cx, d.y - 12, d.ch ? this.label(world, d.ch) : 'EXIT', open);
    }
    mechanisms(world, t, dt) {
      const c = this.ctx, L = world.level;
      this.exitDoor(world, t);
      L.doors.forEach((d, i) => {
        const a = this.doorAnim[i] = Math.max(0, Math.min(1, this.doorAnim[i] + (world.doors[i] ? 5 : -5) * dt));
        c.fillStyle = '#0d1530'; c.fillRect(d.x - 3, d.y, d.w + 6, 5);
        const h = Math.max(8, d.h * (1 - a));
        c.fillStyle = '#e0a030'; c.fillRect(d.x, d.y, d.w, h);
        c.fillStyle = '#7a4d0c';
        for (let y = d.y + 10; y < d.y + h - 6; y += 18) c.fillRect(d.x + 3, y, d.w - 6, 6);
        this.badge(d.x + d.w / 2, d.y - 12, this.label(world, d.ch), world.doors[i]);
      });
      L.plates.forEach((p, i) => {
        const down = world.plates[i], h = down ? 4 : 9;
        c.globalAlpha = down ? 1 : 0.55 + Math.sin(t * 3) * 0.2;
        c.drawImage(this.green, p.x - 16, p.y - 40, p.w + 32, 66);
        c.globalAlpha = 1; c.lineWidth = 2;
        box(c, p.x + 6, p.y - h, p.w - 12, h, 3, down ? '#b8ffd6' : '#2fe07f', '#0b6b38');
        box(c, p.x, p.y - 3, p.w, 6, 3, '#1c2b50', '#4dff9a');
        this.badge(p.x + p.w / 2, p.y + 24, p.ch.toUpperCase(), down);
      });
      L.switches.forEach(s => {
        const left = (world.timers[s.ch] || 0) / (s.secs * LB.TICK);
        c.drawImage(this.green, s.x - 32, s.y - 48, 64, 64);
        c.lineWidth = 2;
        box(c, s.x - 4, s.y - 16, 8, 16, 2, '#1c2b50', '#4dff9a');
        c.fillStyle = left ? '#b8ffd6' : '#2fe07f';
        c.beginPath(); c.arc(s.x, s.y - 20, 10, 0, 7); c.fill();
        c.strokeStyle = '#ffffff'; c.lineWidth = 4;
        if (left) { c.beginPath(); c.arc(s.x, s.y - 20, 15, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); c.stroke(); }
        this.badge(s.x, s.y + 24, `${s.ch.toUpperCase()} ${s.secs}s`, left > 0);
      });
      world.movers.forEach((m, i) => {
        const spec = L.movers[i];
        c.lineWidth = 2;
        box(c, m.x, m.y, m.w, 14, 6, '#d7dcf5', '#5a679e');
        c.fillStyle = '#58c8ff';
        for (let x = m.x + 16; x < m.x + m.w - 8; x += 40) c.fillRect(x, m.y + 14, 10, 4 + Math.sin(t * 20 + x) * 2);
        if (spec.ch) this.badge(m.x + m.w / 2, m.y + 7, spec.ch.toUpperCase(), !!world.on[spec.ch]);
      });
      L.lasers.forEach(l => {
        const active = world.laserActive(l);
        const soon = !active && l.period && world.laserActive(l, world.tick + 24);
        c.fillStyle = '#c9d2f5'; c.fillRect(l.x - 8, l.y - 4, 24, 8);
        if (l.y + l.h < 480) c.fillRect(l.x - 8, l.y + l.h - 4, 24, 8);
        if (active) {
          c.fillStyle = 'rgba(255,60,90,.35)'; c.fillRect(l.x - 4, l.y, l.w + 8, l.h);
          c.fillStyle = '#ff3c5a'; c.fillRect(l.x + 1, l.y, l.w - 2, l.h);
          c.fillStyle = '#ffe0e6'; c.fillRect(l.x + 3, l.y, 2, l.h);
        } else {
          c.fillStyle = soon && Math.sin(t * 40) > 0 ? '#ffb0bd' : 'rgba(255,90,120,.22)';
          for (let y = l.y + 4; y < l.y + l.h; y += 14) c.fillRect(l.x + 3, y, 2, 6);
        }
        if (l.off) this.badge(l.x + 4, l.y + l.h - 16, l.off.toUpperCase(), !active);
      });
    }
    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 220;
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.5 + Math.random() * 0.9, color });
      }
    }
    // view: {t, dt, rewind (1..0), winT (seconds since win or -1), menu}
    draw(world, view) {
      const c = this.ctx, level = world.level, t = view.t;
      if (this.bgFor !== level) this.background(level);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(this.bg, 0, 0);
      c.setTransform(this.scale, 0, 0, this.scale, 0, 0);

      c.font = 'bold 11px Trebuchet MS, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      this.mechanisms(world, t, view.dt);

      // ghosts
      world.ghosts.forEach((g, i) => {
        const s = this.sprite.getContext('2d');
        s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, 160, 160);
        s.setTransform(2, 0, 0, 2, 80, 130);
        robot(s, g, BLUE, t + i);
        c.globalAlpha = 0.52 + Math.sin(t * 5 + i) * 0.07;
        c.drawImage(this.sprite, g.x - 40, g.y - 65, 80, 80);
        c.globalAlpha = 0.9; c.fillStyle = '#bfeaff';
        c.fillText(String(i + 1), g.x, g.y - 66);
        c.globalAlpha = 1;
      });

      // player; shrinks into the portal after winning
      const p = world.player, cx = level.exit.x + level.exit.w / 2;
      const k = view.winT < 0 ? 0 : Math.min(1, view.winT / 0.8);
      if (k < 1) {
        c.save();
        c.translate(p.x + (cx - p.x) * k, p.y - 20 * k);
        c.scale(1 - k, 1 - k);
        c.rotate(k * Math.PI * 2);
        robot(c, p, ORANGE, t);
        c.restore();
        if (view.winT < 0 && !view.menu) {
          c.fillStyle = '#ffd2a6';
          c.fillText('YOU', p.x, p.y - 66);
        }
      }

      for (const q of this.parts) {
        q.life -= view.dt; q.vy += 300 * view.dt; q.x += q.vx * view.dt; q.y += q.vy * view.dt;
        c.globalAlpha = Math.max(0, Math.min(1, q.life));
        c.fillStyle = q.color; c.fillRect(q.x - 3, q.y - 3, 6, 6);
      }
      c.globalAlpha = 1;
      this.parts = this.parts.filter(q => q.life > 0);

      if (view.rewind > 0) { // time-rewind flash
        c.fillStyle = `rgba(88,200,255,${view.rewind * 0.35})`; c.fillRect(0, 0, W, H);
        c.fillStyle = `rgba(220,245,255,${view.rewind * 0.5})`;
        for (let y = (t * 600) % 28; y < H; y += 28) c.fillRect(0, y, W, 3);
        c.globalAlpha = Math.min(1, view.rewind * 2); c.fillStyle = '#fff';
        c.font = 'bold 40px Trebuchet MS, sans-serif';
        c.fillText('REWIND', W / 2, H / 2);
        c.globalAlpha = 1;
      }
    }
  }
  LB.Renderer = Renderer;
})();
