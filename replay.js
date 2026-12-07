// Time-loop recording and playback.
// A recording is one state snapshot per fixed simulation tick, so a ghost
// reproduces position and timing exactly. Ghosts are not re-simulated, which
// means they cannot drift, get stuck, or diverge from what the player did.
(function (root) {
  const LB = root.LB = root.LB || {};

  const snapshot = a => ({ x: a.x, y: a.y, face: a.face, ground: a.ground, vy: a.vy, anim: a.anim });

  class Timeline {
    constructor(maxGhosts) { this.maxGhosts = maxGhosts; this.clear(); }
    clear() { this.ghosts = []; this.current = []; }
    record(actor) { this.current.push(snapshot(actor)); }
    get full() { return this.ghosts.length >= this.maxGhosts; }
    // Turn the current recording into a ghost. When every slot is used the
    // recording is thrown away, so earlier ghosts are never silently replaced.
    commit() {
      const keep = this.current.length > 0 && !this.full;
      if (keep) this.ghosts.push(this.current);
      this.current = [];
      return keep;
    }
    // Remove the newest ghost. Later ghosts depend on earlier ones, never the reverse.
    undo() { this.current = []; return !!this.ghosts.pop(); }
    // State of every ghost at a tick. After its recording ends a ghost holds its last pose.
    at(tick) {
      return this.ghosts.map(g => {
        if (tick < g.length) return g[tick];
        return Object.assign({}, g[g.length - 1], { vy: 0, anim: 0 });
      });
    }
  }
  LB.Timeline = Timeline;
})(typeof window !== 'undefined' ? window : globalThis);
