import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { NightLine, LEVELS } from '../site/games/night-line/logic.js';

engine();
const play = (level, seed, check) => {
  const w = new World('t'); const g = new NightLine(w, { level, seed });
  while (!g.over) {
    if (g.turn > 1 && g.jams && Math.min(...g.rules.cops.map((c) => g.maybe(c).length)) < 3) g.jam();
    const o = g.bot(); if (!o) { g.over = 'boxed in'; break; }
    const out = g.go(o.to, o.how); check?.(g, out);
  }
  const s = w.summary(); w.destroy(); return [g, s];
};

test('no detective ever rules out the station you are really in', () => {
  for (let s = 1; s <= 6; s++) play(s % 3, s, (g) => { if (!g.over) for (const c of g.rules.cops) assert.ok(g.maybe(c).includes(g.me()), `seed ${s} turn ${g.turn} ${c}`); });
});

test('jamming leaves the files different, comparing makes them equal', () => {
  let tried = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const w = new World('t'); const g = new NightLine(w, { level: 0, seed });
    const same = () => new Set(g.rules.cops.map((c) => g.maybe(c).sort().join())).size === 1;
    const o = g.bot(); g.go(o.to, o.how); assert.ok(same());
    const boxes = g.map().filter((m) => m.box).map((m) => m.id);
    const ride = g.options().find((x) => x.how === 'RED' && !boxes.includes(x.to));
    if (ride) { g.jam(); g.go(ride.to, ride.how); if (!g.over) { tried++; assert.ok(!same(), `seed ${seed}`); } }
    w.destroy();
  }
  assert.ok(tried > 0);
});

test('a forecast leaves no trace', () => {
  const w = new World('t'); const g = new NightLine(w, { level: 1, seed: 2 });
  const o = g.bot(); g.go(o.to, o.how); const before = g.rules.cops.map((c) => g.maybe(c)); g.forecast('RED'); assert.deepEqual(g.rules.cops.map((c) => g.maybe(c)), before); w.destroy();
});

for (const l of LEVELS.keys()) test(`level ${l + 1} can be won by a careful player`, () => {
  const res = {}; let last;
  for (let s = 1; s <= 12; s++) { const [g, sum] = play(l, s); res[g.over] = (res[g.over] ?? 0) + 1; last = sum; if (g.over === 'won' && !process.env.TALK) break; }
  if (process.env.TALK) console.log(l, JSON.stringify(res), JSON.stringify(last));
  assert.ok(res.won, JSON.stringify(res));
});
