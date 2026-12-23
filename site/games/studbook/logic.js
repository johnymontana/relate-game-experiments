// Dragon Studbook: breeding, with a pedigree database per house.
//
// yours          your studbook: every dragon you own and every ancestor you know about
// house:<name>   one per rival: their dragons and pedigrees, as they tell it
// registry       hatchings the Crown witnessed. Incomplete, but never wrong.
//
// Buying a dragon copies its pedigree out of the seller's graph into yours. If two sellers share a
// grandmother, your graph discovers it when the copies meet. That is where inbreeding comes from.
import { rng } from '../../lib/rng.js';
import { seed as sow } from '../../lib/relate.js';

// One gene per trait, two copies each. Capital letters are dominant.
export const GENES = {
  scale: { A: 'plain scales', a: 'jewel scales' }, wing: { W: 'broad wings', w: 'swallow wings' }, horn: { H: 'straight horns', h: 'ram horns' }, fire: { F: 'red fire', f: 'blue fire' },
};
export const COLORS = ['#8f2f2a', '#3f6b4f', '#35507d', '#8a6a24', '#6b3f73', '#4a4a4f'];
const HOUSES = [['Ashgrove', '#7fb08a'], ['Merrow', '#7aa3d8'], ['Tarn', '#c792c0']];
const NAMES = ['Aurel', 'Brimble', 'Cinder', 'Dask', 'Ember', 'Fenwick', 'Gilt', 'Hesper', 'Ignis', 'Jory', 'Kestrel', 'Lark', 'Marrow', 'Nettle', 'Ochre', 'Pyrrha', 'Quill', 'Rufus', 'Sable', 'Thistle', 'Umber', 'Vesper', 'Wisp', 'Yarrow', 'Zephyr', 'Bracken', 'Clove', 'Dapple', 'Ermine', 'Flint', 'Garnet', 'Hazel', 'Ivory', 'Juniper', 'Linden', 'Mallow', 'Onyx', 'Pumice', 'Rowan', 'Sorrel', 'Tansy', 'Verity', 'Willow', 'Amber', 'Basalt', 'Coral', 'Drift', 'Echo', 'Fable', 'Glint', 'Heron', 'Inkling', 'Jasper', 'Kelp', 'Lumen', 'Moth', 'Nimbus', 'Opal', 'Petal', 'Rune', 'Slate', 'Tinder', 'Ursa', 'Vex', 'Wren', 'Yew', 'Zinnia', 'Birch', 'Cobble', 'Dune'];
export const GOAL = 60;
const G = 5; // generations that count toward inbreeding

/** Wright's coefficient: every loop through a common ancestor adds a half for each step around it. */
export const KIN = `MATCH (a:Dragon {id: $a}), (b:Dragon {id: $b})
MATCH p = (a)-[:PARENT]->{0,${G}}(x:Dragon), q = (b)-[:PARENT]->{0,${G}}(x)
WHERE none(n IN nodes(p)[0..-1] WHERE n IN nodes(q)) AND none(n IN nodes(q)[0..-1] WHERE n IN nodes(p))
RETURN sum(0.5 ^ (length(p) + length(q) + 1)) AS f, collect(DISTINCT x.name) AS via`;

