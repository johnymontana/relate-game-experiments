import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { rng } from '../site/lib/rng.js';
import { SmallTalk, LEVELS, randomTurn } from '../site/games/small-talk/logic.js';
engine();

function tryWin(level, seed, tries = 60) {
  for (let k = 1; k <= tries; k++) {
    const w = new World('t'); const g = new SmallTalk(w, { level, seed }); const r = rng(k);
    while (!g.over) randomTurn(g, r);
    w.destroy();
    if (g.over === 'won') return k;
  }
  return 0;
}

test('a villager only knows what reached their own database', () => {
  const w = new World('t'); const g = new SmallTalk(w, { level: 0, seed: LEVELS[0].seeds[0] });
  assert.equal(w.dbs.size, LEVELS[0].people + 2);
  const p = g.people.find((x) => g.canWhisper(x.id) && x.trait !== 'loyal');
  g.whisper(p.id);
  assert.deepEqual(g.people.filter((x) => g.knows(x.id)).map((x) => x.id), [p.id]);
  g.night();
  for (const x of g.people) assert.equal(g.mind(x.id).val('MATCH (s:Stranger) RETURN count(s) AS c') > 0, x.id === p.id && x.trait !== 'forgetful', `only the first mouth can name you (${x.name})`);
  w.destroy();
});

test('muddling a mind removes the trail but not the tale', () => {
  const w = new World('t'); const g = new SmallTalk(w, { level: 0, seed: LEVELS[0].seeds[0] });
  const p = g.people.find((x) => g.canWhisper(x.id));
  g.whisper(p.id); g.muddle(p.id);
  assert.equal(g.knows(p.id), true);
  assert.equal(g.chains(p.id).length, 0);
  w.destroy();
});

for (const [l, L] of LEVELS.entries()) for (const s of L.seeds) {
  test(`${L.name} ${s} can be won`, () => { assert.ok(tryWin(l, s) > 0); });
}
