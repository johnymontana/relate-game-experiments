// Grimoire: crafting across content packs that have never met.
//
// hearth, tide, peak, moon   read-only .rl bundles, opened when you earn the book
// save                       what you have found, what it was made from, and your orders
//
// A recipe asks for traits. The workbench reads the traits of two things from whichever packs they come
// from, then asks every open pack whether it has a recipe those traits satisfy. That is all a mod needs.
import { rng } from '../../lib/rng.js';

export const PACKS = ['hearth', 'tide', 'peak', 'moon'];
export const TRAIT = {
  hot: '#e2542b', cold: '#a9d8ee', wet: '#3f86c4', dry: '#d9b98a', bright: '#ffe27a', dark: '#3a3348', sweet: '#f08fa8', bitter: '#7f9a3a', oily: '#b58a2c', sharp: '#c7ced3', soft: '#f1e3d3', living: '#59a35a', old: '#8f7356', sleepy: '#9a86c9', loud: '#d6463f', light: '#dfeef0', heavy: '#5d6468', sticky: '#d99a2b', clear: '#cfeee6',
};
const CHAPTERS = [
  { pack: 'hearth', orders: [{ thing: 'hearth:bitter-tea' }, { traits: ['sleepy'] }, { thing: 'hearth:glass' }] },
  { pack: 'tide', orders: [{ thing: 'hearth:soap' }, { traits: ['loud', 'sleepy'] }, { thing: 'tide:lighthouse' }] },
  { pack: 'peak', orders: [{ thing: 'peak:blanket' }, { traits: ['cold', 'sweet'] }, { thing: 'peak:compass' }] },
  { pack: 'moon', orders: [{ thing: 'moon:sleeping-draught' }, { traits: ['hot', 'cold'] }, { thing: 'moon:philosopher-s-egg' }] },
];
export const TOTAL = CHAPTERS.reduce((n, c) => n + c.orders.length, 0);

const THING = `MATCH (x:Thing) WHERE x.id IN $ids RETURN x.id AS id, x.name AS name, [(x)-[:IS]->(t) | t.id] AS traits`;
// Both slots must be covered, in either order. The most demanding recipe wins.
const MATCH = `MATCH (one)<-[:FIRST]-(r:Recipe)-[:SECOND]->(two), (r)-[:MAKES]->(x:Thing)
WITH r, x, one, two, [(one)-[:WANTS]->(t) | t.id] AS w1, [(two)-[:WANTS]->(t) | t.id] AS w2
WHERE (all(t IN w1 WHERE t IN $a) AND all(t IN w2 WHERE t IN $b)) OR (all(t IN w1 WHERE t IN $b) AND all(t IN w2 WHERE t IN $a))
RETURN x.id AS id, x.name AS name, one.traits + two.traits AS weight, r.id AS recipe ORDER BY weight DESC, recipe LIMIT 1`;

