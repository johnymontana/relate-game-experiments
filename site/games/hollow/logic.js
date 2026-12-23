// The Hollow: a real-time chase where every hunter thinks with its own database.
//
// crypt        the true corridors, candles and gate
// mind:<name>  the corridors one wraith believes in, where it last saw you, and when it last walked each cell
//
// Positions move sixty times a second and stay in plain numbers. Knowledge changes a few times a second
// and lives in the graph. Nothing about you is ever handed to a wraith that did not see or hear of it.
import { rng } from '../../lib/rng.js';
import { seed as sow } from '../../lib/relate.js';

export const WRAITHS = {
  hound: { name: 'Hound', color: '#ff7a59', what: 'runs to wherever it last saw you' },
  warden: { name: 'Warden', color: '#7db4ff', what: 'walks the cells it has not seen for longest' },
  herald: { name: 'Herald', color: '#ffd34d', what: 'saw you? It goes to tell the others' },
  lurker: { name: 'Lurker', color: '#8fe08a', what: 'waits by candles it thinks still burn' },
};
export const LEVELS = [
  { name: 'The upper crypt', w: 7, h: 9, candles: 4, bars: 3, pack: ['hound', 'warden'], speed: 2.3 },
  { name: 'The long gallery', w: 9, h: 11, candles: 5, bars: 3, pack: ['hound', 'warden', 'herald'], speed: 2.5 },
  { name: 'The deep hollow', w: 9, h: 13, candles: 6, bars: 4, pack: ['hound', 'warden', 'herald', 'lurker'], speed: 2.7 },
];
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const YOU_SPEED = 3.9;

function maze(r, w, h) {
  const id = (x, y) => y * w + x;
  const open = new Set(); const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const seen = new Set([0]); const stack = [[0, 0]];
  const near = (x, y) => Object.values(DIRS).map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h);
  while (stack.length) {
    const [x, y] = stack.at(-1);
    const next = near(x, y).filter(([a, b]) => !seen.has(id(a, b)));
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = r.pick(next);
    seen.add(id(a, b)); open.add(key(id(x, y), id(a, b))); stack.push([a, b]);
  }
  // Braid it: a maze with dead ends is a maze where you get cornered.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = near(x, y); const o = n.filter(([a, b]) => open.has(key(id(x, y), id(a, b))));
    if (o.length === 1) { const [a, b] = r.pick(n.filter((c) => !o.includes(c))); open.add(key(id(x, y), id(a, b))); }
  }
  return [...open].map((k) => k.split('-').map(Number));
}

