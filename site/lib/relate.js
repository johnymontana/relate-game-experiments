// The thin layer between the games and Relate.
//
// Three ideas live here:
//   GraphDb  one open Relate database, with every statement timed
//   World    the set of databases one game has open, and the traffic between them
//   dump / load / fork / copy   the only ways data ever crosses from one database to another
//
// Relate runs one statement against one graph. There is no cross-database query, so every crossing
// is an explicit read from one handle followed by a write to another. The games lean on that.

let RelateDb = null;
let isWasmTrap = () => false;
export const WASM_BYTES = 17328168; // relate_bg.wasm in @relate/relate-wasm 1.7.0, uncompressed

/** Hand the engine classes in. The browser and Node loaders both end here. */
export function useEngine(mod, trap) {
  RelateDb = mod.RelateDb;
  if (trap) isWasmTrap = trap;
}

/** Browser loader: streams the module so a phone sees real progress instead of a frozen page. */
export async function loadInBrowser(base, onProgress = () => {}) {
  const t0 = performance.now();
  const [mod, trap] = await Promise.all([
    import(`${base}relate.js`),
    import(`${base}trap.js`),
  ]);
  const res = await fetch(`${base}relate_bg.wasm`);
  if (!res.ok) throw new Error(`The engine file did not load (${res.status}).`);
  let seen = 0;
  const counted = res.body.pipeThrough(new TransformStream({
    transform(chunk, ctl) {
      seen += chunk.byteLength;
      onProgress(Math.min(1, seen / WASM_BYTES));
      ctl.enqueue(chunk);
    },
  }));
  const body = new Response(counted, { headers: { 'content-type': 'application/wasm' } });
  await mod.default({ module_or_path: body });
  useEngine(mod, trap.isWasmTrap);
  return performance.now() - t0;
}

/**
 * The first use of each kind of statement is slow (40 to 160 ms), because the browser is still compiling that part
 * of the engine. These steps use most kinds once on a throwaway database, so a menu can spend the time instead of
 * the first turn of a game. Each step is its own task: run one per idle moment and stop whenever you like.
 */
export function* warmUp() {
  const db = new RelateDb(); const q = (c, p) => db.execute(c, p ? JSON.stringify(p) : null);
  try {
    yield q('CREATE CONSTRAINT FOR (n:W) REQUIRE n.id IS UNIQUE');
    yield q('UNWIND $nodes AS n CREATE (x:$(n.l)) SET x = n.p WITH collect(x) AS xs UNWIND $rels AS r WITH xs[r.s] AS a, xs[r.t] AS b, r CREATE (a)-[e:$(r.y)]->(b) SET e = r.p',
      { nodes: [0, 1, 2, 3].map((id) => ({ l: ['W'], p: { id, on: true } })), rels: [0, 1, 2].map((s) => ({ s, t: s + 1, y: 'R', p: { n: s } })) });
    yield q('MATCH (n) RETURN elementId(n) AS i, labels(n) AS l, properties(n) AS p');
    yield q('MATCH (a)-[r]->(b) RETURN elementId(a) AS s, elementId(b) AS t, type(r) AS y, properties(r) AS p');
    yield q('MATCH p = ANY SHORTEST (a:W {id: 0})-[:R]-+(b:W) WHERE a <> b RETURN b.id AS id, [n IN nodes(p) | n.id] AS via ORDER BY length(p), id');
    yield q('MATCH ANY SHORTEST (a:W {id: 0}) ((x)-[:R]-(y WHERE y.on))* (b:W) RETURN b.id');
    yield q('MATCH (a:W)-[:R]->{0,3}(b) RETURN DISTINCT b.id AS id, count(*) AS c, max(b.id) AS m');
    yield q('MATCH (a:W) OPTIONAL MATCH (a)-[r:R]->(b) WITH a, sum(b.id) AS s, collect(b.id) AS c RETURN a.id AS id, s, c, [(a)-[:R]->(z) | z.id] AS n, CASE WHEN COUNT { (a)--() } > 1 THEN 1 ELSE 0 END AS k, EXISTS { (a)-[:R]->() } AS e');
    yield q('MERGE (a:W {id: 9}) ON CREATE SET a.on = false MERGE (b:W {id: 0}) MERGE (a)-[r:R]->(b) SET r.n = 1');
    yield (db.begin(), q('MATCH (a:W {id: 9})-[r:R]->() DELETE r WITH a SET a.on = NOT a.on DETACH DELETE a'), db.rollback());
  } finally { db.free(); }
}

