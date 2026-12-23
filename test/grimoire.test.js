import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { Grimoire, PACKS, TRAIT, TOTAL } from '../site/games/grimoire/logic.js';
import { graph, PACKS as SPEC } from '../scripts/packs/spec.mjs';

engine();
const bytes = Object.fromEntries(PACKS.map((p) => [p, new Uint8Array(fs.readFileSync(new URL(`../site/games/grimoire/packs/${p}.rl`, import.meta.url)))]));
test('each bundle holds exactly what the spec says, and refuses writes', () => {
  for (const p of PACKS) {
    const w = new World('t'); const db = w.open(p, {}, { bytes: bytes[p] }); const g = graph(p); assert.deepEqual(db.counts(), { nodes: g.nodes.length, rels: g.rels.length });
    assert.throws(() => db.q('CREATE (:X)'), /No write operations/);
    for (const t of db.col('MATCH (t:Trait) RETURN t.id')) assert.ok(TRAIT[t], `no colour for ${t}`);
    assert.equal(db.val('MATCH (r:Recipe) RETURN count(r)'), SPEC[p].recipes.length); w.destroy();
  }
});
test('every order can be reached, and hints lead all the way', () => {
  const w = new World('t'); const g = new Grimoire(w, { bytes }); let steps = 0; const far = [];
  while (!g.over && steps < 200) {
    const o = g.orders()[0]; const h = g.hint(o.id); assert.ok(h, `cannot make ${o.name ?? o.traits}`);
    if (h.have) { far.push(o.name ?? o.traits.join()); g.deliver(o.id, h.have); } else { const out = g.combine(...h.mix); assert.equal(out.id, h.makes); steps++; }
  }
  assert.equal(g.over, 'won'); assert.equal(g.done, TOTAL);
  if (process.env.TALK) console.log(steps, 'mixes', far.join(' | '), JSON.stringify(w.summary()));
  w.destroy();
});
test('the database match and the in-memory match agree on every pair', () => {
  const w = new World('t'); const g = new Grimoire(w, { bytes }); const all = g.shelf(); const reach = g.reach(); let borrowed = 0;
  for (const x of reach.values()) if (x.step === 1) { const hit = g.match(...x.from); assert.equal(hit.id, x.id); borrowed++; }
  assert.ok(all.length === 6 && borrowed > 5); w.destroy();
});
test('things from one book fill slots in another', () => {
  const w = new World('t'); const g = new Grimoire(w, { bytes }); while (g.open.length < 4) { const o = g.orders()[0]; const h = g.hint(o.id); if (h.have) g.deliver(o.id, h.have); else g.combine(...h.mix); }
  assert.equal(g.match('moon:shadow', 'tide:herring').id, 'tide:smoked-fish'); assert.equal(g.match('peak:iron', 'moon:moth').id, 'peak:needle'); w.destroy();
});
