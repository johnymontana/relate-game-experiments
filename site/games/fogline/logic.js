// Fogline: territory war where no side can read another side's database.
//
// field           the true map
// intel:<side>    one per side: every region as that side last saw it, and when
//
// Rivals plan with exactly the same rules you do, from their own intel and nothing else. They cannot
// cheat, and they can be lied to: a bluff is a false row written into a rival's database.
import { rng } from '../../lib/rng.js';
import { scatter, voronoi, borders } from '../../lib/geo.js';
import { seed as sow } from '../../lib/relate.js';

export const SIDES = {
  you: { name: 'You', color: '#e9b22f', dark: '#8a6410' },
  crimson: { name: 'Crimson', color: '#d2503f', dark: '#7c2318' },
  teal: { name: 'Teal', color: '#3aa39a', dark: '#14564f' },
  plum: { name: 'Plum', color: '#9a6aa6', dark: '#573160' },
};
export const LEVELS = [
  { name: 'Two banners', regions: 16, sides: ['you', 'crimson'], goal: 9, turns: 16, foeOrders: 2 },
  { name: 'Three banners', regions: 21, sides: ['you', 'crimson', 'teal'], goal: 11, turns: 20, foeOrders: 2 },
  { name: 'Four banners', regions: 26, sides: ['you', 'crimson', 'teal', 'plum'], goal: 11, turns: 24, foeOrders: 2 },
];
const NAMES = ['Aldmoor', 'Brack', 'Cairn', 'Dunmere', 'Elmet', 'Farrow', 'Gorse', 'Hythe', 'Isk', 'Jarrow', 'Keld', 'Lune', 'Marrick', 'Nidd', 'Orrin', 'Penhow', 'Quern', 'Rook', 'Sarn', 'Tarn', 'Usk', 'Vane', 'Wold', 'Yarrow', 'Thorne', 'Skell'];

// Everything reachable from a capital without leaving its owner's land.
const SUPPLIED = `MATCH ANY SHORTEST (c:Region {seat: $f, owner: $f}) ((a)-[:BORDERS]-(b WHERE b.owner = $f))* (r:Region) RETURN r.id AS id`;

export class Fogline {
  constructor(world, { level = 0, seed = 1 } = {}) {
    this.w = world; this.level = level; this.rules = LEVELS[level]; this.turn = 1; this.orders = 3; this.over = null;
    const r = (this.r = rng(seed * 101 + level));
    const n = this.rules.regions;
    const pts = scatter(r, n, 1); this.cells = voronoi(pts);
    const names = r.shuffle(NAMES);
    const seats = []; // capitals as far apart as possible
    const d = (i, j) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
    seats.push(pts.map((p, i) => [p.y - Math.abs(p.x - 0.5) * 0.3, i]).sort((a, b) => b[0] - a[0])[0][1]);
    while (seats.length < this.rules.sides.length) seats.push(pts.map((_, i) => [Math.min(...seats.map((s) => d(i, s))), i]).sort((a, b) => b[0] - a[0])[0][1]);
    const f = (this.field = world.open('field', { label: 'The field', color: '#f3ead2', sealed: true, note: 'The true map.' }));
    f.q('CREATE CONSTRAINT FOR (r:Region) REQUIRE r.id IS UNIQUE');
    sow(f, pts.map((p, i) => { const s = seats.indexOf(i); const own = s >= 0 ? this.rules.sides[s] : 'none';
      return ['Region', { id: i, name: names[i], x: p.x, y: p.y, owner: own, troops: s >= 0 ? 5 : r.int(1, 2), ...(s >= 0 ? { seat: own } : {}) }]; }),
    borders(this.cells).map(([a, b]) => [a, 'BORDERS', b]));
    this.intel = {};
    for (const s of this.rules.sides) {
      const db = (this.intel[s] = world.fork('field', `intel:${s}`, { label: s === 'you' ? 'Your intel' : `${SIDES[s].name} intel`, color: SIDES[s].color, sealed: s !== 'you', note: s === 'you' ? 'The map you are looking at.' : `What ${SIDES[s].name} believes. It plans from this and nothing else.` }));
      db.q('CREATE CONSTRAINT FOR (r:Region) REQUIRE r.id IS UNIQUE');
      db.q('MATCH (r:Region) WHERE coalesce(r.seat, "") <> $s SET r.owner = "?", r.troops = 0, r.seen = 0 REMOVE r.seat', { s });
      this.scout(s);
    }
  }

