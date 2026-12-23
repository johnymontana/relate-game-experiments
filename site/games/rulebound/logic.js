// Rulebound: a dungeon crawl in which you hold the rules that built the dungeon.
//
// grammar   the rules themselves, each one a little before-and-after graph
// mission   this floor's story: what must happen before what
// dungeon   this floor's rooms, passages, gates and things. Hidden from you
// memory    what you have seen of it, which may no longer be true
//
// Monsters move in the dungeon. Your map only changes when you look.
import { rng } from '../../lib/rng.js';
import { seed as sow } from '../../lib/relate.js';
import { RULES, asGraph, compile } from './rules.js';

export const FLOORS = 4; export const CARDS = RULES.filter((r) => r.card).map((r) => r.id);
const BEASTS = ['Rat', 'Slime', 'Bones', 'Ogre', 'Wyrm'];

export class Rulebound {
  constructor(world, { seed = 1 } = {}) {
    this.w = world; this.r = rng(seed * 263); this.floor = 0; this.hp = 12; this.max = 12; this.blade = 0; this.gold = 0; this.keys = 0; this.turn = 0; this.over = null; this.n = 0; this.log = [];
    this.grammar = world.open('grammar', { label: 'Grammar', color: '#ff9d4d', note: 'The rules, stored as graphs. Your cards are rows in here.' }); sow(this.grammar, ...asGraph(RULES));
    this.rules = Object.fromEntries(RULES.map((x) => [x.id, compile(this.grammar, x.id)])); this.hand = this.r.shuffle(CARDS).slice(0, 2);
    this.descend();
  }
  id(p) { return `${p}${++this.n}`; }

  /** Rewrite a graph once at a random place where the rule fits. */
  #grow(db, id) { const rule = this.rules[id]; const at = this.r.pick(db.q(rule.find)); if (!at) return false; db.q(rule.change, { at, ids: Object.fromEntries(rule.made.map((v) => [v, this.id('t')])) }); return true; }

  descend() {
    this.floor++; this.keys = 0; for (const n of ['mission', 'dungeon', 'memory']) if (this.w.dbs.has(n)) this.w.close(n);
    const m = (this.mission = this.w.open('mission', { label: 'Mission', color: '#c9a6ff', sealed: true, note: 'The story of this floor, grown from one edge by the grammar.' }));
    sow(m, [['Task', { id: 'start', kind: 'start' }], ['Task', { id: 'stairs', kind: 'stairs' }]], [['start', 'THEN', 'stairs']]);
    const f = this.floor; for (const x of ['fight', 'lock', 'prize', 'ring', 'nook', ...(f > 1 ? ['fight', 'nook'] : []), ...(f > 2 ? ['prize'] : []), ...(f > 3 ? ['lock'] : [])]) this.#grow(m, x);
    const d = (this.dungeon = this.w.open('dungeon', { label: 'Dungeon', color: '#7fd0a4', sealed: true, note: 'The real floor, monsters and all. You only ever see your memory of it.' }));
    this.#build(m, d);
    this.memory = this.w.open('memory', { label: 'Your memory', color: '#ffd45c', note: 'Rooms you have seen, as they were when you saw them.' });
    this.#look(); this.log = [`Floor ${f} of ${FLOORS}.`];
  }

