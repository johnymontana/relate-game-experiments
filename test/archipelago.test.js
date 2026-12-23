import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { Archipelago, LEVELS } from '../site/games/archipelago/logic.js';
import { ferry, year, run, SPECIES } from '../site/games/archipelago/model.js';

engine();
for (const [i, L] of LEVELS.entries()) test(`${L.name}: databases follow the model year by year, and good trips win`, () => {
  for (const seed of L.seeds) {
    const w = new World('t'); const g = new Archipelago(w, { level: i, seed }); let m = g.d.world; assert.deepEqual(g.state(), m); assert.ok(g.d.idle < g.goal, `seed ${seed}: doing nothing would win`);
    for (let y = 0; y < L.years; y++) {
      for (const t of g.d.plan.slice(y * L.trips, (y + 1) * L.trips)) if (t) { assert.ok(g.send(t.k, g.names[t.a], g.names[t.b])); m = ferry(m, t.k, t.a, t.b); assert.deepEqual(g.state(), m); }
      g.endYear(); m = m.map(year); assert.deepEqual(g.state(), m, `seed ${seed} year ${y + 1}`);
    }
    for (const n of g.names) for (const s of g.who(n)) assert.deepEqual([...s.eats].sort(), SPECIES[s.id].eats.filter((x) => g.who(n).some((q) => q.id === x)).sort());
    assert.equal(g.over, 'won'); if (process.env.TALK) console.log(i, seed, g.d.start, g.d.idle, g.goal, g.d.good, JSON.stringify(w.summary()));
    w.destroy();
  }
});
test('a forecast matches the model and touches nothing', () => {
  const w = new World('t'); const g = new Archipelago(w, { level: 2 }); const before = g.state(); const [a, b] = [0, 1]; const k = Object.keys(before[a]).at(-1); const f = g.forecast(k, g.names[a], g.names[b], 5);
  const m = ferry(before, k, a, b); assert.deepEqual(f[0].rows.at(-1), run(m[a], 5)); assert.deepEqual(f[1].rows.at(-1), run(m[b], 5)); assert.deepEqual(g.state(), before); assert.equal(w.dbs.size, 6); w.destroy();
});
