import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World, seed } from '../site/lib/relate.js';
import { Studbook, KIN } from '../site/games/studbook/logic.js';

engine();
const book = (rels) => { const w = new World('t'); const d = w.open('b'); const ids = [...new Set(rels.flat())]; seed(d, ids.map((id) => ['Dragon', { id, name: id }]), rels.map(([c, p]) => [c, 'PARENT', p])); return [w, (a, b) => d.row(KIN, { a, b }).f]; };
test('inbreeding matches the textbook values', () => {
  const [w, f] = book([['a', 'gp'], ['a', 'gm'], ['b', 'gp'], ['b', 'gm'], ['c', 'a'], ['c', 'x'], ['d', 'b'], ['d', 'y'], ['h', 'gp'], ['h', 'z']]);
  assert.equal(f('a', 'b'), 0.25); // full siblings
  assert.equal(f('a', 'gp'), 0.25); // parent and child
  assert.equal(f('a', 'h'), 0.125); // half siblings
  assert.equal(f('c', 'd'), 0.0625); // first cousins
  assert.equal(f('c', 'z'), 0); w.destroy();
});

/** Greedy breeder: sells what fits, buys the best outcross, breeds the best odds. */
export function play(s, careful = true) {
  const w = new World('t'); const g = new Studbook(w, { seed: s });
  while (!g.over) {
    for (const o of [...g.orders]) { const d = g.dragons().find((x) => g.fits(o, x)); if (d && g.dragons().length > 2) g.sell(o.id, d.id); }
    for (const m of g.market()) if (g.coins - m.price > 6 && g.dragons().length < 5 && g.season < 7) { const bad = careful ? g.check(m.house, m.id) ?? [] : []; g.buy(m.house, m.id, bad); }
    for (;;) {
      const own = g.dragons().filter((d) => !g.bred.has(d.id)); let best = null;
      for (const a of own) for (const b of own) if (a.sex === 'M' && b.sex === 'F') { const f = g.kinship(a.id, b.id).f; for (const o of g.orders) { const v = g.odds(o, a.id, b.id) * (1 - Math.min(0.9, f * 2.4)) * o.pay * (f > o.purity ? 0.15 : 1); if (!best || v > best.v) best = { a: a.id, b: b.id, v }; } }
      if (!best || g.dragons().length >= 8 || !g.breed(best.a, best.b)) break;
    }
    for (const o of [...g.orders]) { const d = g.dragons().find((x) => g.fits(o, x)); if (d && g.dragons().length > 2) g.sell(o.id, d.id); }
    for (const d of g.dragons().slice(0, -5)) g.release(d.id);
    g.nextSeason();
  }
  return [g, w];
}
test('a careful breeder can make a name', () => {
  const out = []; for (let s = 1; s <= 8; s++) { const [g, w] = play(s); out.push([g.renown, g.over, g.coins]); if (process.env.TALK && s === 1) console.log(JSON.stringify(w.summary())); w.destroy(); }
  if (process.env.TALK) console.log(JSON.stringify(out));
  assert.ok(out.some((x) => x[1] === 'won'));
});
test('one house lies, and the registry catches it', () => {
  let caught = 0;
  for (let s = 1; s <= 8; s++) { const w = new World('t'); const g = new Studbook(w, { seed: s }); g.coins = 99; assert.equal(g.forged.size, 1); for (const m of g.market()) { const bad = g.check(m.house, m.id); if (g.forged.has(m.id)) { assert.ok(bad.some((b) => b.id === m.id), `seed ${s}`); caught++; } } w.destroy(); }
  assert.ok(caught >= 6, String(caught));
});
test('trying a dragon on leaves your book alone', () => {
  const w = new World('t'); const g = new Studbook(w, { seed: 3 }); const m = g.market()[0]; const n = g.yours.counts(); g.tryOn(m.house, m.id, g.dragons()[0].id); assert.deepEqual(g.yours.counts(), n); w.destroy();
});