export class CypherError extends Error {
  constructor(message, cypher, db) {
    super(`${db}: ${message}`);
    this.cypher = cypher;
  }
}

const MAX_LOG = 400;

export class GraphDb {
  constructor(world, name, meta = {}, handle = null) {
    this.world = world;
    this.name = name;
    this.meta = { label: name, color: '#888', sealed: false, ...meta };
    this.h = handle ?? new RelateDb();
    this.version = 0; // bumped by every write, so views and the lens know when to redraw
    this.bundle = !!handle;
  }

  /** Run one statement and return its rows. Throws on a Cypher error. */
  q(cypher, params) { return this.#run(cypher, params).rows; }
  /** First row, or null. */
  row(cypher, params) { return this.#run(cypher, params).rows[0] ?? null; }
  /** First column of the first row, or null. */
  val(cypher, params) {
    const r = this.#run(cypher, params);
    return r.rows.length ? r.rows[0][r.columns[0]] : null;
  }
  /** First column of every row. */
  col(cypher, params) {
    const r = this.#run(cypher, params);
    return r.rows.map((x) => x[r.columns[0]]);
  }

  /** Run without touching the metrics or the query log: for the lens, which must not measure itself. */
  peek(cypher, params) {
    const r = JSON.parse(this.h.execute(cypher, params ? JSON.stringify(params) : null, this.bundle ? undefined : { readOnly: true }));
    if (r.error) throw new CypherError(r.error, cypher, this.name);
    return r;
  }

  #run(cypher, params) {
    const t0 = performance.now();
    let r;
    try {
      r = JSON.parse(this.h.execute(cypher, params ? JSON.stringify(params) : null));
    } catch (err) {
      if (isWasmTrap(err)) this.world.onTrap?.(err);
      throw err;
    }
    const ms = performance.now() - t0;
    if (r.error) throw new CypherError(r.error, cypher, this.name);
    const s = r.stats ?? {};
    const wrote = !!(s.nodes_created || s.nodes_deleted || s.relationships_created || s.relationships_deleted
      || s.properties_set || s.labels_added || s.labels_removed);
    if (wrote) this.version++;
    this.world.record({ db: this, cypher, params, ms, rows: r.rows.length, wrote });
    return r;
  }

  /** All-or-nothing group of statements. */
  tx(fn) {
    this.h.begin();
    try {
      const out = fn(this);
      this.h.commit();
      return out;
    } catch (err) {
      try { this.h.rollback(); } catch { /* already rolled back */ }
      throw err;
    }
  }

  /** Run statements, read the answer, then undo everything. The engine's own "what if". */
  suppose(fn) {
    this.h.begin();
    try { return fn(this); } finally { this.h.rollback(); this.version++; }
  }

  counts() {
    const n = this.peek('MATCH (n) RETURN count(n) AS n').rows[0].n;
    const r = this.peek('MATCH ()-[r]->() RETURN count(r) AS n').rows[0].n;
    return { nodes: n, rels: r };
  }

  close() { if (this.h) { this.h.free(); this.h = null; } }
}

export class World {
  constructor(slug) {
    this.slug = slug;
    this.dbs = new Map();
    this.log = [];
    this.times = [];
    this.total = { queries: 0, ms: 0, writes: 0, opened: 0, crossings: 0, peakOpen: 0 };
    this.listeners = new Set();
  }

