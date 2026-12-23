// LadybugDB (the continuation of Kuzu), compiled to WebAssembly. Prepared statements, one thread, 16 MB pool.
import { createRequire } from 'node:module';

export const name = 'LadybugDB'; export const pkg = '@ladybugdb/wasm-core';
export async function boot() { const lb = createRequire(import.meta.url)('@ladybugdb/wasm-core/nodejs/sync'); await lb.init(); return lb; }

export function open(lb, w) {
  const S = {}; let minds; let map; let rest; const val = (v) => (typeof v === 'bigint' ? Number(v) : v instanceof Number ? Number(v) : v);
  const fresh = () => { const db = new lb.Database(':memory:', 16 * 1024 * 1024, 1, null, null, false); const c = new lb.Connection(db); c.query('CALL var_length_extend_max_depth = 2000').close(); return { db, c, st: new Map() }; };
  const shut = (d) => { for (const s of d.st.values()) s.close(); d.c.close(); d.db.close(); };
  const run = (d, c, p) => { let r; if (p) { let s = d.st.get(c); if (!s) { s = d.c.prepare(c); if (!s.isSuccess()) throw new Error(`${s.getErrorMessage()}\n${c}`); d.st.set(c, s); } r = d.c.execute(s, p); } else r = d.c.query(c); if (!r.isSuccess()) throw new Error(`${r.getErrorMessage()}\n${c}`); const out = r.hasNext() ? val(r.getNext()[0]) : null; r.close(); return out; };
  // Bulk loading goes through COPY from a CSV file in the engine's own memory file system, as its manual advises.
  let file = 0; const copy = (d, table, rows) => { const at = `/tmp/b${file++}.csv`; lb.getFS().writeFile(at, `${rows.map((r) => r.join(',')).join('\n')}\n`); run(d, `COPY ${table} FROM '${at}' (header = false)`); lb.getFS().unlink(at); };
  const nodes = (d, label, cols, rows) => copy(d, label, rows.map((r) => cols.map((c) => r[c])));
  const rels = (d, from, type, to, pairs) => copy(d, type, pairs);
  S.minds = (n = 100) => { minds?.forEach(shut); minds = Array.from({ length: n }, (_, k) => { const m = w.mind(k); const d = fresh(); run(d, 'CREATE NODE TABLE Fact(id INT64, text STRING, PRIMARY KEY(id))'); run(d, 'CREATE REL TABLE SRC(FROM Fact TO Fact)'); nodes(d, 'Fact', ['id', 'text'], m.facts); rels(d, 'Fact', 'SRC', 'Fact', m.from); return d; }); return minds.length; };
  S.recall = (k, f) => run(minds[k], 'MATCH p = (:Fact {id: $f})-[:SRC*1..30]->(s:Fact) WHERE NOT EXISTS { MATCH (s)-[:SRC]->(:Fact) } RETURN length(p)', { f });
  const fill = (d) => { run(d, 'CREATE NODE TABLE Room(id INT64, kind STRING, owner STRING, blocked BOOLEAN, PRIMARY KEY(id))'); run(d, 'CREATE REL TABLE DOOR(FROM Room TO Room)'); };
  S.load = () => { if (map) shut(map); map = fresh(); fill(map); nodes(map, 'Room', ['id', 'kind', 'owner', 'blocked'], w.rooms); rels(map, 'Room', 'DOOR', 'Room', w.doors); return run(map, 'MATCH (r:Room) RETURN count(*)'); };
  S.ready = () => { rest = fresh(); for (const l of ['Beast', 'Person', 'Grp', 'Door']) run(rest, `CREATE NODE TABLE ${l}(id INT64, PRIMARY KEY(id))`); for (const [t, a, b] of [['CHILD_OF', 'Beast', 'Beast'], ['FRIEND', 'Person', 'Person'], ['RIVAL', 'Person', 'Person'], ['SUB', 'Grp', 'Grp'], ['MEMBER', 'Person', 'Grp'], ['OPENS', 'Grp', 'Door']]) run(rest, `CREATE REL TABLE ${t}(FROM ${a} TO ${b})`);
    const id = (a) => a.map((x) => ({ id: x.id })); nodes(rest, 'Beast', ['id'], id(w.beasts)); nodes(rest, 'Person', ['id'], w.people); nodes(rest, 'Grp', ['id'], id(w.groups)); nodes(rest, 'Door', ['id'], Array.from({ length: w.doorCount }, (_, i) => ({ id: i }))); rels(rest, 'Beast', 'CHILD_OF', 'Beast', w.beasts.flatMap((b) => [b.dam, b.sire].filter((x) => x != null).map((p) => [b.id, p]))); rels(rest, 'Person', 'FRIEND', 'Person', w.friends); rels(rest, 'Person', 'RIVAL', 'Person', w.rivals); rels(rest, 'Grp', 'SUB', 'Grp', w.groups.filter((g) => g.parent != null).map((g) => [g.id, g.parent])); rels(rest, 'Person', 'MEMBER', 'Grp', w.member); rels(rest, 'Grp', 'OPENS', 'Door', w.opens); };
  S.read = (id) => run(map, 'MATCH (r:Room {id: $id}) RETURN r.kind', { id });
  S.write = (id, owner) => run(map, 'MATCH (r:Room {id: $id}) SET r.owner = $owner RETURN r.owner', { id, owner });
  S.near = (id) => run(map, 'MATCH (:Room {id: $id})-[:DOOR]-(n:Room) RETURN count(*)', { id });
  S.route = (a, b) => run(map, 'MATCH p = (:Room {id: $a})-[:DOOR* SHORTEST 1..200]-(:Room {id: $b}) RETURN length(p)', { a, b });
  S.safe = (a, b) => run(map, 'MATCH p = (:Room {id: $a})-[:DOOR* SHORTEST 1..200 (r, n | WHERE NOT n.blocked)]-(:Room {id: $b}) RETURN length(p)', { a, b });
  S.reach = (a) => run(map, 'MATCH (:Room {id: $a})-[:DOOR* SHORTEST 1..5]-(r:Room) RETURN count(*) + 1', { a });
  S.supply = (a) => run(map, "MATCH (:Room {id: $a})-[:DOOR* SHORTEST 1..1600 (r, n | WHERE n.owner = 'red')]-(z:Room) WHERE z.owner = 'red' RETURN count(*) + 1", { a });
  S.kin = (a, b) => run(rest, 'MATCH (x:Beast {id: $a})-[:CHILD_OF* SHORTEST 1..5]->(c:Beast)<-[:CHILD_OF* SHORTEST 1..5]-(y:Beast {id: $b}) RETURN count(DISTINCT c.id)', { a, b });
  S.access = (d) => run(rest, 'MATCH (:Door {id: $d})<-[:OPENS]-(g:Grp)<-[:SUB*0..20]-(k:Grp)<-[:MEMBER]-(p:Person) RETURN count(DISTINCT p.id)', { d });
  S.plot = (p) => run(rest, 'MATCH (p:Person {id: $p})-[:FRIEND]-(a:Person)-[:FRIEND]-(b:Person), (a)-[:RIVAL]->(x:Person)<-[:RIVAL]-(b) WHERE b.id <> p.id RETURN count(*)', { p });
  S.fork = (i) => { const all = (c) => { const r = map.c.query(c); const o = r.getAllRows().map((x) => x.map(val)); r.close(); return o; }; const rooms = all('MATCH (r:Room) RETURN r.id, r.kind, r.owner, r.blocked'); const doors = all('MATCH (a:Room)-[:DOOR]->(b:Room) RETURN a.id, b.id'); const d = fresh(); fill(d); nodes(d, 'Room', ['id', 'kind', 'owner', 'blocked'], rooms.map(([id, kind, owner, blocked]) => ({ id, kind, owner, blocked }))); rels(d, 'Room', 'DOOR', 'Room', doors); run(d, 'MATCH (r:Room {id: 5}) SET r.kind = $k', { k: `copy ${i}` }); const ok = run(map, 'MATCH (r:Room {id: 5}) RETURN r.kind') !== run(d, 'MATCH (r:Room {id: 5}) RETURN r.kind'); shut(d); return ok; };
  return S;
}
