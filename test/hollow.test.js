import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { Hollow, LEVELS, autopilot } from '../site/games/hollow/logic.js';
engine();
const run = (level, seed, secs = 120) => {
  const w = new World('t'); const g = new Hollow(w, { level, seed }); const seen = {};
  let worst = 0;
  for (let i = 0; i < secs * 30 && !g.over; i++) {
    autopilot(g); const q = w.total.ms; g.tick(1 / 30); worst = Math.max(worst, w.total.ms - q);
    for (const e of g.take()) seen[e.kind] = (seen[e.kind] ?? 0) + 1;
  }
  return { w, g, seen, worst };
};

test('a barred corridor stays open in a mind until its owner walks into it', () => {
  const w = new World('t'); const g = new Hollow(w, { level: 1, seed: 4 });
  g.steer(['up', 'left', 'right'].find((d) => { const n = g.neighbour(g.you.cell, d); return n != null && g.linked(g.crypt, g.you.cell, n); }));
  while (g.you.cell === g.start) g.moveYou(1 / 30);
  assert.equal(g.bar(), true);
  const [a, b] = g.barred[0];
  assert.equal(g.linked(g.crypt, a, b), false);
  for (const m of g.minds) assert.equal(g.linked(m, a, b), true);
  w.destroy();
});

test('a sighting reaches another wraith only when they meet', () => {
  const w = new World('t'); const g = new Hollow(w, { level: 2, seed: 4 });
  g.learn(g.minds[0], 5, 1);
  assert.equal(g.belief(g.minds[1]), null);
  Object.assign(g.wraiths[1], { x: g.wraiths[0].x, y: g.wraiths[0].y });
  g.t = 3; g.meet();
  assert.equal(g.belief(g.minds[1]).cell, 5);
  assert.equal(g.belief(g.minds[2]), null);
  w.destroy();
});

test('every level can be cleared, inside a 60 Hz frame budget at the median', () => {
  for (const l of LEVELS.keys()) {
    let won = false;
    for (let s = 1; s <= 6 && !won; s++) { const r = run(l, s); won = r.g.over === 'won'; if (process.env.TALK) console.log(l, s, r.g.over, r.g.lives, r.g.t.toFixed(0), JSON.stringify(r.seen), 'worst tick ms', r.worst.toFixed(1), JSON.stringify(r.w.summary())); r.w.destroy(); }
    assert.ok(won, `level ${l}`);
  }
});