  open(name, meta, { bytes } = {}) {
    if (this.dbs.has(name)) throw new Error(`${name} is already open`);
    const db = new GraphDb(this, name, meta, bytes ? RelateDb.openBundle(bytes) : null);
    this.dbs.set(name, db);
    this.total.opened++;
    this.total.peakOpen = Math.max(this.total.peakOpen, this.dbs.size);
    return db;
  }

  get(name) {
    const db = this.dbs.get(name);
    if (!db) throw new Error(`no open database called ${name}`);
    return db;
  }

  close(name) {
    this.dbs.get(name)?.close();
    this.dbs.delete(name);
  }

  /** Copy a whole database into a new one. This is how timelines, forecasts and forged books are made. */
  fork(from, name, meta) {
    const src = typeof from === 'string' ? this.get(from) : from;
    const db = this.open(name, { ...src.meta, ...meta });
    load(db, dump(src));
    this.total.crossings++;
    return db;
  }

  record(entry) {
    entry.n = ++this.total.queries;
    this.total.ms += entry.ms;
    if (entry.wrote) this.total.writes++;
    this.times.push(entry.ms);
    if (this.times.length > 20000) this.times.splice(0, 10000);
    this.log.push(entry);
    if (this.log.length > MAX_LOG) this.log.splice(0, MAX_LOG / 2);
    for (const fn of this.listeners) fn(entry);
  }

  summary() {
    const t = [...this.times].sort((a, b) => a - b);
    const at = (p) => (t.length ? t[Math.min(t.length - 1, Math.floor(t.length * p))] : 0);
    return { ...this.total, open: this.dbs.size, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: t.at(-1) ?? 0 };
  }

  destroy() {
    for (const db of this.dbs.values()) db.close();
    this.dbs.clear();
    this.listeners.clear();
  }
}

/** Read a database into plain JSON. Nodes are positional, so nothing depends on engine ids. */
export function dump(db) {
  const rows = db.q('MATCH (n) RETURN elementId(n) AS i, labels(n) AS l, properties(n) AS p');
  const at = new Map(rows.map((n, i) => [n.i, i]));
  const rels = db.q('MATCH (a)-[r]->(b) RETURN elementId(a) AS s, elementId(b) AS t, type(r) AS y, properties(r) AS p');
  return {
    nodes: rows.map(({ l, p }) => ({ l, p })),
    rels: rels.map((r) => ({ s: at.get(r.s), t: at.get(r.t), y: r.y, p: r.p })),
  };
}

/** Write such JSON into a database in one statement. */
export function load(db, g) {
  if (!g.nodes.length) return db;
  if (!g.rels.length) {
    db.q('UNWIND $nodes AS n CREATE (x:$(n.l)) SET x = n.p', { nodes: g.nodes });
    return db;
  }
  db.q(`UNWIND $nodes AS n CREATE (x:$(n.l)) SET x = n.p
WITH collect(x) AS xs
UNWIND $rels AS r
WITH xs[r.s] AS a, xs[r.t] AS b, r
CREATE (a)-[e:$(r.y)]->(b) SET e = r.p`, g);
  return db;
}

/**
 * Seed helper: nodes are [label, props], rels are [fromId, TYPE, toId, props?]. Every node needs an id
 * unique inside this database.
 */
export function seed(db, nodes, rels = []) {
  const at = new Map(nodes.map(([, p], i) => [p.id, i]));
  return load(db, {
    nodes: nodes.map(([l, p]) => ({ l: Array.isArray(l) ? l : [l], p })),
    rels: rels.map(([s, y, t, p]) => {
      if (!at.has(s) || !at.has(t)) throw new Error(`seed: unknown endpoint in ${s} -${y}-> ${t}`);
      return { s: at.get(s), t: at.get(t), y, p: p ?? {} };
    }),
  });
}
