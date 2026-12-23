// Night Line: a chase across a transit map, against detectives who each keep their own case file.
//
// city          the true map, where you are, the drops and the harbours
// file:<name>   one per detective: a copy of the map with every station marked "could be there" or not
//
// Each detective can only read one kind of ticket. After every move they compare files over the radio,
// which is a list sent from one database and used to filter another. Jam the radio and nobody compares.
import { rng } from '../../lib/rng.js';
import { seed as sow } from '../../lib/relate.js';

export const COPS = {
  street: { name: 'Street', reads: 'WALK', color: '#2b2b2b', how: 'has watchers on foot' },
  red: { name: 'Red', reads: 'RED', color: '#d8232a', how: 'reads the red line’s gates' },
  blue: { name: 'Blue', reads: 'BLUE', color: '#0a6fb8', how: 'reads the blue line’s gates' },
  green: { name: 'Green', reads: 'GREEN', color: '#11864b', how: 'reads the green line’s gates' },
};
export const LINES = { WAIT: { name: 'Stay here', color: '#8a8f8c' }, WALK: { name: 'On foot', color: '#8a8f8c' }, RED: { name: 'Red line', color: '#d8232a' }, BLUE: { name: 'Blue line', color: '#0a6fb8' }, GREEN: { name: 'Green line', color: '#11864b' } };
export const LEVELS = [
  { name: 'Two parcels', cops: ['street', 'red', 'blue'], lines: ['RED', 'BLUE'], need: 2, boxes: 5, rides: 11, jams: 4, turns: 24, stride: 1 },
  { name: 'Three parcels', cops: ['street', 'red', 'blue'], lines: ['RED', 'BLUE'], need: 3, boxes: 5, rides: 11, jams: 4, turns: 32, stride: 1 },
  { name: 'The green line opens', cops: ['street', 'red', 'blue', 'green'], lines: ['RED', 'BLUE', 'GREEN'], need: 3, boxes: 5, rides: 14, jams: 5, turns: 34, stride: 1 },
];
export const W = 6; export const H = 8;
const HOP = { WALK: '-[:WALK]-', RED: '-[:RED]-{1,3}', BLUE: '-[:BLUE]-{1,3}', GREEN: '-[:GREEN]-{1,3}' };

