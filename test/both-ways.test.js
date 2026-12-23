import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { BothWays, LEVELS } from '../site/games/both-ways/logic.js';
import { compile, solve, begin, step } from '../site/games/both-ways/solver.js';

engine();
for (const [i, L] of LEVELS.entries()) {
  test(`level ${i + 1}, ${L.name}: needs every timeline, and the databases agree with the solver`, () => {
    const C = compile(L); const path = solve(C);
    assert.equal(path.length, L.par);
    assert.equal(solve(compile({ ...L, slots: L.slots - 1 })), null, 'solvable with fewer timelines');
    const w = new World('t'); const g = new BothWays(w, { level: i });
    let s = begin(C);
    assert.deepEqual(g.state(), s);
    for (const m of path) { s = step(C, s, m); g.act(m); assert.deepEqual(g.state(), s, JSON.stringify(m)); }
    assert.equal(g.over, 'won');
    if (process.env.TALK) console.log(i, L.slots, path.seen, path.map((m) => (m.kind === 'walk' ? '.' : m.kind)).join(' '), JSON.stringify(w.summary()));
    w.destroy();
  });
}