export class Hollow {
  constructor(world, { level = 0, seed = 1, wide = false } = {}) {
    this.w = world; this.level = level; this.rules = LEVELS[level];
    const L = this.rules;
    this.W = wide ? L.h : L.w; this.H = wide ? L.w : L.h;
    const r = (this.r = rng(seed * 31 + level));
    const { W, H } = this;
    const edges = maze(r, W, H);
    const cells = Array.from({ length: W * H }, (_, i) => ['Cell', { id: i, x: i % W, y: Math.floor(i / W) }]);
    const c = (this.crypt = world.open('crypt', { label: 'Crypt', color: '#e9e2cf', note: 'The true corridors.' }));
    c.q('CREATE CONSTRAINT FOR (c:Cell) REQUIRE c.id IS UNIQUE');
    sow(c, cells, edges.map(([a, b]) => [a, 'PATH', b]));
    this.start = Math.floor(W / 2) + (H - 1) * W;
    this.gate = Math.floor(W / 2);
    // Every mind starts as a copy of the map. From here on they drift apart.
    this.minds = L.pack.map((k) => world.fork('crypt', `mind:${k}`, { label: WRAITHS[k].name, color: WRAITHS[k].color, note: `What the ${WRAITHS[k].name} believes.` }));
    for (const m of this.minds) { m.q('CREATE CONSTRAINT FOR (c:Cell) REQUIRE c.id IS UNIQUE'); m.q('MATCH (c:Cell) SET c.walked = -rand() WITH count(*) AS n CREATE (:Quarry {at: -99})'); }
    const spots = r.shuffle(cells.map(([, p]) => p).filter((p) => p.id !== this.start && p.id !== this.gate && Math.abs(p.y - (H - 1)) + Math.abs(p.x - W / 2) > 3));
    const chosen = [];
    for (const p of spots) if (chosen.length < L.candles && chosen.every((q) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) > 3)) chosen.push(p);
    c.q('UNWIND $ids AS id MATCH (c:Cell {id: id}) CREATE (:Candle {id: "c" + id})-[:IN]->(c)', { ids: chosen.map((p) => p.id) });
    c.q('MATCH (c:Cell {id: $id}) CREATE (:Gate {id: "gate"})-[:IN]->(c)', { id: this.gate });
    const lurk = this.minds[L.pack.indexOf('lurker')];
    lurk?.q('UNWIND $ids AS id MATCH (c:Cell {id: id}) SET c.candle = true', { ids: chosen.map((p) => p.id) });
    this.candles = new Set(chosen.map((p) => p.id)); this.total = this.candles.size;
    this.bars = L.bars; this.barred = []; this.lives = 3; this.t = 0; this.over = null; this.events = [];
    this.place();
  }

  place() {
    const { W } = this; const pos = (id) => ({ x: id % W, y: Math.floor(id / W) });
    this.you = { cell: this.start, prev: this.start, to: null, k: 0, want: null, dir: null, ...pos(this.start) };
    const corners = [0, W - 1, Math.floor(this.H / 2) * W, Math.floor(this.H / 2) * W + W - 1];
    this.wraiths = this.rules.pack.map((k, i) => ({ k, mind: this.minds[i], cell: corners[i], to: null, k1: 0, wait: 0.8 + i * 0.5, met: {}, ...pos(corners[i]) }));
    for (const m of this.minds) m.q('MATCH (q:Quarry)-[s:SEEN_AT]->() DELETE s SET q.at = -99');
    this.safe = 1.5;
  }

  linked(db, a, b) { return db.val('MATCH (a:Cell {id: $a})-[p:PATH]-(b:Cell {id: $b}) RETURN count(p) AS c', { a, b }) > 0; }

  steer(dir) { this.you.want = dir; }

  /** Wall yourself in, but never wall off the way out. The rule is checked inside a transaction that is then undone. */
  bar() {
    const { you } = this; const [a, b] = you.to != null ? [you.cell, you.to] : [you.prev, you.cell];
    if (!this.bars || this.over || a === b || !this.linked(this.crypt, a, b)) return false;
    const goals = [...this.candles, this.gate];
    const ok = this.crypt.suppose((d) => {
      d.q('MATCH (:Cell {id: $a})-[p:PATH]-(:Cell {id: $b}) DELETE p', { a, b });
      return d.val('MATCH ANY SHORTEST (c:Cell {id: $at})-[:PATH]-*(g:Cell) WHERE g.id IN $goals RETURN count(g) AS c', { at: b, goals }) === goals.length;
    });
    if (!ok) { this.events.push({ kind: 'stuck' }); return false; }
    if (you.to != null && you.k < 0.5) return false; // still leaving the last cell
    this.crypt.q('MATCH (:Cell {id: $a})-[p:PATH]-(:Cell {id: $b}) DELETE p', { a, b });
    this.bars--; this.barred.push([a, b]);
    this.events.push({ kind: 'bar', a, b });
    return true;
  }

  neighbour(cell, dir) {
    const [dx, dy] = DIRS[dir]; const x = (cell % this.W) + dx; const y = Math.floor(cell / this.W) + dy;
    return x < 0 || y < 0 || x >= this.W || y >= this.H ? null : y * this.W + x;
  }

  tick(dt) {
    if (this.over) return;
    this.t += dt; this.safe = Math.max(0, this.safe - dt);
    this.moveYou(dt);
    for (const g of this.wraiths) this.moveWraith(g, dt);
    this.meet();
    if (!this.safe) for (const g of this.wraiths) if (Math.hypot(g.x - this.you.x, g.y - this.you.y) < 0.6) {
      this.lives--; this.events.push({ kind: 'caught', by: g.k });
      if (this.lives <= 0) this.over = 'lost'; else this.place();
      return;
    }
  }

  moveYou(dt) {
    const y = this.you;
    if (y.to == null) {
      for (const d of [y.want, y.dir]) {
        const n = d && this.neighbour(y.cell, d);
        if (n != null && this.linked(this.crypt, y.cell, n)) { y.to = n; y.dir = d; y.k = 0; break; }
      }
      if (y.to == null) return;
    } else if (y.want && y.want !== y.dir && this.neighbour(y.to, y.want) === y.cell) { // turn on your heel
      [y.cell, y.to] = [y.to, y.cell]; y.k = 1 - y.k; y.dir = y.want;
    }
    y.k += dt * YOU_SPEED;
    const f = Math.min(1, y.k);
    y.x = (y.cell % this.W) * (1 - f) + (y.to % this.W) * f; y.y = Math.floor(y.cell / this.W) * (1 - f) + Math.floor(y.to / this.W) * f;
    if (y.k < 1) return;
    y.prev = y.cell; y.cell = y.to; y.to = null;
    if (this.candles.delete(y.cell)) {
      this.crypt.q('MATCH (n:Candle)-[:IN]->(:Cell {id: $id}) DETACH DELETE n', { id: y.cell });
      this.events.push({ kind: 'candle', left: this.candles.size });
    }
    if (y.cell === this.gate && !this.candles.size) { this.over = 'won'; this.events.push({ kind: 'won' }); }
  }

  sees(cell) {
    const y = this.you.k > 0.5 && this.you.to != null ? this.you.to : this.you.cell;
    const { W } = this; const dx = Math.abs((cell % W) - (y % W)); const dy = Math.abs(Math.floor(cell / W) - Math.floor(y / W));
    if (cell === y) return y;
    if ((dx && dy) || dx + dy > 6) return null;
    // A straight line with no wall in it is exactly a shortest path as long as the gap.
    const d = this.crypt.val('MATCH p = ANY SHORTEST (a:Cell {id: $a})-[:PATH]-{1,6}(b:Cell {id: $b}) RETURN length(p) AS d', { a: cell, b: y });
    return d === dx + dy ? y : null;
  }

  learn(m, cell, at) { this.w.total.crossings++; m.q('MATCH (q:Quarry), (c:Cell {id: $cell}) OPTIONAL MATCH (q)-[s:SEEN_AT]->() DELETE s SET q.at = $at CREATE (q)-[:SEEN_AT]->(c)', { cell, at }); }
  belief(m) { return m.row('MATCH (q:Quarry)-[:SEEN_AT]->(c:Cell) RETURN c.id AS cell, q.at AS at'); }

  moveWraith(g, dt) {
    if (g.wait > 0) { g.wait -= dt; return; }
    if (g.to == null) {
      this.think(g);
      if (g.to == null) { g.wait = 0.25; return; }
    }
    g.k1 += dt * this.rules.speed * (g.chasing ? 1.22 : 1);
    const f = Math.min(1, g.k1); const { W } = this;
    g.x = (g.cell % W) * (1 - f) + (g.to % W) * f; g.y = Math.floor(g.cell / W) * (1 - f) + Math.floor(g.to / W) * f;
    if (g.k1 >= 1) { g.cell = g.to; g.to = null; }
  }

  think(g) {
    const m = g.mind;
    m.q('MATCH (c:Cell {id: $id}) SET c.walked = $t', { id: g.cell, t: this.t });
    if (g.k === 'lurker' && !this.candles.has(g.cell)) m.q('MATCH (c:Cell {id: $id}) REMOVE c.candle', { id: g.cell });
    const spot = this.sees(g.cell);
    if (spot != null) { this.learn(m, spot, this.t); if (!g.chasing) this.events.push({ kind: 'spotted', by: g.k }); }
    let b = this.belief(m);
    g.chasing = !!b && this.t - b.at < 5;
    if (b && b.cell === g.cell && spot == null) { // went there, found nothing
      m.q('MATCH (:Quarry)-[s:SEEN_AT]->() DELETE s'); b = null; g.chasing = false;
    }
    let goal = null;
    if (b && (g.k === 'hound' || g.chasing)) goal = b.cell;
    if (g.k === 'herald' && b) {
      const other = this.wraiths.filter((o) => o !== g && (g.met[o.k] ?? -9) < b.at).sort((p, q) => Math.abs(p.x - g.x) + Math.abs(p.y - g.y) - Math.abs(q.x - g.x) - Math.abs(q.y - g.y))[0];
      if (other) goal = other.cell;
    }
    if (goal == null && g.k === 'lurker') goal = m.val(
      `MATCH (c:Cell {candle: true}) OPTIONAL MATCH (:Quarry)-[:SEEN_AT]->(s:Cell)
       RETURN c.id AS id ORDER BY coalesce(abs(c.x - s.x) + abs(c.y - s.y), 0) + (c.walked / 40.0) LIMIT 1`);
    if (goal == null || goal === g.cell) goal = m.val('MATCH (c:Cell) WHERE c.id <> $at RETURN c.id AS id ORDER BY c.walked + 0.4 * (abs(c.x - $x) + abs(c.y - $y)) LIMIT 1', { at: g.cell, x: g.cell % this.W, y: Math.floor(g.cell / this.W) });
    const step = m.val('MATCH p = ANY SHORTEST (a:Cell {id: $a})-[:PATH]-+(b:Cell {id: $b}) RETURN nodes(p)[1].id AS id', { a: g.cell, b: goal });
    g.goal = goal;
    if (step == null) { // cut off as far as it knows: forget the bars and try again
      m.q('MATCH (a:Cell {id: $a}) SET a.walked = $t', { a: goal, t: this.t }); return;
    }
    if (!this.linked(this.crypt, g.cell, step)) { // its map is wrong. Now it knows.
      m.q('MATCH (:Cell {id: $a})-[p:PATH]-(:Cell {id: $b}) DELETE p', { a: g.cell, b: step });
      m.q('MATCH (a:Cell {id: $a}), (b:Cell {id: $b}) MERGE (a)-[x:BARRED]-(b) SET x.at = $t', { a: g.cell, b: step, t: this.t });
      g.wait = 0.9; this.events.push({ kind: 'bump', by: g.k }); return;
    }
    g.to = step; g.k1 = 0;
  }

  /** Two wraiths side by side trade what they know: one read and one write per direction. */
  meet() {
    for (let i = 0; i < this.wraiths.length; i++) for (let j = i + 1; j < this.wraiths.length; j++) {
      const a = this.wraiths[i]; const b = this.wraiths[j];
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1.1 || this.t - (a.met[b.k] ?? -9) < 2) continue;
      a.met[b.k] = this.t; b.met[a.k] = this.t;
      const [ka, kb] = [this.belief(a.mind), this.belief(b.mind)];
      if (ka && (!kb || ka.at > kb.at)) this.learn(b.mind, ka.cell, ka.at);
      else if (kb && (!ka || kb.at > ka.at)) this.learn(a.mind, kb.cell, kb.at);
      for (const [p, q] of [[a, b], [b, a]]) {
        const bars = p.mind.q('MATCH (x:Cell)-[r:BARRED]->(y:Cell) RETURN x.id AS a, y.id AS b, r.at AS at');
        if (bars.length) q.mind.q('UNWIND $bars AS k MATCH (x:Cell {id: k.a}), (y:Cell {id: k.b}) MERGE (x)-[r:BARRED]-(y) SET r.at = k.at WITH x, y MATCH (x)-[p:PATH]-(y) DELETE p', { bars });
      }
      this.events.push({ kind: 'met', a: a.k, b: b.k, told: !!(ka || kb) });
    }
  }

  take() { const e = this.events; this.events = []; return e; }
}

