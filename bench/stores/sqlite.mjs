// SQLite, compiled to WebAssembly by the SQLite project. Prepared statements, indexes on both ends of every
// edge, undirected edges stored both ways round, and recursive common table expressions for the walks.
import initSqlite from '@sqlite.org/sqlite-wasm';

export const name = 'SQLite'; export const pkg = '@sqlite.org/sqlite-wasm';
export async function boot() { return initSqlite({ print() {}, printErr() {} }); }

export function open(sq, w) {
  const fresh = () => new sq.oo1.DB(':memory:'); const S = {}; let minds; let map; let rest; const ready = new Map();
  const one = (db, sql, ...a) => { let m = ready.get(db); if (!m) ready.set(db, (m = new Map())); let st = m.get(sql); if (!st) m.set(sql, (st = db.prepare(sql))); if (a.length) st.bind(a); const v = st.step() ? st.get(0) : null; st.reset(); return v; };
  const shut = (db) => { for (const s of ready.get(db)?.values() ?? []) s.finalize(); ready.delete(db); db.close(); };
  const bulk = (db, sql, rows) => { const st = db.prepare(sql); for (const r of rows) st.bind(r).stepReset(); st.finalize(); };
  S.minds = (n = 100) => { minds?.forEach(shut); minds = Array.from({ length: n }, (_, k) => { const m = w.mind(k); const db = fresh(); db.exec('CREATE TABLE fact(id INTEGER PRIMARY KEY, text TEXT); CREATE TABLE src(a INTEGER PRIMARY KEY, b INTEGER); BEGIN'); bulk(db, 'INSERT INTO fact VALUES(?,?)', m.facts.map((f) => [f.id, f.text])); bulk(db, 'INSERT INTO src VALUES(?,?)', m.from); db.exec('COMMIT'); return db; }); return minds.length; };
  S.recall = (k, f) => one(minds[k], 'WITH RECURSIVE up(id, d) AS (SELECT ?, 0 UNION ALL SELECT src.b, d + 1 FROM up JOIN src ON src.a = up.id) SELECT max(d) FROM up', f);
  const fill = (db) => { db.exec('CREATE TABLE room(id INTEGER PRIMARY KEY, kind TEXT, owner TEXT, blocked INTEGER); CREATE TABLE door(a INTEGER, b INTEGER, PRIMARY KEY(a, b)) WITHOUT ROWID; BEGIN'); bulk(db, 'INSERT INTO room VALUES(?,?,?,?)', w.rooms.map((r) => [r.id, r.kind, r.owner, r.blocked ? 1 : 0])); bulk(db, 'INSERT INTO door VALUES(?,?)', w.doors.flatMap(([a, b]) => [[a, b], [b, a]])); db.exec('COMMIT'); };
  S.load = () => { if (map) shut(map); map = fresh(); fill(map); return one(map, 'SELECT count(*) FROM room'); };
  S.ready = () => { rest = fresh(); rest.exec('CREATE TABLE child(a INTEGER, b INTEGER, PRIMARY KEY(a, b)) WITHOUT ROWID; CREATE TABLE friend(a INTEGER, b INTEGER, PRIMARY KEY(a, b)) WITHOUT ROWID; CREATE TABLE rival(a INTEGER, b INTEGER, PRIMARY KEY(a, b)) WITHOUT ROWID; CREATE TABLE sub(parent INTEGER, child INTEGER, PRIMARY KEY(parent, child)) WITHOUT ROWID; CREATE TABLE member(g INTEGER, p INTEGER, PRIMARY KEY(g, p)) WITHOUT ROWID; CREATE TABLE opens(d INTEGER, g INTEGER, PRIMARY KEY(d, g)) WITHOUT ROWID; BEGIN');
    bulk(rest, 'INSERT INTO child VALUES(?,?)', w.beasts.flatMap((b) => [b.dam, b.sire].filter((x) => x != null).map((p) => [b.id, p]))); bulk(rest, 'INSERT INTO friend VALUES(?,?)', w.friends.flatMap(([a, b]) => [[a, b], [b, a]])); bulk(rest, 'INSERT INTO rival VALUES(?,?)', w.rivals); bulk(rest, 'INSERT INTO sub VALUES(?,?)', w.groups.filter((g) => g.parent != null).map((g) => [g.parent, g.id])); bulk(rest, 'INSERT INTO member VALUES(?,?)', w.member.map(([p, g]) => [g, p])); bulk(rest, 'INSERT INTO opens VALUES(?,?)', w.opens.map(([g, d]) => [d, g])); rest.exec('COMMIT; ANALYZE'); };
  // The same two questions with the search loop in JavaScript and one prepared statement per room visited.
  const loop = (sql, a, b) => { const st = (() => { one(map, sql, a); return ready.get(map).get(sql); })(); const d = new Map([[a, 0]]); const q = [a]; for (const x of q) { if (x === b) return d.get(x); st.bind(x); while (st.step()) { const y = st.get(0); if (!d.has(y)) { d.set(y, d.get(x) + 1); q.push(y); } } st.reset(); } return null; };
  S.routeTuned = (a, b) => loop('SELECT b FROM door WHERE a = ?', a, b);
  S.safeTuned = (a, b) => loop('SELECT door.b FROM door JOIN room ON room.id = door.b WHERE door.a = ? AND NOT room.blocked', a, b);
  S.read = (id) => one(map, 'SELECT kind FROM room WHERE id = ?', id);
  S.write = (id, owner) => one(map, 'UPDATE room SET owner = ? WHERE id = ? RETURNING owner', owner, id);
  S.near = (id) => one(map, 'SELECT count(*) FROM door WHERE a = ?', id);
  S.route = (a, b) => one(map, 'WITH RECURSIVE walk(id, d) AS (SELECT ?, 0 UNION SELECT door.b, d + 1 FROM walk JOIN door ON door.a = walk.id WHERE d < 200) SELECT d FROM walk WHERE id = ? LIMIT 1', a, b);
  S.safe = (a, b) => one(map, 'WITH RECURSIVE walk(id, d) AS (SELECT ?, 0 UNION SELECT door.b, d + 1 FROM walk JOIN door ON door.a = walk.id JOIN room ON room.id = door.b WHERE d < 200 AND NOT room.blocked) SELECT d FROM walk WHERE id = ? LIMIT 1', a, b);
  S.reach = (a) => one(map, 'WITH RECURSIVE walk(id, d) AS (SELECT ?, 0 UNION SELECT door.b, d + 1 FROM walk JOIN door ON door.a = walk.id WHERE d < 5) SELECT count(DISTINCT id) FROM walk', a);
  S.supply = (a) => one(map, "WITH RECURSIVE s(id) AS (SELECT ? UNION SELECT door.b FROM s JOIN door ON door.a = s.id JOIN room ON room.id = door.b WHERE room.owner = 'red') SELECT count(*) FROM s", a);
  S.kin = (a, b) => one(rest, 'WITH RECURSIVE x(id, d) AS (SELECT ?, 0 UNION SELECT child.b, d + 1 FROM x JOIN child ON child.a = x.id WHERE d < 5), y(id, d) AS (SELECT ?, 0 UNION SELECT child.b, d + 1 FROM y JOIN child ON child.a = y.id WHERE d < 5) SELECT count(*) FROM (SELECT id FROM x WHERE d > 0 INTERSECT SELECT id FROM y WHERE d > 0)', a, b);
  S.access = (d) => one(rest, 'WITH RECURSIVE g(id) AS (SELECT g FROM opens WHERE d = ? UNION SELECT sub.child FROM g JOIN sub ON sub.parent = g.id) SELECT count(DISTINCT member.p) FROM g JOIN member ON member.g = g.id', d);
  S.plot = (p) => one(rest, 'SELECT count(*) FROM friend f1 JOIN friend f2 ON f2.a = f1.b JOIN rival r1 ON r1.a = f1.b JOIN rival r2 ON r2.a = f2.b AND r2.b = r1.b WHERE f1.a = ?1 AND f2.b <> ?1', p);
  S.fork = (i) => { const bytes = sq.capi.sqlite3_js_db_export(map); const db = fresh(); const at = sq.wasm.allocFromTypedArray(bytes); db.checkRc(sq.capi.sqlite3_deserialize(db.pointer, 'main', at, bytes.byteLength, bytes.byteLength, sq.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sq.capi.SQLITE_DESERIALIZE_RESIZEABLE)); one(db, 'UPDATE room SET kind = ? WHERE id = 5 RETURNING kind', `copy ${i}`); const ok = one(map, 'SELECT kind FROM room WHERE id = 5') !== one(db, 'SELECT kind FROM room WHERE id = 5'); shut(db); return ok; };
  return S;
}