export class NightLine {
  constructor(world, { level = 0, seed = 1 } = {}) {
    this.w = world; this.level = level; this.rules = LEVELS[level]; this.turn = 1; this.over = null; this.jammed = false; this.carried = 0;
    this.rides = this.rules.rides; this.jams = this.rules.jams; this.seen = null;
    const r = (this.r = rng(seed * 131 + level));
    const at = (x, y) => y * W + x; const rels = new Set();
    // Lines first: each runs edge to edge, one grid step at a time.
    const walkDown = (x) => { const p = [[x, 0]]; while (p.at(-1)[1] < H - 1) { const [a, b] = p.at(-1); const s = [-1, 0, 1].filter((d) => a + d >= 0 && a + d < W); p.push([a + r.pick(s), b + 1]); } return p; };
    const paths = { RED: walkDown(r.int(1, 2)), BLUE: walkDown(r.int(4, 5)), GREEN: (() => { const p = [[0, r.int(2, 5)]]; while (p.at(-1)[0] < W - 1) { const [a, b] = p.at(-1); p.push([a + 1, b + r.pick([-1, 0, 1].filter((d) => b + d >= 0 && b + d < H))]); } return p; })() };
    const used = new Set(this.rules.lines.flatMap((l) => paths[l].map(([x, y]) => at(x, y))));
    const nodes = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (used.has(at(x, y)) || r.chance(0.8)) nodes.push(at(x, y));
    const on = new Set(nodes);
    for (const l of this.rules.lines) paths[l].slice(1).forEach((p, i) => { rels.add(`${at(...paths[l][i])} ${l} ${at(...p)}`); });
    const walks = []; for (const n of nodes) { if (n % W < W - 1 && on.has(n + 1)) walks.push([n, n + 1]); if (on.has(n + W)) walks.push([n, n + W]); }
    // Keep a spanning tree of streets plus most of the rest. Isolated corners are dropped.
    const root = new Map(nodes.map((n) => [n, n])); const find = (n) => { while (root.get(n) !== n) n = root.get(n); return n; };
    for (const [a, b] of r.shuffle(walks)) { const A = find(a); const B = find(b); if (A !== B) root.set(A, B); if (A !== B || r.chance(0.6)) rels.add(`${a} WALK ${b}`); }
    const big = find([...used][0]); const keep = nodes.filter((n) => find(n) === big || used.has(n));
    const city = (this.city = world.open('city', { label: 'City', color: '#f7c600', note: 'The true map, with you on it.' }));
    sow(city, keep.map((n) => ['Station', { id: n, x: n % W, y: Math.floor(n / W) }]), [...rels].map((e) => { const [a, y, b] = e.split(' '); return [Number(a), y, Number(b)]; }).filter(([a, , b]) => keep.includes(a) && keep.includes(b)));
    this.stations = keep;
    const far = (list, from) => r.shuffle(list).sort((a, b) => Math.min(...from.map((f) => dist(f, b))) - Math.min(...from.map((f) => dist(f, a))))[0];
    const dist = (a, b) => Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W));
    const me = r.pick(keep.filter((n) => Math.floor(n / W) >= H - 2));
    const special = [me]; const boxes = []; while (boxes.length < this.rules.boxes) { const n = far(keep.filter((k) => !special.includes(k)), special); boxes.push(n); special.push(n); }
    const docks = []; for (const side of [0, W - 1]) { const n = r.shuffle(keep.filter((k) => k % W === side && !special.includes(k)))[0] ?? r.pick(keep.filter((k) => !special.includes(k))); docks.push(n); special.push(n); }
    city.q('MATCH (s:Station) WHERE s.id IN $boxes SET s.box = true', { boxes });
    city.q('MATCH (s:Station) WHERE s.id IN $docks SET s.dock = true', { docks });
    city.q('MATCH (s:Station {id: $me}) CREATE (:You {id: "you"})-[:AT]->(s)', { me });
    this.files = {}; const posts = r.shuffle(keep.filter((n) => dist(n, me) > 4));
    for (const c of this.rules.cops) {
      const db = (this.files[c] = world.open(`file:${c}`, { label: `${COPS[c].name}’s file`, color: COPS[c].color, note: `Detective ${COPS[c].name} ${COPS[c].how}. Stations marked maybe are where this detective thinks you could be.` }));
      sow(db, keep.map((n) => ['Station', { id: n, x: n % W, y: Math.floor(n / W), maybe: true }]), city.q('MATCH (a:Station)-[r]->(b:Station) RETURN a.id AS a, type(r) AS y, b.id AS b').map((e) => [e.a, e.y, e.b]));
      let post = posts.pop(); while (Object.values(this.files).some((o) => o.post === post)) post = posts.pop();
      db.post = post;
      db.q('MATCH (s:Station {id: $post}) CREATE (:Detective {id: $c})-[:AT]->(s)', { post, c });
    }
  }

  me() { return this.city.val('MATCH (:You)-[:AT]->(s) RETURN s.id'); }
  cop(c) { return this.files[c].val('MATCH (:Detective)-[:AT]->(s) RETURN s.id'); }
  cops() { return this.rules.cops.map((c) => ({ id: c, at: this.cop(c) })); }
  map() { return this.city.q('MATCH (s:Station) RETURN s.id AS id, s.x AS x, s.y AS y, s.box AS box, s.dock AS dock ORDER BY id'); }
  edges() { return this.city.q('MATCH (a:Station)-[r]->(b:Station) RETURN a.id AS a, b.id AS b, type(r) AS y'); }
  maybe(c) { return this.files[c].col('MATCH (s:Station {maybe: true}) RETURN s.id'); }

  /** Where you can go, and how. One stop on foot, up to three on a line. */
  options() {
    const at = this.me(); const taken = this.cops().map((c) => c.at); const out = [{ to: at, how: 'WAIT' }];
    for (const how of ['WALK', ...(this.rides > 0 ? this.rules.lines : [])]) {
      for (const to of this.city.col(`MATCH (:Station {id: $at})${HOP[how]}(t:Station) WHERE t.id <> $at RETURN DISTINCT t.id AS id`, { at })) if (!taken.includes(to)) out.push({ to, how });
    }
    return out;
  }

  /** One detective reasons about a ticket: exactly this kind if they can read it, anything else if not. */
  #reason(c, how, at) {
    if (how === 'WAIT') return; // nobody used a ticket, so nobody's list grows
    const db = this.files[c];
    const kinds = COPS[c].reads === how ? [how] : ['WALK', ...this.rules.lines].filter((k) => k !== COPS[c].reads);
    const next = new Set();
    for (const k of kinds) for (const id of db.col(`MATCH (a:Station {maybe: true})${HOP[k]}(b:Station) WHERE a.id <> b.id RETURN DISTINCT b.id AS id`)) next.add(id);
    db.q('MATCH (s:Station) SET s.maybe = s.id IN $next AND NOT s.id IN $cops', { next: at != null ? [at] : [...next], cops: this.cops().map((x) => x.at) });
  }
  /** Radio: each file sends its list, every other file keeps only what is on it. */
  #compare() {
    const lists = this.rules.cops.map((c) => this.maybe(c));
    this.w.total.crossings += lists.length * (lists.length - 1);
    this.rules.cops.forEach((c, i) => { for (const [j, ids] of lists.entries()) if (j !== i) this.files[c].q('MATCH (s:Station {maybe: true}) WHERE NOT s.id IN $ids SET s.maybe = false', { ids }); });
  }

  /** How many stations would they suspect if you travelled this way? Tried for real, then rolled back. */
  forecast(how) {
    const dbs = this.rules.cops.map((c) => this.files[c]);
    for (const d of dbs) d.h.begin();
    try {
      for (const c of this.rules.cops) this.#reason(c, how);
      if (!this.jammed) this.#compare();
      return Math.min(...this.rules.cops.map((c) => this.maybe(c).length));
    } finally { for (const d of dbs) d.h.rollback(); }
  }

  jam() { if (this.jammed || this.jams < 1 || this.over) return false; this.jams--; this.jammed = true; return true; }

  go(to, how) {
    if (this.over || !this.options().some((o) => o.to === to && o.how === how)) return null;
    const from = this.me(); if (how !== 'WALK' && how !== 'WAIT') this.rides--;
    if (to !== from) this.city.q('MATCH (y:You)-[a:AT]->() DELETE a WITH y MATCH (s:Station {id: $to}) CREATE (y)-[:AT]->(s)', { to });
    const here = this.city.row('MATCH (s:Station {id: $to}) RETURN s.box AS box, s.dock AS dock', { to });
    const out = { from, to, how, jammed: this.jammed, box: false };
    if (here.box && this.carried < this.rules.need) { this.city.q('MATCH (s:Station {id: $to}) REMOVE s.box SET s.emptied = $t', { to, t: this.turn }); this.carried++; out.box = true; }
    if (here.dock && this.carried >= this.rules.need) { this.over = 'won'; return out; }
    // Lifting a parcel sets off its alarm, and every detective hears that.
    for (const c of this.rules.cops) this.#reason(c, how, out.box ? to : null);
    if (!this.jammed) this.#compare();
    this.jammed = false;
    out.moves = out.box ? [] : this.#chase(); // a parcel's alarm keeps them on the phone for one turn
    out.counts = Object.fromEntries(this.rules.cops.map((c) => [c, this.maybe(c).length]));
    this.turn++;
    if (!this.over && this.turn > this.rules.turns) this.over = 'late';
    return out;
  }

  /** Detectives spread over the places you could be, then take one step or ride toward their pick. */
  #chase() {
    const picked = []; const moves = [];
    for (const c of this.rules.cops) {
      const db = this.files[c]; const others = this.cops().filter((x) => x.id !== c).map((x) => x.at);
      const ways = db.q(
        `MATCH (:Detective)-[:AT]->(a:Station)
         MATCH p = ANY SHORTEST (a)-[:WALK|RED|BLUE|GREEN]-+(t:Station {maybe: true})
         RETURN t.id AS id, length(p) AS d, [n IN nodes(p) | n.id] AS via, [r IN relationships(p) | type(r)] AS by ORDER BY d, id`);
      if (!ways.length) continue;
      const spread = (id) => picked.reduce((m, p) => m + Math.max(0, 3 - Math.abs((p % W) - (id % W)) - Math.abs(Math.floor(p / W) - Math.floor(id / W))), 0);
      const t = ways.map((w) => [w.d + spread(w.id) * 1.3, w]).sort((a, b) => a[0] - b[0])[0][1];
      picked.push(t.id);
      let hop = 1; while (hop < this.rules.stride && hop < t.d && t.by[hop] === t.by[0] && t.by[0] !== 'WALK') hop++; // more stops if the line goes the right way
      while (hop > 0 && others.includes(t.via[hop])) hop--;
      if (!hop) continue;
      const to = t.via[hop];
      db.q('MATCH (d:Detective)-[a:AT]->() DELETE a WITH d MATCH (s:Station {id: $to}) CREATE (d)-[:AT]->(s)', { to });
      moves.push({ cop: c, from: t.via[0], to });
      if (to === this.me()) { this.over = 'caught'; this.by = c; return moves; }
      // Nobody here, so cross it off, and say so.
      for (const f of this.rules.cops) this.files[f].q('MATCH (s:Station {id: $to}) SET s.maybe = false', { to });
    }
    return moves;
  }

  score() { return this.over === 'won' ? 100 + (this.rules.turns - this.turn) * 5 + this.rides * 2 + this.jams * 10 : 0; }

  /** Used by the tests and the hint: a careful fugitive with the same information the player has. */
  bot(goalOf = null) {
    const opts = this.options(); if (!opts.length) return null;
    const goals = this.carried >= this.rules.need ? this.city.col('MATCH (s:Station {dock: true}) RETURN s.id') : this.city.col('MATCH (s:Station {box: true}) RETURN s.id');
    const away = (ids) => new Map(this.city.q('MATCH (a:Station) WHERE a.id IN $ids MATCH p = ANY SHORTEST (a)-[:WALK|RED|BLUE|GREEN]-*(t:Station) RETURN t.id AS id, min(length(p)) AS d', { ids }).map((x) => [x.id, x.d]));
    const danger = away(this.cops().map((c) => c.at)); const near = away(goals);
    const fog = {}; for (const how of new Set(opts.map((o) => o.how))) fog[how] = this.forecast(how);
    const degree = new Map(this.city.q('MATCH (s:Station) RETURN s.id AS id, COUNT { (s)-[]-() } AS n').map((x) => [x.id, x.n]));
    return opts.map((o) => {
      const d = danger.get(o.to) ?? 9; const n = near.get(o.to) ?? 9; const box = goals.includes(o.to) && this.carried < this.rules.need; const out = goals.includes(o.to) && !box;
      const c = Math.sqrt(Math.max(1, fog[o.how])); const risk = box ? (d < 2 ? 5 : 0) : d < 2 ? 16 / c : d < 3 ? 5 / c : 0;
      return { ...o, worth: (out ? 100 : 0) + (box ? 7 : 0) - n * 1.2 - risk + c * 0.8 + Math.min(4, degree.get(o.to)) * 0.4 - (o.how !== 'WALK' && this.rides < 4 ? 0.6 : 0) };
    }).sort((a, b) => b.worth - a.worth)[0];
  }
}
