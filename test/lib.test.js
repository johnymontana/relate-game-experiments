import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World, dump, load, seed } from '../site/lib/relate.js';

engine();

test('databases in one page are fully isolated', () => {
  const w = new World('t');
  const a = w.open('a'); const b = w.open('b');
  a.q("CREATE (:Secret {id: 1})");
  assert.equal(b.val('MATCH (n:Secret) RETURN count(n) AS c'), 0);
  assert.equal(a.val('MATCH (n:Secret) RETURN count(n) AS c'), 1);
  w.destroy();
});

test('fork copies labels, properties and relationships, then diverges', () => {
  const w = new World('t');
  const a = w.open('a');
  seed(a, [['Room', { id: 'x', open: true }], [['Room', 'Hall'], { id: 'y', tags: ['a', 'b'] }]], [['x', 'DOOR', 'y', { locked: true }]]);
  const b = w.fork('a', 'b');
  const norm = (d) => { const g = dump(d); return JSON.stringify({ n: g.nodes.map((n) => [n.l.sort(), n.p]), r: g.rels }); };
  assert.equal(norm(a), norm(b));
  b.q("MATCH (r:Room {id: 'x'}) SET r.open = false");
  assert.equal(a.val("MATCH (r:Room {id: 'x'}) RETURN r.open AS o"), true);
  w.destroy();
});

test('suppose() reads its own writes and leaves nothing behind', () => {
  const w = new World('t');
  const a = w.open('a');
  a.q('CREATE (:N {id: 1, v: 1})');
  assert.equal(a.suppose((d) => { d.q('MATCH (n:N) SET n.v = 9'); return d.val('MATCH (n:N) RETURN n.v AS v'); }), 9);
  assert.equal(a.val('MATCH (n:N) RETURN n.v AS v'), 1);
  w.destroy();
});

test('tx() rolls back on a failed statement', () => {
  const w = new World('t');
  const a = w.open('a');
  a.q('CREATE CONSTRAINT FOR (n:N) REQUIRE n.id IS UNIQUE');
  assert.throws(() => a.tx((d) => { d.q('CREATE (:N {id: 1})'); d.q('CREATE (:N {id: 1})'); }));
  assert.equal(a.val('MATCH (n:N) RETURN count(n) AS c'), 0);
  w.destroy();
});

test('peek refuses writes and stays out of the metrics', () => {
  const w = new World('t');
  const a = w.open('a');
  assert.throws(() => a.peek('CREATE (:N)'), /read/i);
  assert.equal(w.total.queries, 0);
  w.destroy();
});

test('load of an empty graph is a no-op', () => {
  const w = new World('t');
  load(w.open('a'), { nodes: [], rels: [] });
  assert.equal(w.total.queries, 0);
  w.destroy();
});
