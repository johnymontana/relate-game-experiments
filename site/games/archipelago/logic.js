// Archipelago: every island is a food web in its own database.
//
// almanac        what eats what, anywhere
// atlas          the islands, the currents between them, and the ferry log
// isle:<name>    the species living there and only the EATS links that exist there
// forecast:...   a copy of an island, run forward and thrown away
//
// Moving two foxes is a delete in one graph and a create in another. The arriving species is wired into its
// new web by asking the almanac about exactly the neighbours it will find.
import { seed as sow } from '../../lib/relate.js';
import { SPECIES, IDS, CAP, draft, living } from './model.js';

export { SPECIES, IDS, CAP };
export const LEVELS = [
  { name: 'Three islands', isles: 3, years: 6, trips: 1, seeds: [1084, 1487, 444, 560, 149, 344] },
  { name: 'Two boats', isles: 3, years: 8, trips: 2, seeds: [13, 45, 101, 149, 184, 15] },
  { name: 'Four islands', isles: 4, years: 10, trips: 2, seeds: [174, 23, 56, 125, 31] },
];
const NAMES = ['Skerry', 'Ormond', 'Tolsay', 'Lingay'];
export const SPOTS = { 3: [[0.27, 0.24], [0.72, 0.5], [0.28, 0.77]], 4: [[0.27, 0.25], [0.74, 0.25], [0.26, 0.75], [0.74, 0.75]] };

// One year, for the whole web at once. Everything is read before anything is written.
const YEAR = `MATCH (s:Species)
OPTIONAL MATCH (s)-[:EATS]->(f:Species) WITH s, sum(f.n) AS food
OPTIONAL MATCH (h:Species)-[:EATS]->(s) WITH s, food, sum(h.n * 0.5 / COUNT { (h)-[:EATS]->(:Species) }) AS bite
WITH s, bite, CASE
  WHEN s.kind = 'plant' THEN s.n + 2 + s.n / 3
  WHEN food >= 2 * s.n THEN s.n + 1 + s.n / 5
  WHEN food < s.n THEN s.n - toInteger(ceil(s.n / 3.0))
  ELSE s.n END AS grown
WITH collect({s: s, n: CASE WHEN grown > $cap THEN $cap ELSE grown END - toInteger(round(bite))}) AS next
UNWIND next AS x WITH x.s AS s, x.n AS n SET s.n = n`;

export class Archipelago {
  constructor(world, { level = 0, seed } = {}) {
    this.w = world; this.level = level; const L = (this.rules = LEVELS[level]); const s = seed ?? L.seeds[0]; const d = (this.d = draft(s, L));
    this.goal = Math.round(d.idle + (d.good - d.idle) * 0.6); this.year = 1; this.trips = L.trips; this.over = null; this.names = NAMES.slice(0, L.isles);
    this.almanac = world.open('almanac', { label: 'Almanac', color: '#f7e6a1', note: 'What eats what, anywhere in the sea. Islands only know their own share of it.' });
    sow(this.almanac, IDS.map((k) => ['Species', { id: k, name: SPECIES[k].name, kind: SPECIES[k].kind }]), IDS.flatMap((k) => SPECIES[k].eats.map((e) => [k, 'EATS', e])));
    this.atlas = world.open('atlas', { label: 'Atlas', color: '#ffffff', note: 'Islands, currents, and every trip the ferry has made.' });
    sow(this.atlas, this.names.map((n, i) => ['Island', { id: n, x: SPOTS[L.isles][i][0], y: SPOTS[L.isles][i][1] }]), d.links.map(([a, b]) => [this.names[a], 'CURRENT', this.names[b]]));
    this.isles = {};
    this.names.forEach((n, i) => {
      const db = (this.isles[n] = world.open(`isle:${n}`, { label: n, color: ['#f4a259', '#8cb369', '#e56b6f', '#b388c9'][i], note: 'Who lives here, how many, and who eats whom among them.' }));
      for (const [k, c] of Object.entries(d.world[i])) this.#settle(db, k, c);
    });
  }