export class Grimoire {
  constructor(world, { bytes, seed = 1 } = {}) {
    this.w = world; this.bytes = bytes; this.r = rng(seed); this.candles = 8; this.done = 0; this.over = null; this.open = []; this.tried = new Map();
    this.save = world.open('save', { label: 'Your notes', color: '#f0cf6b', note: 'What you have found and what each thing was made from. The only graph here you can write to.' });
    this.save.q('CREATE CONSTRAINT FOR (f:Found) REQUIRE f.id IS UNIQUE');
    this.#chapter(0);
  }
  #chapter(n) {
    const { pack, orders } = CHAPTERS[n]; const meta = { note: 'A read-only bundle, opened from one file. Things have traits, recipes want traits.' };
    const db = this.w.open(pack, meta, { bytes: this.bytes[pack] }); const p = db.row('MATCH (p:Pack) RETURN p.title AS title, p.color AS color'); Object.assign(db.meta, { label: p.title, color: p.color }); this.open.push(pack);
    const base = db.q('MATCH (x:Thing {base: true}) RETURN x.id AS id, x.name AS name ORDER BY id'); this.w.total.crossings++;
    this.save.q('UNWIND $base AS b CREATE (:Found {id: b.id, name: b.name, pack: $pack, n: $done})', { base, pack, done: this.done });
    this.save.q('UNWIND range(0, size($orders) - 1) AS i CREATE (:Order {id: $n * 10 + i, thing: $orders[i].thing, traits: $orders[i].traits, open: true})', { orders, n });
    this.fresh = base.map((b) => b.id); return p.title;
  }

  orders() { return this.save.q('MATCH (o:Order {open: true}) RETURN o.id AS id, o.thing AS thing, o.traits AS traits ORDER BY id').map((o) => ({ ...o, name: o.thing ? this.look([o.thing]).get(o.thing).name : null })); }
  shelf() { const f = this.save.q('MATCH (f:Found) RETURN f.id AS id, f.pack AS pack'); const t = this.look(f.map((x) => x.id)); return f.map((x) => ({ ...x, ...t.get(x.id) })); }
  /** Traits live in the pack a thing came from, so a mixed list is looked up one pack at a time. */
  look(ids) { const out = new Map(); for (const p of this.open) { const mine = ids.filter((i) => i.startsWith(`${p}:`)); if (mine.length) { this.w.total.crossings++; for (const x of this.w.get(p).q(THING, { ids: mine })) out.set(x.id, x); } } return out; }

  /** Ask every open book. */
  match(a, b) {
    const t = this.look([a, b]); let best = null;
    for (const p of this.open) { const hit = this.w.get(p).row(MATCH, { a: t.get(a).traits, b: t.get(b).traits }); this.w.total.crossings++; if (hit && (!best || hit.weight > best.weight)) best = { ...hit, pack: p }; }
    return best;
  }

  combine(a, b) {
    if (this.over || a === b) return null; const key = [a, b].sort().join('+');
    if (this.tried.has(key)) return { ...this.tried.get(key), again: true };
    const hit = this.match(a, b); let out;
    if (!hit) { this.candles--; out = { nothing: true }; if (this.candles <= 0) this.over = 'dark'; } else {
      const isNew = !this.save.val('MATCH (f:Found {id: $id}) RETURN f.id', { id: hit.id });
      this.save.q('MATCH (a:Found {id: $a}), (b:Found {id: $b}) MERGE (f:Found {id: $id}) ON CREATE SET f.name = $name, f.pack = $pack, f.n = $n MERGE (f)-[:MADE_FROM {recipe: $recipe}]->(a) MERGE (f)-[:MADE_FROM {recipe: $recipe}]->(b)', { a, b, id: hit.id, name: hit.name, pack: hit.pack, n: this.done, recipe: hit.recipe });
      out = { ...hit, fresh: isNew, borrowed: !a.startsWith(hit.pack) || !b.startsWith(hit.pack) };
    }
    this.tried.set(key, out); return out;
  }

  fits(o, id) { return o.thing ? o.thing === id : o.traits.every((t) => this.look([id]).get(id).traits.includes(t)); }
  deliver(orderId, id) {
    const o = this.orders().find((x) => x.id === orderId); if (this.over || !o || !this.fits(o, id)) return null;
    this.save.q('MATCH (o:Order {id: $o}), (f:Found {id: $id}) SET o.open = false CREATE (f)-[:FILLED]->(o)', { o: orderId, id }); this.done++; this.candles += 2; const out = { left: this.orders().length };
    if (!out.left) { const next = CHAPTERS[this.open.length]; if (next) out.book = this.#chapter(this.open.length); else this.over = 'won'; }
    return out;
  }

  /** What the book says about making something: the traits each slot asks for. */
  riddle(id) { const p = this.w.get(id.split(':')[0]); return p.row('MATCH (one)<-[:FIRST]-(r:Recipe)-[:MAKES]->(:Thing {id: $id}) MATCH (r)-[:SECOND]->(two) RETURN [(one)-[:WANTS]->(t) | t.id] AS a, [(two)-[:WANTS]->(t) | t.id] AS b', { id }); }

  /** Everything reachable from the shelf, with the step that first reaches it. Breadth-first over all open books. */
  reach() {
    const have = new Map(this.shelf().map((x) => [x.id, { ...x, step: 0 }]));
    for (let step = 1; step < 9; step++) { const list = [...have.values()]; let grew = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { if (Math.max(list[i].step, list[j].step) !== step - 1) continue; const hit = this.#fast(list[i].traits, list[j].traits); if (hit && !have.has(hit.id)) { have.set(hit.id, { ...hit, traits: hit.gives, step, from: [list[i].id, list[j].id] }); grew = true; } } if (!grew) break; }
    return have;
  }
  // The search above tries hundreds of pairs, so it reads each book's recipes once and matches in memory.
  #fast(a, b) {
    this.pages ??= new Map(); const has = (w, t) => w.every((x) => t.includes(x)); let best = null;
    for (const p of this.open) {
      if (!this.pages.has(p)) this.pages.set(p, this.w.get(p).q('MATCH (one)<-[:FIRST]-(r:Recipe)-[:SECOND]->(two), (r)-[:MAKES]->(x) RETURN x.id AS id, x.name AS name, r.id AS recipe, [(one)-[:WANTS]->(t) | t.id] AS w1, [(two)-[:WANTS]->(t) | t.id] AS w2, [(x)-[:IS]->(t) | t.id] AS gives ORDER BY recipe'));
      let top = null; for (const r of this.pages.get(p)) if ((has(r.w1, a) && has(r.w2, b)) || (has(r.w1, b) && has(r.w2, a))) { const weight = r.w1.length + r.w2.length; if (!top || weight > top.weight) top = { ...r, weight }; }
      if (top && (!best || top.weight > best.weight)) best = top;
    }
    return best;
  }
  /** The next useful mix toward an order, and how many are left after it. */
  hint(orderId) {
    const o = this.orders().find((x) => x.id === orderId); const all = this.reach(); const goal = o.thing ? all.get(o.thing) : [...all.values()].filter((x) => o.traits.every((t) => x.traits.includes(t))).sort((a, b) => a.step - b.step)[0]; if (!goal) return null;
    if (!goal.step) return { have: goal.id }; const plan = []; const add = (x) => { if (x.step && !plan.includes(x)) { x.from.forEach((f) => add(all.get(f))); plan.push(x); } }; add(goal); return { mix: plan[0].from, makes: plan[0].id, left: plan.length };
  }
  buyHint(orderId) { if (this.over || this.candles < 2) return null; const x = this.hint(orderId); if (x?.mix) this.candles--; return x; }
  origins(id) { return this.save.q('MATCH (f:Found {id: $id})-[m:MADE_FROM]->(x) RETURN m.recipe AS recipe, collect(x.name) AS from', { id }); }
  score() { return this.done * 10 + (this.over === 'won' ? this.candles * 5 : 0); }
}
