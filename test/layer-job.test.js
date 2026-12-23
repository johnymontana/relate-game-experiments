import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { rng } from '../site/lib/rng.js';
import { LayerJob, LEVELS } from '../site/games/layer-job/logic.js';
import { solve, fresh, act, choices } from '../site/games/layer-job/model.js';

engine();
const key = (m) => JSON.stringify([m.kind, m.to ?? m.breaker ?? m.id ?? 0]);
const sameChoices = (g, s) => assert.deepEqual([...new Set(g.options().map(key))].sort(), [...new Set(choices(g.L, s).map(key))].sort());

for (const [i, l] of LEVELS.entries()) {
  test(`${l.name}: four databases agree with the plain model, and the job can be done unseen`, () => {
    const w = new World('t'); const g = new LayerJob(w, { level: i }); const path = solve(g.L);
    let s = fresh(g.L); assert.deepEqual(g.state(), s);
    for (const m of path) { sameChoices(g, s); s = act(g.L, s, m); g.act(m); assert.deepEqual(g.state(), s, JSON.stringify(m)); }
    assert.equal(g.over, 'won'); assert.equal(g.alarms, 0);
    if (process.env.TALK) console.log(i, path.length, path.map((m) => m.kind[0]).join(''), JSON.stringify(w.summary()));
    w.destroy();
  });
}
test('random play stays in step with the model too', () => {
  for (let k = 0; k < 10; k++) {
    const r = rng(k); const w = new World('t'); const g = new LayerJob(w, { level: k % 5 }); let s = fresh(g.L);
    for (let t = 0; t < 40 && !g.over; t++) { sameChoices(g, s); const m = r.pick(choices(g.L, s)); s = act(g.L, s, m); g.act(m); assert.deepEqual(g.state(), s, `game ${k} turn ${t} ${JSON.stringify(m)}`); }
    w.destroy();
  }
});
