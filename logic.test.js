// Run with: node tests/logic.test.js
const assert = require('assert');
['levels', 'replay', 'world'].forEach(f => require('../js/' + f + '.js'));
const LB = globalThis.LB;
const level = LB.LEVELS[0];
const idle = { left: false, right: false, jump: false, jumpPressed: false };

// Simple scripted pilot: walk toward x, jumping when told to.
function walk(w, x, jumpAt, log) {
  let held = 0;
  for (let i = 0; i < 400; i++) {
    const p = w.player;
    if (Math.abs(p.x - x) < 6 && p.ground) return true;
    const input = { left: p.x > x + 3, right: p.x < x - 3, jump: held > 0, jumpPressed: false };
    if (p.ground && jumpAt && jumpAt(p)) { input.jump = input.jumpPressed = true; held = 25; }
    held--;
    w.step(input);
    if (log) log.push({ x: w.player.x, y: w.player.y });
    if (w.won) return true;
  }
  return false;
}
const climb = (w, log) =>
  walk(w, 275, p => p.y === 470 && p.x < 380, log) && walk(w, 90, p => p.y === 390 && p.x < 275, log);
const toDoor = w => walk(w, level.door.x + 36, p => p.y === 470 && p.x > 535 && p.x < 590);
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok -', name); };

test('player can climb to the plate and it activates', () => {
  const w = new LB.World(level);
  assert(climb(w));
  assert.strictEqual(w.player.y, 310);
  assert.strictEqual(w.plates[0], true);
});
test('the exit cannot be used alone', () => {
  const w = new LB.World(level);
  climb(w);
  toDoor(w);
  assert.strictEqual(w.won, false);
  assert.strictEqual(w.door, 0);
});
test('ghost repeats every tick exactly, then holds its last pose', () => {
  const w = new LB.World(level), log = [];
  climb(w, log);
  assert(w.endLoop());
  log.forEach((s, i) => {
    w.step(idle);
    assert.strictEqual(w.ghosts[0].x, s.x, 'x at tick ' + i);
    assert.strictEqual(w.ghosts[0].y, s.y, 'y at tick ' + i);
  });
  for (let i = 0; i < 100; i++) w.step(idle);
  assert.strictEqual(w.ghosts[0].x, log[log.length - 1].x);
  assert.strictEqual(w.plates[0], true);
  assert.strictEqual(w.door, 1);
});
test('level is completable with one echo', () => {
  const w = new LB.World(level);
  climb(w);
  w.endLoop();
  assert(toDoor(w));
  for (let i = 0; i < 200 && !w.won; i++) w.step(idle);
  // the door only completes on arrival while open, so re-check after waiting
  assert.strictEqual(w.won, true);
});
test('loop ends automatically and the ghost still opens the door', () => {
  const w = new LB.World(level);
  climb(w);
  while (w.loop === 1) w.step(idle);
  assert.strictEqual(w.timeline.ghosts.length, 1);
  assert.strictEqual(w.timeline.ghosts[0].length, w.loopTicks);
  assert(toDoor(w));
  assert.strictEqual(w.won, true);
});
test('multiple ghosts are capped and replay independently', () => {
  const w = new LB.World(level);
  for (const x of [300, 500, 540, 360]) { walk(w, x); w.endLoop(); }
  assert.strictEqual(w.timeline.ghosts.length, level.maxGhosts);
  const ends = w.timeline.ghosts.map(g => g[g.length - 1].x);
  assert.strictEqual(new Set(ends).size, 3);
  for (let i = 0; i < 200; i++) w.step(idle);
  assert.deepStrictEqual(w.ghosts.map(g => g.x), ends);
});
test('idle loops create no ghost', () => {
  const w = new LB.World(level);
  assert.strictEqual(w.endLoop(), false);
  for (let i = 0; i < w.loopTicks * 2; i++) w.step(idle);
  assert.strictEqual(w.timeline.ghosts.length, 0);
});
test('restart clears all recordings and the timer', () => {
  const w = new LB.World(level);
  climb(w); w.endLoop(); walk(w, 500);
  w.reset();
  assert.deepStrictEqual([w.timeline.ghosts.length, w.timeline.current.length, w.ghosts.length, w.totalTicks, w.loop, w.door], [0, 0, 0, 0, 1, 0]);
});
console.log(n + ' tests passed');
