// Relate, compiled to WebAssembly. One RelateDb handle per store.
import fs from 'node:fs';
import { createRequire } from 'node:module';

export const name = 'Relate'; export const pkg = '@relate/relate-wasm';
const need = createRequire(new URL('../../package.json', import.meta.url));
export async function boot() { const js = need.resolve('@relate/relate-wasm'); const mod = await import(js); mod.initSync({ module: fs.readFileSync(js.replace(/[^/]+$/, 'relate_bg.wasm')) }); return mod; }

export function open({ RelateDb }, w) {
  const q = (db, c, p) => { const r = JSON.parse(db.execute(c, p ? JSON.stringify(p) : null)); if (r.error) throw new Error(`${r.error}\n${c}`); return r.rows; }; const one = (db, c, p) => { const r = q(db, c, p)[0]; return r ? Object.values(r)[0] : null; };
  const S = {}; let minds; let map; let rest;
  S.minds = (n = 100) => { minds?.forEach((d) => d.free()); minds = Array.from({ length: n }, (_, k) => { const m = w.mind(k); const db = new RelateDb(); q(db, 'UNWIND $facts AS f CREATE (x:Fact) SET x = f WITH collect(x) AS xs UNWIND $from AS e WITH xs[e[0]] AS a, xs[e[1]] AS b CREATE (a)-[:FROM]->(b)', m); return db; }); return minds.length; };
  S.recall = (k, f) => one(minds[k], 'MATCH p = (:Fact {id: $f})-[:FROM]->*(s) WHERE NOT (s)-[:FROM]->() RETURN length(p)', { f });
  const fill = (db) => { q(db, 'CREATE CONSTRAINT FOR (r:Room) REQUIRE r.id IS UNIQUE'); q(db, 'UNWIND $rooms AS r CREATE (x:Room) SET x = r', { rooms: w.rooms }); q(db, 'UNWIND $doors AS d MATCH (a:Room {id: d[0]}), (b:Room {id: d[1]}) CREATE (a)-[:DOOR]->(b)', { doors: w.doors }); };
  S.load = () => { map?.free(); map = new RelateDb(); fill(map); return one(map, 'MATCH (r:Room) RETURN count(r)'); };
  S.ready = () => { rest = new RelateDb(); for (const l of ['Beast', 'Person', 'Group', 'Door']) q(rest, `CREATE CONSTRAINT FOR (n:${l}) REQUIRE n.id IS UNIQUE`);
    q(rest, 'UNWIND $b AS b CREATE (:Beast {id: b.id})', { b: w.beasts }); q(rest, 'UNWIND $b AS b MATCH (x:Beast {id: b.id}), (p:Beast) WHERE p.id IN [b.dam, b.sire] CREATE (x)-[:CHILD_OF]->(p)', { b: w.beasts });
    q(rest, 'UNWIND $p AS p CREATE (:Person {id: p.id})', { p: w.people }); q(rest, 'UNWIND $f AS f MATCH (a:Person {id: f[0]}), (b:Person {id: f[1]}) CREATE (a)-[:FRIEND]->(b)', { f: w.friends }); q(rest, 'UNWIND $f AS f MATCH (a:Person {id: f[0]}), (b:Person {id: f[1]}) CREATE (a)-[:RIVAL]->(b)', { f: w.rivals });
    q(rest, 'UNWIND $g AS g CREATE (:Group {id: g.id})', { g: w.groups }); q(rest, 'UNWIND $g AS g MATCH (a:Group {id: g.id}), (b:Group {id: g.parent}) CREATE (a)-[:IN]->(b)', { g: w.groups }); q(rest, 'UNWIND $m AS m MATCH (p:Person {id: m[0]}), (g:Group {id: m[1]}) CREATE (p)-[:IN]->(g)', { m: w.member }); q(rest, 'UNWIND range(0, $n - 1) AS i CREATE (:Door {id: i})', { n: w.doorCount }); q(rest, 'UNWIND $o AS o MATCH (g:Group {id: o[0]}), (d:Door {id: o[1]}) CREATE (g)-[:OPENS]->(d)', { o: w.opens }); };
  // The same two questions with the condition moved into the relationship type. That lets the walk be a plain one.
  S.tune = () => { q(map, "MATCH (a:Room)-[:DOOR]->(b:Room) WHERE a.owner = 'red' AND b.owner = 'red' CREATE (a)-[:RED_WAY]->(b)"); q(map, 'MATCH (a:Room)-[:DOOR]->(b:Room) WHERE NOT a.blocked AND NOT b.blocked CREATE (a)-[:CLEAR_WAY]->(b)'); };
  S.supplyTuned = (a) => one(map, 'MATCH ANY SHORTEST (:Room {id: $a})-[:RED_WAY]-*(r:Room) RETURN count(*)', { a });
  S.safeTuned = (a, b) => one(map, 'MATCH p = ANY SHORTEST (:Room {id: $a})-[:CLEAR_WAY]-+(:Room {id: $b}) RETURN length(p)', { a, b });
  S.read = (id) => one(map, 'MATCH (r:Room {id: $id}) RETURN r.kind', { id });
  S.write = (id, owner) => one(map, 'MATCH (r:Room {id: $id}) SET r.owner = $owner RETURN r.owner', { id, owner });
  S.near = (id) => one(map, 'MATCH (:Room {id: $id})-[:DOOR]-(n) RETURN count(n)', { id });
  S.route = (a, b) => one(map, 'MATCH p = ANY SHORTEST (:Room {id: $a})-[:DOOR]-*(:Room {id: $b}) RETURN length(p)', { a, b });
  S.safe = (a, b) => one(map, 'MATCH p = ANY SHORTEST (:Room {id: $a}) ((x)-[:DOOR]-(y WHERE NOT y.blocked))+ (:Room {id: $b}) RETURN length(p)', { a, b });
  S.reach = (a) => one(map, 'MATCH (:Room {id: $a})-[:DOOR]-{0,5}(r) RETURN count(DISTINCT r)', { a });
  S.supply = (a) => one(map, "MATCH p = ANY SHORTEST (:Room {id: $a}) ((x)-[:DOOR]-(y WHERE y.owner = 'red'))* (r:Room) RETURN count(p)", { a });
  S.kin = (a, b) => one(rest, 'MATCH (:Beast {id: $a})-[:CHILD_OF]->{1,5}(c) WITH DISTINCT c WHERE EXISTS { (:Beast {id: $b})-[:CHILD_OF]->{1,5}(c) } RETURN count(c)', { a, b });
  S.access = (d) => one(rest, 'MATCH (:Door {id: $d})<-[:OPENS]-(g)<-[:IN]-+(p:Person) RETURN count(DISTINCT p)', { d });
  S.plot = (p) => one(rest, 'MATCH (p:Person {id: $p})-[:FRIEND]-(a)-[:FRIEND]-(b), (a)-[:RIVAL]->(x)<-[:RIVAL]-(b) WHERE b <> p RETURN count(*)', { p });
  S.fork = (i) => { const nodes = q(map, 'MATCH (r:Room) RETURN r.id AS id, r.kind AS kind, r.owner AS owner, r.blocked AS blocked ORDER BY id'); const doors = q(map, 'MATCH (a)-[:DOOR]->(b) RETURN [a.id, b.id] AS d').map((x) => x.d); const db = new RelateDb(); q(db, 'UNWIND $nodes AS n CREATE (x:Room) SET x = n WITH collect(x) AS xs UNWIND $doors AS d WITH xs[d[0]] AS a, xs[d[1]] AS b CREATE (a)-[:DOOR]->(b)', { nodes, doors }); q(db, 'MATCH (r:Room {id: 5}) SET r.kind = $k', { k: `copy ${i}` }); const ok = one(map, 'MATCH (r:Room {id: 5}) RETURN r.kind') !== one(db, 'MATCH (r:Room {id: 5}) RETURN r.kind'); db.free(); return ok; };
  return S;
}
