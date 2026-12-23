import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { PaperTrail, CASES, AGENCIES } from '../site/games/paper-trail/logic.js';

engine();
for (const [i, c] of CASES.entries()) test(`${c.name}: solvable with warrants to spare, and only one suspect fits`, () => {
  for (let seed = 1; seed <= 8; seed++) {
    const w = new World('t'); const g = new PaperTrail(w, { level: i, seed }); const steps = g.oracle();
    assert.ok(steps.length <= c.warrants - 3);
    for (const [a, id] of steps) { const out = g.ask(a, id); assert.ok(out, `seed ${seed}: could not ask ${a} about ${id}`); assert.ok(out.found, `${a} ${id} found nothing`); }
    const p = g.proofs().filter((x) => x.money && x.call); assert.equal(p.length, 1); assert.equal(p[0].who, g.boss.name);
    assert.ok(g.trail(g.boss.name));
    assert.equal(g.accuse(g.boss.name).stars, 3);
    if (process.env.TALK && seed === 1) console.log(i, JSON.stringify(w.summary()), g.cards().length);
    w.destroy();
  }
});

test('with every warrant in the world, only the right suspect shows both a night call and big money', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const w = new World('t'); const g = new PaperTrail(w, { level: seed % 3, seed }); g.warrants = 1e6;
    for (let more = true; more;) { more = false; for (const c of g.cards()) for (const a of Object.keys(AGENCIES)) if (g.canAsk(a, c.id)) { g.ask(a, c.id); more = true; } }
    const good = g.proofs().filter((x) => /called at 0/.test(x.call?.note ?? '') && /paid [4-9]\d{3}/.test(x.money?.note ?? ''));
    assert.deepEqual(good.map((x) => x.who), [g.boss.name], `seed ${seed}`);
    w.destroy();
  }
});