/** A cautious autopilot for tests: nearest goal, stepping around anything close. */
export function autopilot(g) {
  const y = g.you; if (y.to != null) return;
  const danger = new Map();
  for (const w of g.wraiths) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { const d = Math.abs(dx) + Math.abs(dy); if (d <= 3) { const cx = Math.round(w.x) + dx; const cy = Math.round(w.y) + dy; if (cx >= 0 && cy >= 0 && cx < g.W && cy < g.H) { const id = cy * g.W + cx; danger.set(id, Math.max(danger.get(id) ?? 0, (4 - d) * 12)); } } }
  const goals = g.candles.size ? [...g.candles] : [g.gate];
  const adj = (g._adj && g._adjBars === g.barred.length) ? g._adj : null;
  let A = adj;
  if (!A) { A = new Map(); for (const { a, b } of g.crypt.q('MATCH (a:Cell)-[:PATH]-(b:Cell) RETURN a.id AS a, b.id AS b')) A.set(a, [...(A.get(a) ?? []), b]); g._adj = A; g._adjBars = g.barred.length; }
  const dist = new Map([[y.cell, 0]]); const from = new Map(); const q = [y.cell];
  while (q.length) { q.sort((p, r) => dist.get(p) - dist.get(r)); const c = q.shift(); for (const n of A.get(c) ?? []) { const d = dist.get(c) + 1 + (danger.get(n) ?? 0); if (d < (dist.get(n) ?? 1e9)) { dist.set(n, d); from.set(n, c); q.push(n); } } }
  let goal = goals.sort((p, r) => dist.get(p) - dist.get(r))[0];
  while (from.get(goal) !== y.cell && from.has(goal)) goal = from.get(goal);
  const dx = (goal % g.W) - (y.cell % g.W); const dy = Math.floor(goal / g.W) - Math.floor(y.cell / g.W);
  g.steer(dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up');
}