  /** What a side can see right now, copied from the field into that side's own database. */
  scout(s) {
    const seen = this.field.q(
      `MATCH (r:Region {owner: $s}) OPTIONAL MATCH (r)-[:BORDERS]-(n)
       WITH collect(r) + collect(n) AS rs UNWIND rs AS x
       RETURN DISTINCT x.id AS id, x.owner AS owner, x.troops AS troops, x.seat AS seat`, { s });
    if (seen.length) this.w.total.crossings++, this.intel[s].q('UNWIND $seen AS k MATCH (r:Region {id: k.id}) SET r.owner = k.owner, r.troops = k.troops, r.seat = k.seat, r.seen = $t REMOVE r.lie', { seen, t: this.turn });
  }

  supplied(s, db = this.field) { return new Set(db.col(SUPPLIED, { f: s })); }
  region(id, db = this.field) { return db.row('MATCH (r:Region {id: $id}) RETURN r.id AS id, r.name AS name, r.owner AS owner, r.troops AS troops, r.seat AS seat', { id }); }
  map(s) { return this.intel[s].q('MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.x AS x, r.y AS y, r.owner AS owner, r.troops AS troops, r.seat AS seat, r.seen AS seen ORDER BY id'); }
  targets(id) { return this.field.col('MATCH (:Region {id: $id})-[:BORDERS]-(n:Region) RETURN n.id AS id', { id }); }

  /** Move troops. Combat is plain arithmetic: more attackers than defenders takes the ground. */
  march(s, from, to, half = false) {
    const a = this.region(from); const b = this.region(to);
    if (a.owner !== s || a.troops < 2 || !this.targets(from).includes(to)) return null;
    const n = half ? Math.max(1, Math.floor(a.troops / 2)) : a.troops - 1;
    const wall = b.seat && b.seat === b.owner ? 2 : 0;
    const out = { side: s, from, to, n, was: b.owner, seat: b.seat };
    if (b.owner === s) { this.set(from, s, a.troops - n); this.set(to, s, b.troops + n); out.kind = 'move'; } else if (n > b.troops + wall) {
      this.set(from, s, a.troops - n); this.set(to, s, n - Math.max(0, b.troops)); out.kind = 'take';
    } else { this.set(from, s, a.troops - n); this.set(to, b.owner, Math.max(0, b.troops - Math.max(0, n - wall))); out.kind = 'repelled'; }
    this.scout(s);
    return out;
  }

  set(id, owner, troops) { this.field.q('MATCH (r:Region {id: $id}) SET r.owner = $owner, r.troops = $troops', { id, owner, troops: Math.min(12, troops) }); }

  order(from, to, half) {
    if (this.over || this.orders < 1) return null;
    const out = this.march('you', from, to, half);
    if (out) { this.orders--; this.check(); }
    return out;
  }

  /** Lie. Every rival now believes this region is stronger, or weaker, than it is. */
  bluff(id, strong) {
    const a = this.region(id);
    if (this.over || this.orders < 1 || a.owner !== 'you') return false;
    this.orders--;
    this.lies = { ...(this.lies ?? {}), [id]: strong ? a.troops + 6 : 0 };
    return true;
  }

  check() {
    const n = this.field.val('MATCH (r:Region {owner: "you"}) RETURN count(r) AS c');
    const rivals = this.field.val('MATCH (r:Region) WHERE r.seat = r.owner AND r.seat <> "you" RETURN count(r) AS c');
    if (n >= this.rules.goal || !rivals) this.over = 'won';
    else if (!this.field.val('MATCH (r:Region {seat: "you", owner: "you"}) RETURN count(r) AS c')) this.over = 'lost';
  }

