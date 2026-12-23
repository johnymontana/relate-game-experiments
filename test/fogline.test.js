import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { Fogline, LEVELS } from '../site/games/fogline/logic.js';
engine();

test('a side knows only what borders it', () => {
  const w = new World('t'); const g = new Fogline(w, { level: 1, seed: 3 });
  const seen = g.map('you').filter((r) => r.owner !== '?').map((r) => r.id).sort((a, b) => a - b);
  const home = g.field.val('MATCH (r:Region {seat: "you"}) RETURN r.id AS id');
  assert.deepEqual(seen, [home, ...g.targets(home)].sort((a, b) => a - b));
  w.destroy();
});

test('a bluff changes a rival database and nothing else', () => {
  const w = new World('t'); const g = new Fogline(w, { level: 0, seed: 3 });
  const home = g.field.val('MATCH (r:Region {seat: "you"}) RETURN r.id AS id');
  const real = g.region(home).troops;
  assert.ok(g.bluff(home, true));
  let believed; const plan = g.plan.bind(g); g.plan = (s) => { believed ??= g.region(home, g.intel[s]).troops; return plan(s); };
  g.endTurn();
  assert.equal(believed, real + 6);
  w.destroy();
});

test('land cut off from its capital is not supplied', () => {
  const w = new World('t'); const g = new Fogline(w, { level: 0, seed: 3 });
  const home = g.field.val('MATCH (r:Region {seat: "you"}) RETURN r.id AS id');
  const far = g.field.val('MATCH (r:Region) WHERE r.owner = "none" AND NOT EXISTS { (r)-[:BORDERS]-(:Region {id: $home}) } RETURN r.id AS id LIMIT 1', { home });
  g.set(far, 'you', 3);
  const ok = g.supplied('you');
  assert.ok(ok.has(home)); assert.ok(!ok.has(far));
  w.destroy();
});

test('the planner can win every level from your seat', () => {
  for (const l of LEVELS.keys()) {
    const res = {};
    for (let s = 1; s <= (process.env.TALK ? 6 : 8); s++) {
      const w = new World('t'); const g = new Fogline(w, { level: l, seed: s });
      while (!g.over) { while (g.orders && !g.over) { const o = g.plan('you'); if (!o || !g.order(o.from, o.to)) break; } if (!g.over) g.endTurn(); }
      res[g.over] = (res[g.over] ?? 0) + 1;
      if (process.env.TALK && s === 1) console.log(JSON.stringify(w.summary()));
      w.destroy();
      if (g.over === 'won' && !process.env.TALK) break;
    }
    if (process.env.TALK) console.log(l, res);
    assert.ok(res.won, `level ${l}: ${JSON.stringify(res)}`);
  }
});
