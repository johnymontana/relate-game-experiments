// Both Ways: a puzzle in which splitting time copies a database.
//
// you         one body: where you stand, what you carry, and the family tree of timelines
// line:0..2   one whole world per timeline. A split is a full copy of the database you are standing in.
//
// Nothing ever synchronises. Take a gem in one line and it is still on the floor in the other, because it
// is another node in another graph. That is the whole puzzle.
import { seed as sow } from '../../lib/relate.js';
import { LEVELS } from './levels.js';

export { LEVELS };
export const HUES = [{ name: 'First', color: '#ff5b3a' }, { name: 'Second', color: '#2f62f0' }, { name: 'Third', color: '#f2b705' }];

// A room you can walk to: a chain of open doors, none of them against its arrow.
const HOP = `((x:Room)-[:SIDE]-(d:Door WHERE d.open)-[:SIDE]-(y:Room WHERE d.way IS NULL OR d.way = y.id))`;

export class BothWays {
  constructor(world, { level = 0 } = {}) {
    this.w = world; this.level = level; this.L = LEVELS[level]; this.past = []; this.over = null; this.lines = [];
    this.you = world.open('you', { label: 'You', color: '#ffffff', note: 'Where you stand, what you carry, and which timeline split from which. It is the only database that travels.' });
    sow(this.you, [['You', { id: 'you', at: this.L.start, now: 0 }], ['Timeline', { id: 0 }]]);
    const L = this.L;
    const db = this.#open(0);
    sow(db, [
      ...Array.from({ length: L.w * L.h }, (_, i) => ['Room', { id: i, x: i % L.w, y: Math.floor(i / L.w), exit: i === L.exit }]),
      ...L.doors.map((d, i) => ['Door', { id: `d${i}`, n: i, open: d.open, ...(d.lock ? { lock: d.lock } : {}), ...(d.way != null ? { way: d.way } : {}) }]),
      ...L.levers.map((_, i) => ['Lever', { id: `l${i}`, n: i, down: false }]),
      ...L.items.map((it, i) => ['Item', { id: `i${i}`, n: i, kind: it.kind }]),
    ], [
      ...L.doors.flatMap((d, i) => [[d.a, 'SIDE', `d${i}`], [d.b, 'SIDE', `d${i}`]]),
      ...L.levers.flatMap((v, i) => [[`l${i}`, 'IN', v.at], ...v.flips.map((k) => [`l${i}`, 'FLIPS', `d${k}`])]),
      ...L.items.map((it, i) => [`i${i}`, 'IN', it.at]),
    ]);
  }

  #meta(n) { return { label: `${HUES[n].name} timeline`, color: HUES[n].color, note: 'A complete world. It knows nothing about the others.' }; }
  #open(n) { const db = this.w.open(`line:${n}`, this.#meta(n)); this.lines.push(db); return db; }

  me() { return this.you.row('MATCH (y:You) RETURN y.at AS at, y.now AS now, [(y)-[:CARRIES]->(i) | i.kind] AS bag'); }
  get db() { return this.lines[this.me().now]; }

  /** Everything one timeline needs to be drawn. */
  view(n) {
    const db = this.lines[n];
    return {
      rooms: db.q('MATCH (r:Room) RETURN r.id AS id, r.x AS x, r.y AS y, r.exit AS exit ORDER BY id'),
      doors: db.q('MATCH (a:Room)-[:SIDE]->(d:Door)<-[:SIDE]-(b:Room) WHERE a.id < b.id RETURN d.n AS n, d.open AS open, d.lock AS lock, d.way AS way, a.id AS a, b.id AS b, [(l:Lever)-[:FLIPS]->(d) | l.n] AS levers ORDER BY n'),
      levers: db.q('MATCH (l:Lever)-[:IN]->(r:Room) RETURN l.n AS n, l.down AS down, r.id AS at ORDER BY n'),
      items: db.q('MATCH (i:Item)-[:IN]->(r:Room) RETURN i.n AS n, i.kind AS kind, r.id AS at ORDER BY n'),
    };
  }

  /** Rooms you could walk to without touching anything, for the board to light up. */
  reach() {
    const m = this.me();
    return this.lines[m.now].col(`MATCH ANY SHORTEST (:Room {id: $at}) ${HOP}+ (r:Room) RETURN r.id AS id`, { at: m.at });
  }