  /** One side's whole turn, judged from its own database. The same planner plays your side in the tests. */
  plan(s) {
    const db = this.intel[s];
    const foes = db.q(
      `MATCH (m:Region {owner: $s})-[:BORDERS]-(t:Region) WHERE t.owner <> $s
       WITH m, t, m.troops - 1 - t.troops - CASE WHEN t.seat = t.owner THEN 2 ELSE 0 END AS edge
       WHERE m.troops > 1 AND edge > 0
       RETURN m.id AS from, t.id AS to, t.owner AS owner, edge,
              CASE WHEN t.seat = t.owner THEN 8 ELSE 0 END + CASE WHEN t.owner IN ['none', '?'] THEN 1 ELSE 2 END
                + CASE WHEN edge > 3 THEN 1.0 ELSE edge / 3.0 END - ($t - t.seen) * 0.5 AS worth
       ORDER BY worth DESC LIMIT 4`, { s, t: this.turn });
    // Would taking it cut their supply? Try it inside a transaction, count, and undo.
    for (const f of foes) if (f.owner !== 'none' && f.owner !== '?') {
      const before = db.val(SUPPLIED.replace('RETURN r.id AS id', 'RETURN count(r) AS c'), { f: f.owner });
      const after = db.suppose((d) => { d.q('MATCH (r:Region {id: $id}) SET r.owner = $s', { id: f.to, s }); return d.val(SUPPLIED.replace('RETURN r.id AS id', 'RETURN count(r) AS c'), { f: f.owner }); });
      f.worth += Math.max(0, before - after - 1) * 1.5;
    }
    foes.sort((a, b) => b.worth - a.worth);
    if (foes.length) return { from: foes[0].from, to: foes[0].to };
    // Nothing to attack: walk the biggest idle garrison toward the nearest frontier, through its own land.
    const idle = db.row(
      `MATCH (m:Region {owner: $s}) WHERE m.troops > 1 AND NOT EXISTS { (m)-[:BORDERS]-(o:Region) WHERE o.owner <> $s }
       RETURN m.id AS id ORDER BY m.troops DESC LIMIT 1`, { s });
    if (!idle) return null;
    const step = db.val(
      `MATCH p = ANY SHORTEST (m:Region {id: $id}) ((a)-[:BORDERS]-(b WHERE b.owner = $s))+ (e:Region)
       WHERE EXISTS { (e)-[:BORDERS]-(o:Region) WHERE o.owner <> $s }
       RETURN nodes(p)[1].id AS id ORDER BY length(p) LIMIT 1`, { id: idle.id, s });
    return step == null ? null : { from: idle.id, to: step };
  }

  endTurn() {
    if (this.over) return [];
    const log = [];
    for (const s of this.rules.sides.slice(1)) {
      this.scout(s);
      for (const [id, troops] of Object.entries(this.lies ?? {})) this.intel[s].q('MATCH (r:Region {id: $id}) SET r.troops = $troops, r.owner = "you", r.lie = true', { id: Number(id), troops });
      for (let k = 0; k < this.rules.foeOrders && !this.over; k++) {
        const o = this.plan(s); if (!o) break;
        const lied = this.lies && o.to in this.lies;
        const out = this.march(s, o.from, o.to);
        if (!out) { this.intel[s].q('MATCH (r:Region {id: $id}) SET r.troops = 0', { id: o.from }); continue; }
        out.lied = lied; log.push(out); this.check();
      }
    }
    this.lies = null;
    // Supply: connected land gains a troop, cut-off land starves.
    for (const s of this.rules.sides) {
      const ok = [...this.supplied(s)];
      this.field.q('MATCH (r:Region {owner: $s}) WHERE r.id IN $ok SET r.troops = CASE WHEN r.troops >= 12 THEN 12 ELSE r.troops + CASE WHEN r.seat = $s THEN 2 ELSE 1 END END', { s, ok });
      this.field.q('MATCH (r:Region {owner: $s}) WHERE NOT r.id IN $ok SET r.troops = r.troops - 1 WITH r WHERE r.troops <= 0 SET r.owner = "none", r.troops = 0', { s, ok });
    }
    this.turn++; this.orders = 3;
    for (const s of this.rules.sides) this.scout(s);
    this.check();
    if (!this.over && this.turn > this.rules.turns) this.over = 'stalled';
    const eyes = new Set(this.map('you').filter((r) => r.seen === this.turn).map((r) => r.id));
    return log.filter((e) => e.was === 'you' || eyes.has(e.to));
  }

  score() { return this.over === 'won' ? 200 - this.turn * 5 + this.field.val('MATCH (r:Region {owner: "you"}) RETURN sum(r.troops) AS n') : 0; }
}
