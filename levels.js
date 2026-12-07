// The 30 levels. Authored on a 24 x 13.5 grid of 40px tiles, converted to pixels by build().
// Floor surface is row 12, so a character can climb 2 rows per jump but not 3.
(function (root) {
  const LB = root.LB = root.LB || {};
  const T = 40;

  function build(s) {
    const L = {
      name: s.name, tip: s.tip || '', loopSeconds: s.loop || 14, maxGhosts: s.ghosts,
      spawn: { x: s.spawn[0] * T + 20, y: s.spawn[1] * T },
      solids: [
        { x: 0, y: 0, w: 960, h: T }, { x: 0, y: 480, w: 960, h: 60 },
        { x: 0, y: T, w: T, h: 440 }, { x: 920, y: T, w: T, h: 440 }
      ],
      ledges: (s.ledges || []).map(([c, r, w]) => ({ x: c * T, y: r * T, w: w * T })),
      spikes: (s.spikes || []).map(([c, r, w]) => ({ x: c * T, y: r * T - 14, w: w * T, h: 14 })),
      plates: (s.plates || []).map(([ch, c, r]) => ({ ch, x: c * T - 4, y: r * T, w: 48 })),
      switches: (s.switches || []).map(([ch, c, r, secs]) => ({ ch, x: c * T + 20, y: r * T, secs })),
      doors: [],
      lasers: (s.lasers || []).map(l => ({
        x: l.c * T + 16, y: l.r * T, w: 8, h: l.len * T,
        off: l.off || null, period: l.period || 0, on: l.on || 0, phase: l.phase || 0
      })),
      movers: (s.movers || []).map(m => ({
        x: m.c * T, y: m.r * T, w: m.w * T, tx: m.to[0] * T, ty: m.to[1] * T,
        ch: m.ch || null, speed: m.speed || 100, period: m.period || 0, phase: m.phase || 0
      })),
      exit: { x: s.exit[0] * T - 16, y: s.exit[1] * T - 100, w: 72, h: 100, ch: s.exit[2] || null }
    };
    (s.blocks || []).forEach(([c, r, w, h]) =>
      L.solids.push({ x: c * T, y: r * T, w: w * T, h: h * T, crate: w === 1 && h === 1 && r === 11 }));
    const door = ([ch, c, r, h]) => L.doors.push({ ch, x: c * T + 6, y: r * T, w: 28, h: h * T });
    // walls: [channel, column] = solid from the ceiling down to a 3-row barrier door on the floor
    (s.walls || []).forEach(([ch, c]) => {
      L.solids.push({ x: c * T, y: T, w: T, h: 8 * T });
      door([ch, c, 9, 3]);
    });
    (s.doors || []).forEach(door);
    return L;
  }

  const SPECS = [
    // ---- Chapter 1: First steps ----
    { name: 'First Echo', ghosts: 1, spawn: [10, 12], exit: [21, 12, 'a'],
      ledges: [[5, 10, 3], [1, 8, 4]], plates: [['a', 2, 8]], blocks: [[15, 11, 1, 1]],
      tip: 'Climb to the green plate, then press E to leave an echo on it.' },
    { name: 'Hold the Door', ghosts: 1, spawn: [8, 12], exit: [20, 12],
      plates: [['a', 3, 12]], walls: [['a', 14]],
      tip: 'Barrier A opens only while plate A is held.' },
    { name: 'High Ground', ghosts: 1, spawn: [12, 12], exit: [20, 12],
      ledges: [[8, 10, 3], [3, 8, 4]], plates: [['a', 4, 8]], walls: [['a', 15]],
      tip: 'Your echo can hold a plate in a high place.' },
    { name: 'Mind the Spikes', ghosts: 1, spawn: [14, 12], exit: [21, 12],
      spikes: [[8, 12, 3]], plates: [['a', 3, 12]], walls: [['a', 17]],
      tip: 'Spikes restart the current loop. Your echoes are kept.' },
    { name: 'Two Doors', ghosts: 2, spawn: [5, 12], exit: [20, 12],
      plates: [['a', 2, 12], ['b', 12, 12]], walls: [['a', 9], ['b', 16]],
      tip: 'Two echoes now. The second one can use the first one\'s help.' },

    // ---- Chapter 2: Many plates ----
    { name: 'Double Weight', ghosts: 2, spawn: [10, 12], exit: [14, 12, 'a'],
      plates: [['a', 2, 12], ['a', 21, 12]],
      tip: 'Both A plates must be held at the same time. Press Q to redo your last echo.' },
    { name: 'Split Levels', ghosts: 2, spawn: [9, 12], exit: [20, 12],
      ledges: [[4, 10, 3], [1, 8, 3]], plates: [['a', 2, 8], ['a', 12, 12]], walls: [['a', 16]] },
    { name: 'Relay', ghosts: 3, loop: 15, spawn: [5, 12], exit: [21, 12, 'c'],
      plates: [['a', 3, 12], ['b', 11, 12], ['c', 18, 12]], walls: [['a', 8], ['b', 15]],
      tip: 'Each echo opens the way for the next one.' },
    { name: 'The Tower', ghosts: 2, loop: 15, spawn: [12, 12], exit: [20, 4],
      ledges: [[8, 10, 3], [4, 8, 3], [8, 6, 3], [11, 4, 12], [3, 6, 4]],
      plates: [['a', 4, 6], ['a', 2, 12]], blocks: [[16, 1, 1, 1]], doors: [['a', 16, 2, 2]] },
    { name: 'Three Keys', ghosts: 3, spawn: [5, 12], exit: [17, 12, 'a'],
      ledges: [[7, 10, 3], [10, 8, 3]], plates: [['a', 2, 12], ['a', 11, 8], ['a', 21, 12]] },

    // ---- Chapter 3: Moving platforms ----
    { name: 'Powered Lift', ghosts: 1, spawn: [10, 12], exit: [20, 6],
      ledges: [[15, 6, 8]], plates: [['a', 3, 12]],
      movers: [{ c: 12, r: 12, w: 3, to: [12, 6], ch: 'a', speed: 100 }],
      tip: 'Plate A powers the lift.' },
    { name: 'The Ferry', ghosts: 1, spawn: [5, 12], exit: [21, 12],
      spikes: [[8, 12, 9]], movers: [{ c: 8, r: 11, w: 3, to: [14, 11], period: 6 }],
      plates: [['a', 3, 12]], walls: [['a', 19]],
      tip: 'Ride the platform. It follows the same timing every loop.' },
    { name: 'Up and Over', ghosts: 1, spawn: [12, 12], exit: [20, 12],
      movers: [{ c: 2, r: 12, w: 3, to: [2, 6], period: 6 }], ledges: [[5, 6, 6]],
      plates: [['a', 9, 6]], walls: [['a', 15]] },
    { name: 'Two Lifts', ghosts: 2, loop: 18, spawn: [8, 12], exit: [21, 4],
      plates: [['a', 2, 12], ['b', 13, 8]], ledges: [[12, 8, 6], [21, 4, 2]],
      movers: [{ c: 9, r: 12, w: 3, to: [9, 8], ch: 'a', speed: 150 }, { c: 18, r: 8, w: 3, to: [18, 4], ch: 'b', speed: 220 }],
      tip: 'A lift leaves as soon as its plate is held. Have your echo wait while you board.' },
    { name: 'Spike Gallery', ghosts: 1, loop: 18, spawn: [4, 12], exit: [21, 12],
      spikes: [[6, 12, 12]],
      movers: [{ c: 6, r: 11, w: 3, to: [9, 11], period: 5 }, { c: 12, r: 11, w: 3, to: [15, 11], period: 5 }],
      plates: [['a', 2, 12]], walls: [['a', 19]] },

    // ---- Chapter 4: Timed switches ----
    { name: 'Countdown', ghosts: 1, spawn: [8, 12], exit: [21, 12],
      switches: [['a', 2, 12, 1.2]], walls: [['a', 18]],
      tip: 'A timed switch stays on briefly. Have your echo wait, then press it while you are at the door.' },
    { name: 'Perfect Timing', ghosts: 2, loop: 15, spawn: [7, 12], exit: [21, 12],
      ledges: [[11, 10, 2]], switches: [['a', 1, 12, 0.9], ['b', 11, 10, 0.8]], walls: [['a', 10], ['b', 19]] },
    { name: 'Hurry Up', ghosts: 1, spawn: [10, 12], exit: [21, 12, 'a'],
      ledges: [[1, 10, 3]], switches: [['a', 2, 10, 2]] },
    { name: 'Lift Timer', ghosts: 1, spawn: [7, 12], exit: [20, 6],
      ledges: [[17, 6, 6]], switches: [['a', 2, 12, 4]],
      movers: [{ c: 14, r: 12, w: 3, to: [14, 6], ch: 'a', speed: 140 }],
      tip: 'Be on the lift before your echo presses the switch.' },
    { name: 'Chain Reaction', ghosts: 2, loop: 15, spawn: [5, 12], exit: [21, 12],
      plates: [['a', 3, 12]], switches: [['b', 11, 12, 0.9]], walls: [['a', 8], ['b', 19]] },

    // ---- Chapter 5: Lasers ----
    { name: 'Red Light', ghosts: 1, spawn: [7, 12], exit: [20, 12],
      plates: [['a', 3, 12]], blocks: [[13, 1, 1, 8]], lasers: [{ c: 13, r: 9, len: 3, off: 'a' }],
      tip: 'Lasers restart your loop. Plate A switches this one off.' },
    { name: 'Blink', ghosts: 1, loop: 16, spawn: [4, 12], exit: [21, 12],
      plates: [['a', 2, 12]], walls: [['a', 18]],
      blocks: [[8, 1, 1, 8], [11, 1, 1, 8], [14, 1, 1, 8]],
      lasers: [{ c: 8, r: 9, len: 3, period: 2.4, on: 1.1 }, { c: 11, r: 9, len: 3, period: 2.4, on: 1.1, phase: 0.8 },
               { c: 14, r: 9, len: 3, period: 2.4, on: 1.1, phase: 1.6 }],
      tip: 'Some lasers blink. Wait for the gap.' },
    { name: 'Grid Control', ghosts: 2, loop: 15, spawn: [5, 12], exit: [20, 12],
      plates: [['a', 2, 12], ['b', 12, 12]], blocks: [[8, 1, 1, 8], [16, 1, 1, 8]],
      lasers: [{ c: 8, r: 9, len: 3, off: 'a' }, { c: 16, r: 9, len: 3, off: 'b' }] },
    { name: 'Sky Beam', ghosts: 1, loop: 15, spawn: [5, 12], exit: [21, 6],
      ledges: [[8, 10, 3], [12, 8, 3], [16, 6, 7]], plates: [['a', 2, 12]],
      lasers: [{ c: 18, r: 1, len: 5, off: 'a' }] },
    { name: 'Laser Lab', ghosts: 2, loop: 16, spawn: [9, 12], exit: [20, 12],
      ledges: [[6, 10, 2], [2, 8, 3]], plates: [['a', 2, 12], ['a', 3, 8]],
      blocks: [[12, 1, 1, 8], [16, 1, 1, 8]],
      lasers: [{ c: 12, r: 9, len: 3, period: 2.4, on: 1.1 }, { c: 16, r: 9, len: 3, off: 'a' }] },

    // ---- Chapter 6: Breaking the loop ----
    { name: 'Crossing', ghosts: 2, loop: 18, spawn: [6, 12], exit: [22, 12],
      ledges: [[1, 10, 3]], plates: [['a', 2, 10], ['a', 4, 12]],
      spikes: [[8, 12, 7]], movers: [{ c: 8, r: 11, w: 3, to: [12, 11], period: 5 }],
      walls: [['a', 17]], blocks: [[19, 1, 1, 8]], lasers: [{ c: 19, r: 9, len: 3, period: 2.4, on: 1.1 }] },
    { name: 'Remote Trigger', ghosts: 2, loop: 18, spawn: [10, 12], exit: [21, 12],
      plates: [['a', 2, 12]], movers: [{ c: 5, r: 12, w: 3, to: [5, 6], ch: 'a' }],
      ledges: [[8, 6, 5]], switches: [['b', 11, 6, 0.7]], walls: [['b', 18]] },
    { name: 'Triple Threat', ghosts: 3, loop: 18, spawn: [5, 12], exit: [21, 12, 'c'],
      plates: [['a', 2, 12], ['b', 11, 10], ['c', 17, 12]], ledges: [[10, 10, 3]],
      blocks: [[8, 1, 1, 8], [19, 1, 1, 8]], walls: [['b', 14]],
      lasers: [{ c: 8, r: 9, len: 3, off: 'a' }, { c: 19, r: 9, len: 3, period: 2.4, on: 1.1 }] },
    { name: 'The Grand Lift', ghosts: 3, loop: 18, spawn: [8, 12], exit: [21, 6],
      ledges: [[3, 10, 3], [13, 6, 10]], plates: [['a', 2, 12], ['a', 4, 10], ['b', 14, 6]],
      movers: [{ c: 10, r: 12, w: 3, to: [10, 6], ch: 'a' }], lasers: [{ c: 17, r: 1, len: 5, off: 'b' }] },
    { name: 'Loop Breaker', ghosts: 3, loop: 20, spawn: [5, 12], exit: [21, 6],
      plates: [['a', 2, 12], ['b', 11, 12]], walls: [['a', 7]],
      ledges: [[8, 10, 2], [15, 6, 8]], switches: [['c', 9, 10, 2]],
      movers: [{ c: 12, r: 12, w: 3, to: [12, 6], ch: 'b' }],
      blocks: [[18, 1, 1, 2]], doors: [['c', 18, 3, 3]],
      tip: 'Everything you have learned. Break the loop.' }
  ];

  LB.CHAPTERS = ['First Steps', 'Heavy Plates', 'Moving Parts', 'Against the Clock', 'Laser Wing', 'The Core'];
  LB.LEVELS = SPECS.map(build);
})(typeof window !== 'undefined' ? window : globalThis);