  /** Put a species on an island and wire it to whoever is already there. */
  #settle(db, k, n) {
    const here = db.col('MATCH (s:Species) RETURN s.id'); this.w.total.crossings++;
    const links = this.almanac.q('MATCH (a:Species)-[:EATS]->(b:Species) WHERE (a.id = $k AND b.id IN $here) OR (b.id = $k AND a.id IN $here) RETURN a.id AS a, b.id AS b', { k, here });
    db.q('CREATE (:Species {id: $k, name: $name, kind: $kind, n: $n})', { k, n, name: SPECIES[k].name, kind: SPECIES[k].kind });
    if (links.length) db.q('UNWIND $links AS l MATCH (a:Species {id: l.a}), (b:Species {id: l.b}) CREATE (a)-[:EATS]->(b)', { links });
  }
  #tick(db) { db.q(YEAR, { cap: CAP }); return db.col('MATCH (s:Species) WHERE s.n <= 0 WITH s, s.id AS id DETACH DELETE s RETURN id'); }

  who(n) { return this.isles[n].q('MATCH (s:Species) RETURN s.id AS id, s.n AS n, [(s)-[:EATS]->(f) | f.id] AS eats, [(h)-[:EATS]->(s) | h.id] AS hunters ORDER BY s.kind, s.id'); }
  /** Species an island cannot spare: if they went, somebody there would have nothing left to eat. */
  keystones(n) { return this.isles[n].q('MATCH (k:Species)<-[:EATS]-(h) WHERE COUNT { (h)-[:EATS]->() } = 1 RETURN k.id AS id, collect(h.id) AS holds'); }
  routes(n) { return this.atlas.col('MATCH (:Island {id: $n})-[:CURRENT]-(m) RETURN m.id AS id ORDER BY id', { n }); }
  map() { return this.atlas.q('MATCH (i:Island) RETURN i.id AS id, i.x AS x, i.y AS y'); }
  currents() { return this.atlas.q('MATCH (a:Island)-[:CURRENT]->(b) RETURN a.id AS a, b.id AS b'); }
  alive() { return this.names.reduce((n, i) => n + this.isles[i].val('MATCH (s:Species) RETURN count(s)'), 0); }

  #move(from, to, k) {
    const n = Math.min(2, from.val('MATCH (s:Species {id: $k}) RETURN s.n', { k }));
    from.q('MATCH (s:Species {id: $k}) SET s.n = s.n - $n WITH s WHERE s.n <= 0 DETACH DELETE s', { k, n }); this.w.total.crossings++;
    if (to.val('MATCH (s:Species {id: $k}) SET s.n = CASE WHEN s.n + $n > $cap THEN $cap ELSE s.n + $n END RETURN s.n', { k, n, cap: CAP }) == null) this.#settle(to, k, n);
    return n;
  }

  /** Fork both islands, make the move in the copies, run them forward, and throw them away. */
  forecast(k, a, b, years = Math.min(5, this.rules.years - this.year + 1)) {
    const pair = k ? [a, b] : [a]; const forks = pair.map((n) => this.w.fork(this.isles[n], `forecast:${n}`, { label: `${n}, maybe`, note: 'A copy, run forward.' }));
    if (k) this.#move(forks[0], forks[1], k);
    const read = (db) => Object.fromEntries(db.q('MATCH (s:Species) RETURN s.id AS id, s.n AS n').map((x) => [x.id, x.n]));
    const out = pair.map((n, i) => { const rows = [read(forks[i])]; for (let y = 0; y < years; y++) { this.#tick(forks[i]); rows.push(read(forks[i])); } return { isle: n, rows }; });
    for (const n of pair) this.w.close(`forecast:${n}`);
    return out;
  }

  send(k, a, b) {
    if (this.over || this.trips < 1 || !this.routes(a).includes(b) || !this.who(a).some((s) => s.id === k)) return null;
    this.trips--; const n = this.#move(this.isles[a], this.isles[b], k);
    this.atlas.q('MATCH (a:Island {id: $a}), (b:Island {id: $b}) CREATE (a)-[:SHIPPED {what: $k, n: $n, year: $y}]->(b)', { a, b, k, n, y: this.year });
    return { k, a, b, n };
  }
  endYear() {
    if (this.over) return null; const gone = this.names.flatMap((n) => this.#tick(this.isles[n]).map((k) => ({ isle: n, k })));
    this.year++; this.trips = this.rules.trips; if (this.year > this.rules.years) { this.year = this.rules.years; this.trips = 0; this.over = this.alive() >= this.goal ? 'won' : 'lost'; }
    return gone;
  }
  state() { return this.names.map((n) => Object.fromEntries(this.isles[n].q('MATCH (s:Species) RETURN s.id AS id, s.n AS n').map((x) => [x.id, x.n]))); }
}
export { living };
