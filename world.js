// Deterministic game simulation at 60 ticks per second. No DOM access.
(function (root) {
  const LB = root.LB = root.LB || {};
  const TICK = 60, DT = 1 / TICK;
  const P = { w: 28, h: 40, speed: 260, accel: 2600, gravity: 2100, jump: 700, maxFall: 900,
              coyote: 6, buffer: 7 };
  LB.TICK = TICK;
  LB.PLAYER = P;

  const hit = (p, r) => p.x + P.w / 2 > r.x && p.x - P.w / 2 < r.x + r.w && p.y > r.y && p.y - P.h < r.y + r.h;
  const overX = (p, s) => p.x + P.w / 2 > s.x && p.x - P.w / 2 < s.x + s.w;

  class World {
    constructor(level) {
      this.level = level;
      this.loopTicks = Math.round(level.loopSeconds * TICK);
      this.timeline = new LB.Timeline(level.maxGhosts);
      this.recording = true;
      this.reset();
    }
    // Full restart: erases every recording.
    reset() {
      this.timeline.clear();
      this.totalTicks = 0;
      this.loop = 1;
      this.won = false;
      this.startLoop();
    }
    // Everything except the recordings returns to its initial state.
    startLoop() {
      const L = this.level;
      this.timeline.current = [];
      this.tick = 0;
      this.player = { x: L.spawn.x, y: L.spawn.y, vx: 0, vy: 0, face: 1, ground: true, anim: 0 };
      this.coyote = 0;
      this.buffer = 0;
      this.moved = false;
      this.ghosts = this.timeline.at(0);
      this.plates = L.plates.map(() => false);
      this.switchMask = L.switches.map(() => 0);
      this.timers = {};                       // channel -> ticks left
      this.on = {};                           // channel -> powered
      this.doors = L.doors.map(() => false);  // true = passable
      this.movers = L.movers.map(m => ({ x: m.x, y: m.y, py: m.y, w: m.w }));
      this.placeTimedMovers(0);
    }
    // End the loop, keeping it as a ghost if a slot is free. Returns true if a ghost was added.
    endLoop() {
      if (this.won) return false;
      const added = this.moved && this.timeline.commit();
      this.loop++;
      this.startLoop();
      return added;
    }
    undoEcho() {
      if (this.won || !this.timeline.undo()) return false;
      this.startLoop();
      return true;
    }
    // Snapshot of the live loop (not the recordings). Used by the level solver in tests.
    save() {
      return [this.tick, { ...this.player }, this.coyote, this.buffer, this.moved, this.plates.slice(),
        this.switchMask.slice(), { ...this.timers }, { ...this.on }, this.doors.slice(),
        this.movers.map(m => ({ ...m })), this.won, this.totalTicks, this.loop];
    }
    load(s) {
      [this.tick, , this.coyote, this.buffer, this.moved, , , , , , , this.won, this.totalTicks, this.loop] = s;
      this.player = { ...s[1] };
      this.plates = s[5].slice(); this.switchMask = s[6].slice(); this.timers = { ...s[7] };
      this.on = { ...s[8] }; this.doors = s[9].slice(); this.movers = s[10].map(m => ({ ...m }));
    }
    onPlate(a, plate) {
      return a.ground && Math.abs(a.y - plate.y) < 3 && a.x + P.w / 2 > plate.x + 6 && a.x - P.w / 2 < plate.x + plate.w - 6;
    }
    laserActive(l, tick = this.tick) {
      if (l.off && this.on[l.off]) return false;
      return !l.period || (tick * DT + l.phase) % l.period < l.on;
    }
    // Channel progress for door labels: [plates held, plates needed]
    count(ch) {
      let held = 0, need = 0;
      this.level.plates.forEach((p, i) => { if (p.ch === ch) { need++; if (this.plates[i]) held++; } });
      return [held, need];
    }
    placeTimedMovers(tick) {
      this.level.movers.forEach((m, i) => {
        if (!m.period) return;
        const u = ((tick * DT + m.phase) / m.period) % 1;
        const tri = u < 0.5 ? u * 2 : 2 - u * 2;
        const k = Math.max(0, Math.min(1, (tri - 0.2) / 0.6)); // pause at both ends
        const s = this.movers[i];
        s.x = m.x + (m.tx - m.x) * k; s.y = m.y + (m.ty - m.y) * k;
      });
    }
    updateMovers() {
      const p = this.player;
      const old = this.movers.map(s => ({ x: s.x, y: s.y }));
      this.placeTimedMovers(this.tick);
      this.level.movers.forEach((m, i) => {
        if (m.period) return;
        const s = this.movers[i];
        const tx = this.on[m.ch] ? m.tx : m.x, ty = this.on[m.ch] ? m.ty : m.y;
        const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy), step = m.speed * DT;
        if (d <= step) { s.x = tx; s.y = ty; } else { s.x += dx / d * step; s.y += dy / d * step; }
      });
      let carried = false;
      this.movers.forEach((s, i) => {
        const o = old[i];
        s.py = o.y;
        if (!carried && p.ground && Math.abs(p.y - o.y) < 0.5 && overX(p, { x: o.x, w: s.w })) {
          carried = true;
          p.y = s.y; s.py = s.y;
          this.moveX(p, s.x - o.x);
        }
      });
    }
    // input: {left, right, jump (held), jumpPressed (this tick)}
    step(input) {
      const events = [];
      if (this.won) return events;
      const L = this.level, p = this.player;
      this.updateMovers();

      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir || input.jumpPressed) this.moved = true;
      if (dir) p.face = dir;
      p.vx += Math.max(-P.accel * DT, Math.min(P.accel * DT, dir * P.speed - p.vx));

      this.coyote = p.ground ? P.coyote : Math.max(0, this.coyote - 1);
      this.buffer = input.jumpPressed ? P.buffer : Math.max(0, this.buffer - 1);
      if (this.buffer > 0 && this.coyote > 0) {
        p.vy = -P.jump; p.ground = false; this.coyote = 0; this.buffer = 0;
        events.push('jump');
      }
      // releasing jump early gives a shorter hop
      const g = (p.vy < 0 && !input.jump) ? P.gravity * 2 : P.gravity;
      p.vy = Math.min(P.maxFall, p.vy + g * DT);

      this.moveX(p, p.vx * DT);
      const wasGround = p.ground;
      this.moveY(p, p.vy * DT);
      if (p.ground && !wasGround) events.push('land');
      p.anim = p.ground && Math.abs(p.vx) > 20 ? p.anim + Math.abs(p.vx) * DT * 0.09 : 0;

      // Record first, then read ghosts for the same tick index, so a ghost at
      // tick N shows exactly what the player did at tick N of its loop.
      if (this.recording) this.timeline.record(p);
      this.ghosts = this.timeline.at(this.tick);
      this.updateCircuits([p, ...this.ghosts], events);
      this.tick++;
      this.totalTicks++;

      if (L.spikes.some(s => hit(p, s)) ||
          L.lasers.some(l => this.laserActive(l) && hit({ x: p.x, y: p.y - 3 }, l))) {
        events.push('die');
        this.deathAt = { x: p.x, y: p.y - 20 };
        this.loop++;
        this.startLoop(); // the failed attempt is discarded, ghosts are kept
        return events;
      }
      const d = L.exit;
      if ((!d.ch || this.on[d.ch]) && p.ground && p.x > d.x + 16 && p.x < d.x + d.w - 16 &&
          Math.abs(p.y - (d.y + d.h)) < 2) {
        this.won = true;
        events.push('win');
      } else if (this.tick >= this.loopTicks) {
        this.endLoop();
        events.push('loop');
      }
      return events;
    }
    updateCircuits(actors, events) {
      const L = this.level, p = this.player;
      L.plates.forEach((plate, i) => {
        const down = actors.some(a => this.onPlate(a, plate));
        if (down !== this.plates[i]) events.push(down ? 'plateDown' : 'plateUp');
        this.plates[i] = down;
      });
      for (const ch in this.timers) if (this.timers[ch] > 0) this.timers[ch]--;
      // a timed switch restarts its countdown each time any character newly touches it
      L.switches.forEach((s, i) => {
        let mask = 0;
        actors.forEach((a, n) => {
          if (Math.abs(a.x - s.x) < 24 && a.y > s.y - 24 && a.y - P.h < s.y) mask |= 1 << n;
        });
        if (mask & ~this.switchMask[i]) {
          this.timers[s.ch] = Math.round(s.secs * TICK);
          events.push('switch');
        }
        this.switchMask[i] = mask;
      });
      const on = {};
      L.plates.forEach((pl, i) => { on[pl.ch] = (pl.ch in on ? on[pl.ch] : true) && this.plates[i]; });
      for (const ch in this.timers) if (this.timers[ch] > 0) on[ch] = true;
      this.on = on;
      L.doors.forEach((d, i) => {
        // a door never closes on the player
        const open = !!on[d.ch] || (this.doors[i] && hit(p, d));
        if (open && !this.doors[i]) events.push('doorOpen');
        this.doors[i] = open;
      });
    }
    blockers() {
      const closed = this.level.doors.filter((d, i) => !this.doors[i]);
      return closed.length ? this.level.solids.concat(closed) : this.level.solids;
    }
    moveX(p, dx) {
      if (!dx) return;
      p.x += dx;
      for (const s of this.blockers()) {
        if (hit(p, s)) {
          p.x = dx > 0 ? s.x - P.w / 2 : s.x + s.w + P.w / 2;
          p.vx = 0;
        }
      }
    }
    moveY(p, dy) {
      const oldY = p.y;
      p.y += dy;
      p.ground = false;
      for (const s of this.blockers()) {
        if (!hit(p, s)) continue;
        if (dy > 0) { p.y = s.y; p.ground = true; } else p.y = s.y + s.h + P.h;
        p.vy = 0;
      }
      if (dy < 0) return;
      const land = (l, top) => {
        if (overX(p, l) && oldY <= top + 0.01 && p.y >= l.y) { p.y = l.y; p.vy = 0; p.ground = true; }
      };
      for (const l of this.level.ledges) land(l, l.y);
      for (const m of this.movers) land(m, m.py);
    }
  }
  LB.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