  /** What differs between the line you are in and another one: doors by state, items by presence. */
  diff(n) {
    const here = this.db; const there = this.lines[n];
    const read = (db) => db.q('MATCH (d:Door) RETURN "d" + d.n AS k, toString(d.open) AS v UNION ALL MATCH (i:Item)-[:IN]->() RETURN "i" + i.n AS k, "here" AS v');
    const a = new Map(read(here).map((r) => [r.k, r.v]));
    const b = new Map(read(there).map((r) => [r.k, r.v]));
    return [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k));
  }

  #log(m) { this.past.push(m); const y = this.me(); if (y.at === this.L.exit && y.bag.filter((k) => k === 'gem').length >= this.L.need) this.over = 'won'; return m; }

  /** Tap a room: walk there along open doors, or turn a key if the way is one locked door. */
  go(to) {
    if (this.over) return null;
    const m = this.me(); const db = this.lines[m.now];
    const path = db.val(`MATCH p = ANY SHORTEST (:Room {id: $at}) ${HOP}+ (:Room {id: $to}) RETURN [n IN nodes(p) WHERE n:Room | n.id] AS path`, { at: m.at, to });
    if (path) {
      let last = null;
      for (const id of path.slice(1)) { this.you.q('MATCH (y:You) SET y.at = $id', { id }); last = this.#log({ kind: 'walk', to: id }); if (this.over) break; }
      return { ...last, path };
    }
    const d = db.row('MATCH (:Room {id: $at})-[:SIDE]-(d:Door)-[:SIDE]-(:Room {id: $to}) RETURN d.n AS n, d.lock AS lock, d.way AS way, d.open AS open', { at: m.at, to });
    if (!d || d.open || !d.lock || !m.bag.includes(d.lock)) return { kind: 'blocked', door: d };
    return this.unlock(d.n);
  }

  unlock(n) {
    const lock = this.db.val('MATCH (d:Door {n: $n}) RETURN d.lock AS k', { n });
    this.db.q('MATCH (d:Door {n: $n}) SET d.open = true', { n });
    this.you.q('MATCH (:You)-[:CARRIES]->(i:Item {kind: $lock}) WITH i LIMIT 1 DETACH DELETE i', { lock });
    return this.#log({ kind: 'unlock', door: n });
  }
  flip(n) {
    this.db.q('MATCH (l:Lever {n: $n})-[:FLIPS]->(d:Door) SET d.open = NOT d.open WITH DISTINCT l SET l.down = NOT l.down', { n });
    return this.#log({ kind: 'flip', lever: n });
  }
  /** Out of one graph and into another. */
  take(n) {
    const m = this.me();
    const it = this.db.row('MATCH (i:Item {n: $n}) WITH i, i.kind AS kind DETACH DELETE i RETURN kind', { n });
    this.you.q('MATCH (y:You) CREATE (y)-[:CARRIES {from: $now}]->(:Item {kind: $kind})', { now: m.now, kind: it.kind });
    return this.#log({ kind: 'take', item: n });
  }
  canFork() { return this.lines.length < this.L.slots; }
  fork() {
    if (!this.canFork()) return null;
    const m = this.me(); const n = this.lines.length;
    this.lines.push(this.w.fork(this.lines[m.now], `line:${n}`, this.#meta(n)));
    this.you.q('MATCH (a:Timeline {id: $a}) CREATE (:Timeline {id: $n})-[:SPLIT_FROM {step: $step}]->(a)', { a: m.now, n, step: this.past.length });
    return this.#log({ kind: 'fork' });
  }
  shift(n) { this.you.q('MATCH (y:You) SET y.now = $n', { n }); return this.#log({ kind: 'shift', line: n }); }

  /** Same shape as the solver's moves, so tests and hints can drive the databases. */
  act(m) {
    if (m.kind === 'walk') return this.go(m.to);
    if (m.kind === 'unlock') return this.unlock(m.door);
    if (m.kind === 'flip') return this.flip(m.lever);
    if (m.kind === 'take') return this.take(m.item);
    if (m.kind === 'fork') return this.fork();
    return this.shift(m.line);
  }

  /** The databases' state in the solver's terms. */
  state() {
    const m = this.me(); const D = this.L.doors.length; const count = (k) => m.bag.filter((x) => x === k).length;
    return { at: m.at, now: m.now, bag: [count('gem'), count('red'), count('blue')], lines: this.lines.map((db) =>
      db.col('MATCH (d:Door {open: true}) RETURN d.n').reduce((a, n) => a | 1 << n, 0) | db.col('MATCH (i:Item)-[:IN]->() RETURN i.n').reduce((a, n) => a | 1 << (D + n), 0)) };
  }
}