  /** Story to space: one room per task, laid out on a grid, with gates where the story says so. */
  #build(m, d) {
    const tasks = m.q('MATCH p = ANY SHORTEST (:Task {id: "start"})-[:THEN]->*(t) RETURN t.id AS id, t.kind AS kind ORDER BY length(p), id'); const then = m.q('MATCH (a)-[:THEN]->(b) RETURN a.id AS a, b.id AS b, b.kind AS kind'); this.w.total.crossings++;
    const W = 4; const H = 6; const at = new Map([['start', [this.r.int(1, 2), H - 1]]]); const used = new Set([at.get('start').join()]); const kids = new Map(); for (const e of then) kids.set(e.b, [...(kids.get(e.b) ?? []), e.a]);
    for (const t of tasks.slice(1)) { // as close as possible to everything it must connect to
      const near = kids.get(t.id).map((p) => at.get(p)).filter(Boolean); let best = null;
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (!used.has(`${x},${y}`)) { const v = near.reduce((s, [a, b]) => s + (Math.abs(a - x) + Math.abs(b - y)) ** 1.6, 0) + this.r.next() * 0.9 + y * (t.kind === 'stairs' ? 1.4 : 0.35); if (!best || v < best.v) best = { v, x, y }; }
      at.set(t.id, [best.x, best.y]); used.add(`${best.x},${best.y}`);
    }
    const xs = [...at.values()].map((p) => p[0]); const ys = [...at.values()].map((p) => p[1]); const x0 = Math.min(...xs); const y0 = Math.min(...ys); this.size = [Math.max(...xs) - x0 + 1, Math.max(...ys) - y0 + 1]; for (const p of at.values()) { p[0] -= x0; p[1] -= y0; }
    const f = this.floor; const things = []; const put = (room, kind, p = {}) => { const id = this.id('i'); things.push([['Thing', { id, kind, ...p }], [id, 'IN', room]]); };
    for (const t of tasks) {
      if (t.kind === 'monster') { const lv = Math.min(5, this.r.int(1, 2) + Math.floor(f / 1.4)); put(t.id, 'monster', { name: BEASTS[lv - 1], n: lv, hunts: this.r.chance(0.35 + f * 0.1) }); if (this.r.chance(0.5)) put(t.id, 'gold', { n: this.r.int(3, 6) + f }); }
      if (t.kind === 'key') put(t.id, 'key'); if (t.kind === 'treasure') { put(t.id, 'scroll'); put(t.id, 'gold', { n: this.r.int(8, 14) + f * 2 }); } if (t.kind === 'supply') put(t.id, this.r.chance(0.68) ? 'potion' : 'sword');
    }
    sow(d, [...tasks.map((t) => ['Room', { id: t.id, x: at.get(t.id)[0], y: at.get(t.id)[1], stairs: t.kind === 'stairs' }]), ['You', { id: 'you' }], ...things.map((x) => x[0])], [...then.map((e) => [e.a, e.kind === 'gate' ? 'GATE' : 'EXIT', e.b]), ['you', 'IN', 'start'], ...things.map((x) => x[1])]);
  }

  at() { return this.dungeon.val('MATCH (:You)-[:IN]->(r) RETURN r.id'); }
  /** Copy what you can see right now into your memory: this room and the ones next to it. */
  #look() {
    const rooms = this.dungeon.q(`MATCH (:You)-[:IN]->(a:Room) MATCH (a)-[:EXIT|GATE]-{0,1}(r:Room) WITH DISTINCT a, r
      RETURN r.id AS id, r.x AS x, r.y AS y, r.stairs AS stairs, r = a AS here, [(t:Thing)-[:IN]->(r) | {id: t.id, kind: t.kind, n: t.n, name: t.name, hunts: t.hunts}] AS things`);
    const ways = this.dungeon.q('MATCH (:You)-[:IN]->(a:Room)-[e:EXIT|GATE]-(b:Room) RETURN a.id AS a, b.id AS b, type(e) AS y'); const me = rooms.find((r) => r.here).id; this.w.total.crossings++;
    this.memory.q(`UNWIND $rooms AS r MERGE (m:Room {id: r.id}) SET m.x = r.x, m.y = r.y, m.stairs = r.stairs, m.seen = $turn, m.walked = coalesce(m.walked, false) OR r.here
      WITH m, r OPTIONAL MATCH (old:Thing)-[:IN]->(m) DETACH DELETE old WITH DISTINCT m, r UNWIND r.things AS t CREATE (:Thing {id: t.id, kind: t.kind, n: t.n, name: t.name, hunts: t.hunts})-[:IN]->(m)`, { rooms, turn: this.turn });
    // A monster seen here is no longer wherever you remembered it.
    this.memory.q('MATCH (t:Thing)-[:IN]->(r:Room) WHERE r.seen < $turn AND t.id IN $ids DETACH DELETE t', { turn: this.turn, ids: rooms.flatMap((r) => r.things.map((t) => t.id)) });
    this.memory.q('MATCH (a:Room {id: $me})-[e:EXIT|GATE]-() DELETE e', { me });
    if (ways.length) this.memory.q('UNWIND $ways AS w MATCH (a:Room {id: w.a}), (b:Room {id: w.b}) CREATE (a)-[:$(w.y)]->(b)', { ways });
  }

  map() { return this.memory.q('MATCH (r:Room) RETURN r.id AS id, r.x AS x, r.y AS y, r.stairs AS stairs, r.walked AS walked, r.seen AS seen, [(t:Thing)-[:IN]->(r) | {id: t.id, kind: t.kind, n: t.n, name: t.name, hunts: t.hunts}] AS things ORDER BY id'); }
  ways() { return this.memory.q('MATCH (a:Room)-[e:EXIT|GATE]->(b:Room) RETURN a.id AS a, b.id AS b, type(e) AS y'); }
  next() { return this.memory.q('MATCH (:Room {id: $at})-[e:EXIT|GATE]-(b) RETURN b.id AS id, type(e) AS y', { at: this.at() }); }
  /** Your own map finds the way, through rooms you remember as clear. */
  path(to) { return this.memory.val('MATCH p = ANY SHORTEST (:Room {id: $at}) ((x)-[:EXIT]-(y:Room WHERE y.id = $to OR (y.walked AND NOT EXISTS { (:Thing {kind: "monster"})-[:IN]->(y) })))+ (:Room {id: $to}) RETURN [n IN nodes(p) | n.id]', { at: this.at(), to }); }

  #fight(t) { const hurt = Math.max(0, t.n - this.blade); this.hp -= hurt; this.dungeon.q('MATCH (t:Thing {id: $id}) DETACH DELETE t', { id: t.id }); this.log.push(hurt ? `${t.name} costs you ${hurt} health.` : `${t.name} falls without a scratch on you.`); if (this.hp <= 0) { this.hp = 0; this.over = 'dead'; this.by = t.name; } }
  #enter() {
    const here = this.dungeon.q('MATCH (:You)-[:IN]->(r)<-[:IN]-(t:Thing) RETURN t.id AS id, t.kind AS kind, t.n AS n, t.name AS name'); for (const t of here) if (t.kind === 'monster') { this.#fight(t); if (this.over) return; }
    for (const t of here) if (t.kind !== 'monster') { this.dungeon.q('MATCH (t:Thing {id: $id}) DETACH DELETE t', { id: t.id });
      if (t.kind === 'gold') { this.gold += t.n; this.log.push(`${t.n} gold.`); } if (t.kind === 'potion') { const h = Math.min(5, this.max - this.hp); this.hp += h; this.log.push(`A potion gives back ${h} health.`); } if (t.kind === 'key') { this.keys++; this.log.push('A key.'); } if (t.kind === 'sword') { this.blade++; this.log.push('A better blade. Every fight costs one less.'); }
      if (t.kind === 'scroll') { const c = this.r.pick(CARDS.filter((x) => !this.hand.includes(x))) ?? this.r.pick(CARDS); if (this.hand.length < 4) this.hand.push(c); else this.hand[0] = c; this.log.push(`A rule on a scroll: ${this.rules[c].card}.`); } }
  }
  /** Hunters within four rooms come for you, one room a turn, by the real shortest way. */
  #hunt() {
    for (const t of this.dungeon.q(`MATCH (:You)-[:IN]->(me:Room), (t:Thing {hunts: true})-[:IN]->(r:Room) MATCH p = ANY SHORTEST (r)-[:EXIT]-{1,4}(me) RETURN t.id AS id, t.n AS n, t.name AS name, nodes(p)[1].id AS to, length(p) AS d ORDER BY d, id`)) {
      if (t.d > 1 && this.dungeon.val('MATCH (o:Thing {kind: "monster"})-[:IN]->(:Room {id: $to}) RETURN count(o)', { to: t.to })) continue;
      this.dungeon.q('MATCH (t:Thing {id: $id})-[i:IN]->() DELETE i WITH t MATCH (r:Room {id: $to}) CREATE (t)-[:IN]->(r)', { id: t.id, to: t.to }); if (t.d === 1) { this.log.push(`${t.name} catches up with you.`); this.#fight(t); if (this.over) return; }
    }
  }

  step(to) {
    if (this.over) return null; const e = this.dungeon.row('MATCH (:You)-[:IN]->(:Room)-[e:EXIT|GATE]-(b:Room {id: $to}) RETURN type(e) AS y', { to }); if (!e) return null; this.log = [];
    if (e.y === 'GATE') { if (!this.keys) return { locked: true }; this.keys--; this.dungeon.q('MATCH (:You)-[:IN]->(a:Room)-[e:GATE]-(b:Room {id: $to}) DELETE e CREATE (a)-[:EXIT]->(b)', { to }); this.log.push('The gate opens.'); }
    this.turn++; this.dungeon.q('MATCH (y:You)-[i:IN]->() DELETE i WITH y MATCH (r:Room {id: $to}) CREATE (y)-[:IN]->(r)', { to }); this.#enter(); if (!this.over) this.#hunt();
    if (!this.over && this.dungeon.val('MATCH (:You)-[:IN]->(r) RETURN r.stairs')) { if (this.floor === FLOORS) { this.over = 'out'; return { stairs: true }; } const kept = this.log; this.descend(); this.log = [...kept, ...this.log]; return { stairs: true }; }
    this.#look(); return { ok: true };
  }

  /** Where could this card be played? Only places you have seen, and never one that walls you in. */
  targets(id) {
    const rule = this.rules[id]; const seen = new Set(this.memory.col('MATCH (r:Room) RETURN r.id')); const at = this.at();
    return [...new Set(this.dungeon.q(rule.find.replace('MATCH ', 'MATCH (:You)-[:IN]->(a), ')).filter((m) => m.a === at && seen.has(m[rule.target]) && this.#safe(rule, m)).map((m) => m[rule.target]))];
  }
  /** Bury a passage inside a transaction, see whether you could still walk round to the other side, and roll back. */
  #safe(rule, at) { if (rule.id !== 'cave') return true; return this.dungeon.suppose((d) => { d.q(rule.change, { at, ids: {} }); return d.val('MATCH p = ANY SHORTEST (:Room {id: $a})-[:EXIT]-+(:Room {id: $b}) RETURN count(p)', at) > 0; }); }
  play(id, target) {
    if (this.over || !this.hand.includes(id)) return null; const rule = this.rules[id]; const spots = this.dungeon.q(rule.find.replace('MATCH ', 'MATCH (:You)-[:IN]->(a), ')).filter((m) => m[rule.target] === target && this.#safe(rule, m)); if (!spots.length) return null; this.log = [];
    this.dungeon.q(rule.change, { at: this.r.pick(spots), ids: Object.fromEntries(rule.made.map((v) => [v, this.id('i')])) }); this.w.total.crossings++;
    this.hand.splice(this.hand.indexOf(id), 1); this.turn++; this.log.push(`${rule.card}: the dungeon obeys.`); this.#enter(); if (!this.over) this.#hunt(); if (!this.over) this.#look(); return { ok: true };
  }
  score() { return this.gold + (this.floor - 1) * 20 + (this.over === 'out' ? 50 + this.hp * 3 : 0); }
}