export class Studbook {
  constructor(world, { seed = 1 } = {}) {
    this.w = world; const r = (this.r = rng(seed * 7919)); this.season = 1; this.seasons = 8; this.coins = 60; this.over = null; this.renown = 0; this.n = 0; this.news = [];
    this.names = r.shuffle(NAMES); this.bred = new Set();
    this.registry = world.open('registry', { label: 'Crown registry', color: '#e8c25a', note: 'Hatchings the Crown witnessed. Not every one, but none of these are lies.' });
    // The true family tree of the whole island. It lives only here in JavaScript for the setup, then is dealt out.
    const all = []; const mk = (gen, sire, dam, g) => { const d = { id: `d${++this.n}`, name: this.names[this.n - 1] ?? `Drake ${this.n}`, sex: r.chance(0.5) ? 'M' : 'F', gen, color: r.pick(COLORS), ...(g ?? this.#cross(sire, dam)) }; d.sire = sire?.id; d.dam = dam?.id; all.push(d); return d; };
    const wild = () => { const o = {}; for (const [k, v] of Object.entries(GENES)) { const [D, d] = Object.keys(v); o[k] = (r.chance(0.62) ? D : d) + (r.chance(0.62) ? D : d); } return o; };
    let last = Array.from({ length: 9 }, () => mk(0, null, null, wild())); last.forEach((d, i) => { d.sex = i % 2 ? 'M' : 'F'; });
    for (let gen = 1; gen <= 3; gen++) { const next = []; const F = last.filter((d) => d.sex === 'F'); const M = last.filter((d) => d.sex === 'M'); for (let k = 0; k < 10; k++) { const d = mk(gen, r.pick(M), r.pick(F)); d.sex = k % 2 ? 'M' : 'F'; next.push(d); } last = next; }
    this.truth = new Map(all.map((d) => [d.id, d]));
    const kin = (d, out = new Map()) => { if (!d || out.has(d.id)) return out; out.set(d.id, d); kin(this.truth.get(d.sire), out); kin(this.truth.get(d.dam), out); return out; };
    const node = (d) => ['Dragon', { id: d.id, name: d.name, sex: d.sex, color: d.color, scale: d.scale, wing: d.wing, horn: d.horn, fire: d.fire }];
    const sale = r.shuffle(last); this.houses = {}; this.forged = new Map();
    const seen = all.filter((d) => d.sire && r.chance(0.6)); const names = new Map(all.map((d) => [d.id, d.name]));
    sow(this.registry, [...names].map(([id, name]) => ['Dragon', { id, name }]), seen.flatMap((d) => [[d.id, 'PARENT', d.sire, { role: 'sire' }], [d.id, 'PARENT', d.dam, { role: 'dam' }]]));
    const liar = r.int(0, 2);
    HOUSES.forEach(([name, color], i) => {
      const db = (this.houses[name] = world.open(`house:${name}`, { label: `House ${name}`, color, note: `The book House ${name} shows buyers. It may not be honest.` })); db.coat = color;
      const mine = sale.slice(3 + i * 2, 5 + i * 2); const book = new Map(); mine.forEach((d) => kin(d, book));
      const rels = [...book.values()].filter((d) => d.sire).flatMap((d) => [[d.id, 'PARENT', d.sire, { role: 'sire' }], [d.id, 'PARENT', d.dam, { role: 'dam' }]]);
      sow(db, [...book.values()].map(node), rels);
      db.q('MATCH (d:Dragon) WHERE d.id IN $ids SET d.asking = $price', { ids: mine.map((d) => d.id), price: r.int(18, 30) });
      // One house swaps a sire for an unrelated name, to make a cousin look like an outcross.
      if (i === liar) {
        const lie = mine.find((d) => seen.includes(d)) ?? mine[0]; if (!seen.includes(lie)) { this.registry.q('MATCH (d:Dragon {id: $id}), (s:Dragon {id: $s}), (m:Dragon {id: $m}) CREATE (d)-[:PARENT {role: "sire"}]->(s), (d)-[:PARENT {role: "dam"}]->(m)', { id: lie.id, s: lie.sire, m: lie.dam }); }
        const other = r.pick(all.filter((x) => x.gen === 0 && x.sex === 'M' && x.id !== lie.sire)); if (!book.has(other.id)) sow(db, [node(other)]);
        db.q('MATCH (d:Dragon {id: $id})-[p:PARENT {role: "sire"}]->() DELETE p WITH d MATCH (x:Dragon {id: $o}) CREATE (d)-[:PARENT {role: "sire"}]->(x)', { id: lie.id, o: other.id }); this.forged.set(lie.id, name);
      }
    });
    this.yours = world.open('yours', { label: 'Your studbook', color: '#e0503c', note: 'Your dragons, their ancestors, and every hatching you have recorded.' });
    this.yours.q('CREATE CONSTRAINT FOR (d:Dragon) REQUIRE d.id IS UNIQUE');
    const mine = sale.slice(0, 3); mine[0].sex = 'F'; mine[1].sex = 'M'; const book = new Map(); mine.forEach((d) => kin(d, book));
    this.#copy({ nodes: [...book.values()].map((d) => node(d)[1]), rels: [...book.values()].filter((d) => d.sire).flatMap((d) => [{ c: d.id, p: d.sire, role: 'sire' }, { c: d.id, p: d.dam, role: 'dam' }]) });
    this.yours.q('MATCH (d:Dragon) WHERE d.id IN $ids SET d.owned = true, d.since = 0', { ids: mine.map((d) => d.id) });
    this.#orders();
  }

  #cross(a, b) { const o = {}; for (const k of Object.keys(GENES)) { const x = a[k][this.r.int(0, 1)]; const y = b[k][this.r.int(0, 1)]; o[k] = [x, y].sort().join(''); } return o; }
  #copy(g) {
    this.yours.q('UNWIND $nodes AS n MERGE (d:Dragon {id: n.id}) ON CREATE SET d += n', { nodes: g.nodes });
    if (g.rels.length) this.yours.q('UNWIND $rels AS r MATCH (c:Dragon {id: r.c}), (p:Dragon {id: r.p}) MERGE (c)-[:PARENT {role: r.role}]->(p)', { rels: g.rels });
  }

  /** What buyers want. Recessive traits pay best, because they need both parents to carry them. */
  #orders() {
    this.orders ??= [];
    while (this.orders.length < 3) {
      const hard = Math.min(3, 1 + Math.floor((this.season + this.orders.length) / 3)); const want = {}; let pay = 14;
      for (const k of this.r.shuffle(Object.keys(GENES)).slice(0, hard)) { const [D, d] = Object.keys(GENES[k]); const rec = this.r.chance(0.65); want[k] = rec ? d : D; pay += rec ? 14 : 5; }
      this.orders.push({ id: `o${this.season}${this.orders.length}${this.r.int(10, 99)}`, want, pay, purity: this.r.pick([0.13, 0.13, 0.07]) });
    }
  }

  dragons() { return this.yours.q('MATCH (d:Dragon {owned: true}) RETURN d.id AS id, d.name AS name, d.sex AS sex, d.color AS color, d.scale AS scale, d.wing AS wing, d.horn AS horn, d.fire AS fire, d.since AS since, coalesce(d.f, 0.0) AS f ORDER BY d.since, id'); }
  market() { return Object.entries(this.houses).flatMap(([house, db]) => db.q('MATCH (d:Dragon) WHERE d.asking IS NOT NULL RETURN d.id AS id, d.name AS name, d.sex AS sex, d.color AS color, d.scale AS scale, d.wing AS wing, d.horn AS horn, d.fire AS fire, d.asking AS price ORDER BY id').map((d) => ({ ...d, house }))); }

  /** Inbreeding of a foal of these two, from whatever your own book knows. */
  kinship(a, b, db = this.yours) { const x = db.row(KIN, { a, b }); return { f: x?.f ?? 0, via: x?.via ?? [] }; }

  /** The same question for a dragon you do not own yet: the seller's pedigree is copied in, asked, and rolled back. */
  tryOn(house, id, mate) {
    const g = this.pedigree(this.houses[house], id); this.w.total.crossings++;
    return this.yours.suppose(() => { this.#copy(g); return this.kinship(id, mate); });
  }
  pedigree(db, id) {
    const nodes = db.q('MATCH (:Dragon {id: $id})-[:PARENT]->{0,5}(x:Dragon) RETURN DISTINCT x.id AS id, x.name AS name, x.sex AS sex, x.color AS color, x.scale AS scale, x.wing AS wing, x.horn AS horn, x.fire AS fire', { id });
    const rels = db.q('MATCH (:Dragon {id: $id})-[:PARENT]->{0,4}(x:Dragon)-[r:PARENT]->(y) RETURN DISTINCT x.id AS c, y.id AS p, r.role AS role', { id });
    return { nodes, rels };
  }
  tree(id, db = this.yours, deep = 3) { return db.q(`MATCH p = (:Dragon {id: $id})-[:PARENT]->{0,${deep}}(x:Dragon) RETURN [r IN relationships(p) | r.role] AS via, x.id AS id, x.name AS name ORDER BY size(via)`, { id }); }

  /** Ask the Crown: which parents in this pedigree does the registry contradict? */
  check(house, id) {
    if (this.coins < 3) return null; this.coins -= 3;
    const claims = this.pedigree(this.houses[house], id).rels; this.w.total.crossings += 2;
    return this.registry.q(`UNWIND $claims AS c MATCH (d:Dragon {id: c.c})-[:PARENT {role: c.role}]->(real:Dragon) WHERE real.id <> c.p MATCH (told:Dragon {id: c.p})
      RETURN d.id AS id, d.name AS child, c.role AS role, told.name AS told, real.name AS real, real.id AS realId`, { claims });
  }
  buy(house, id, fix = []) {
    const db = this.houses[house]; const price = db.val('MATCH (d:Dragon {id: $id}) RETURN d.asking', { id });
    if (this.over || price == null || price > this.coins || this.dragons().length >= 9) return false;
    this.coins -= price; const g = this.pedigree(db, id); this.w.total.crossings++; this.#copy(g);
    // Whatever the seller wrote, blood is blood: the truth is what foals inherit.
    for (const x of fix) this.yours.q('MATCH (c:Dragon {id: $c})-[p:PARENT {role: $role}]->() DELETE p WITH c MERGE (r:Dragon {id: $r}) ON CREATE SET r.name = $name CREATE (c)-[:PARENT {role: $role}]->(r)', { c: x.id, role: x.role, r: x.realId, name: x.real });
    this.yours.q('MATCH (d:Dragon {id: $id}) SET d.owned = true, d.since = $s, d.from = $house', { id, s: this.season, house }); db.q('MATCH (d:Dragon {id: $id}) REMOVE d.asking', { id });
    return true;
  }

  /** True inbreeding, from the real family tree and not from anyone's book. */
  #blood(a, b) {
    const t = this.truth; const paths = (id, p = [], out = []) => { out.push([...p, id]); const d = t.get(id); if (d?.sire && p.length < G) { paths(d.sire, [...p, id], out); paths(d.dam, [...p, id], out); } return out; };
    let f = 0; const B = paths(b); for (const p of paths(a)) for (const q of B) if (p.at(-1) === q.at(-1)) { const P = p.slice(0, -1); const Q = q.slice(0, -1); if (!P.some((x) => q.includes(x)) && !Q.some((x) => p.includes(x))) f += 0.5 ** (P.length + Q.length + 1); }
    return f;
  }
  breed(a, b) {
    const A = this.truth.get(a); const B = this.truth.get(b); const own = this.dragons(); const da = own.find((d) => d.id === a); const db = own.find((d) => d.id === b);
    if (this.over || !da || !db || da.sex === db.sex || this.bred.has(a) || this.bred.has(b) || own.length >= 9) return null;
    this.bred.add(a); this.bred.add(b);
    const [sire, dam] = da.sex === 'M' ? [A, B] : [B, A]; const f = this.#blood(a, b);
    if (this.r.chance(Math.min(0.9, f * 2.4))) { this.news.push(`${da.name} and ${db.name}: the egg was cold.`); return { cold: true, f }; }
    const d = { id: `d${++this.n}`, name: this.names[this.n - 1] ?? `Drake ${this.n}`, sex: this.r.chance(0.5) ? 'M' : 'F', color: this.r.pick([A.color, B.color]), ...this.#cross(sire, dam), sire: sire.id, dam: dam.id };
    this.truth.set(d.id, d); const book = this.kinship(a, b).f;
    this.yours.q(`MATCH (s:Dragon {id: $sire}), (m:Dragon {id: $dam}) CREATE (d:Dragon {id: $id, name: $name, sex: $sex, color: $color, scale: $scale, wing: $wing, horn: $horn, fire: $fire, owned: true, since: $since, f: $f})
      CREATE (d)-[:PARENT {role: 'sire'}]->(s), (d)-[:PARENT {role: 'dam'}]->(m)`, { ...d, since: this.season, f: Math.max(f, book) });
    return { foal: d, f };
  }

  fits(order, d) { return Object.entries(order.want).every(([k, v]) => (v === v.toLowerCase() ? d[k] === v + v : d[k].includes(v))) && d.f <= order.purity; }
  sell(orderId, id) {
    const o = this.orders.find((x) => x.id === orderId); const d = this.dragons().find((x) => x.id === id); if (this.over || !o || !d || !this.fits(o, d)) return false;
    this.coins += o.pay; this.renown += Math.round(o.pay / 2); this.yours.q('MATCH (d:Dragon {id: $id}) SET d.owned = false, d.sold = $s', { id, s: this.season }); this.orders = this.orders.filter((x) => x !== o); return true;
  }
  release(id) { this.yours.q('MATCH (d:Dragon {id: $id}) SET d.owned = false', { id }); this.coins += 4; }

  /** The chance of a foal showing what an order wants. Plain Mendel, two letters from each parent. */
  odds(order, a, b) { const A = this.truth.get(a); const B = this.truth.get(b); return Object.entries(order.want).reduce((p, [k, v]) => { const low = v === v.toLowerCase(); let n = 0; for (const x of A[k]) for (const y of B[k]) if (low ? x === v && y === v : x === v || y === v) n++; return (p * n) / 4; }, 1); }

  nextSeason() {
    if (this.over) return []; this.season++; this.bred.clear(); const news = this.news; this.news = []; this.coins -= Math.max(0, this.dragons().length - 4) * 2;
    // Rival houses breed too, in their own books, choosing the least related pair they know of.
    for (const [house, db] of Object.entries(this.houses)) {
      if (!this.r.chance(0.6)) continue;
      const pair = db.row(`MATCH (a:Dragon {sex: 'M'}), (b:Dragon {sex: 'F'}) WHERE EXISTS { (a)-[:PARENT]->() } AND EXISTS { (b)-[:PARENT]->() }
        OPTIONAL MATCH (a)-[:PARENT]->{1,3}(x)<-[:PARENT]-{1,3}(b) WITH a, b, count(DISTINCT x) AS shared RETURN a.id AS a, b.id AS b ORDER BY shared, a.id, b.id LIMIT 1`);
      if (!pair) continue; const A = this.truth.get(pair.a); const B = this.truth.get(pair.b); const d = { id: `d${++this.n}`, name: this.names[this.n - 1] ?? `Drake ${this.n}`, sex: this.r.chance(0.5) ? 'M' : 'F', color: this.r.pick([A.color, B.color]), ...this.#cross(A, B), sire: A.id, dam: B.id }; this.truth.set(d.id, d);
      db.q(`MATCH (s:Dragon {id: $sire}), (m:Dragon {id: $dam}) CREATE (d:Dragon {id: $id, name: $name, sex: $sex, color: $color, scale: $scale, wing: $wing, horn: $horn, fire: $fire, asking: $price}) CREATE (d)-[:PARENT {role: 'sire'}]->(s), (d)-[:PARENT {role: 'dam'}]->(m)`, { ...d, price: this.r.int(18, 32) });
      this.registry.q('MATCH (s:Dragon {id: $sire}), (m:Dragon {id: $dam}) CREATE (d:Dragon {id: $id, name: $name})-[:PARENT {role: "sire"}]->(s), (d)-[:PARENT {role: "dam"}]->(m)', { id: d.id, name: d.name, sire: d.sire, dam: d.dam });
      news.push(`House ${house} offers a foal, ${d.name}.`);
    }
    if (this.orders.length === 3) this.orders.shift(); this.#orders();
    if (this.season > this.seasons || this.coins < 0) { this.season = Math.min(this.season, this.seasons); this.over = this.renown >= GOAL ? 'won' : 'done'; }
    return news;
  }
}
