// Star Ledger: a trader's database, and markets that sleep when nobody is looking.
//
// chart          ports, lanes, plants and who supplies whom. Public knowledge
// ledger         prices you have seen (and when), news you have heard, trades you have made, your hold
// market:<port>  the live market. Open only while you are docked. When you leave it is written out,
//                closed, and forgotten by the engine. When you come back it catches up on the days it missed
//
// Prices away from here are never read from the real market, because the real market is not there to read.
import { seed as sow, dump, load } from '../../lib/relate.js';
import { GOODS, PORTS, DAYS, draft, goodsAt, lean } from './model.js';

export { GOODS, PORTS, DAYS };
export const GOAL = 2500; export const HOLDS = [[16, 0], [26, 350], [40, 900]];
// The price curve, in the database, next to the stock it depends on.
const PRICE = (stock) => `toInteger(CASE WHEN g.base * f < 1 THEN 1 ELSE round(g.base * f) END)`.replaceAll('f', `(CASE WHEN ${stock} >= g.norm THEN (CASE WHEN 1 - 0.6 * (${stock} / g.norm - 1) < 0.5 THEN 0.5 ELSE 1 - 0.6 * (${stock} / g.norm - 1) END) ELSE 1 + 1.4 * (1 - ${stock} / g.norm) ^ 1.5 END)`);
const TICK = `MATCH (g:Good) SET g.stock = g.stock + (g.norm * CASE
  WHEN EXISTS { (s:Shock)-[:HITS]->(g) WHERE s.from <= $day AND $day <= s.to } THEN 0.05
  WHEN EXISTS { (:Plant)-[:MAKES]->(g) } THEN 1.65 ELSE 0.45 END - g.stock) * 0.25`;

export class StarLedger {
  constructor(world, { seed = 1 } = {}) {
    this.w = world; const d = (this.d = draft(seed)); this.day = 1; this.cash = 160; this.hold = 0; this.over = null; this.asleep = new Map(); this.earned = 0;
    this.chart = world.open('chart', { label: 'Sector chart', color: '#e9b949', note: 'Ports, lanes, plants, and which plant feeds which. Anyone can buy a copy.' });
    sow(this.chart, [...PORTS.map((p, i) => ['Port', { id: p, x: d.at[i][0], y: d.at[i][1] }]), ...Object.entries(GOODS).map(([k, [name, base]]) => ['Good', { id: k, name, base }]), ...d.plants.map((p) => ['Plant', { id: p.id, name: p.name }])],
      [...d.lanes.map(([a, b, n]) => [PORTS[a], 'LANE', PORTS[b], { days: n }]), ...d.plants.flatMap((p) => [[PORTS[p.port], 'HAS', p.id], [p.id, 'MAKES', p.makes], ...p.uses.map((u) => [p.id, 'USES', u])]), ...d.feeds.map((f) => [f.from, 'FEEDS', f.to]), ...d.wants.flatMap((w, i) => w.map((g) => [PORTS[i], 'WANTS', g]))]);
    this.ledger = world.open('ledger', { label: 'Your ledger', color: '#f4ead2', note: 'Every price you have seen and the day you saw it. It is only ever as fresh as your last visit.' });
    sow(this.ledger, [...PORTS.map((p) => ['Port', { id: p }]), ...Object.keys(GOODS).map((k) => ['Good', { id: k, name: GOODS[k][0] }]), ['Ship', { id: 'ship' }]]);
    this.#dock(PORTS[d.at.map((p, i) => [Math.hypot(p[0] - 0.5, p[1] - 0.5), i]).sort((a, b) => a[0] - b[0])[0][1]]);
  }

  #dock(port) {
    this.port = port; const i = PORTS.indexOf(port); const old = this.asleep.get(port);
    this.market = this.w.open(`market:${port}`, { label: `${port} market`, color: '#5fb0a5', note: 'The live market. It is only open while you are docked here.' });
    let from = 1; if (old) { load(this.market, JSON.parse(old.file)); from = old.day + 1; } else {
      const goods = goodsAt(this.d.plants, this.d.wants, i); const mine = this.d.plants.filter((p) => p.port === i); const hits = this.d.shocks.filter((s) => s.port === i);
      sow(this.market, [...goods.map((g) => ['Good', { id: g, name: GOODS[g][0], base: GOODS[g][1], norm: 40.0, stock: this.d.stock[i][g] + 0.0 }]), ...mine.map((p) => ['Plant', { id: p.id, name: p.name }]), ...hits.map((s, n) => ['Shock', { id: `s${n}`, from: s.from, to: s.to }])], [...mine.flatMap((p) => [[p.id, 'MAKES', p.makes], ...p.uses.map((u) => [p.id, 'USES', u])]), ...hits.map((s, n) => [`s${n}`, 'HITS', s.good])]);
    }
    this.caught = this.day - from + 1; for (let day = from; day <= this.day; day++) this.market.q(TICK, { day });
    this.#note(); this.#listen();
  }
  /** Write the market out and let the engine forget it. */
  #leave() { const file = JSON.stringify(dump(this.market)); this.asleep.set(this.port, { file, day: this.day }); this.w.close(`market:${this.port}`); this.w.total.crossings++; }

  goods() { return this.market.q(`MATCH (g:Good) RETURN g.id AS id, g.name AS name, ${PRICE('g.stock')} AS buy, toInteger(floor(0.95 * ${PRICE('(g.stock + 1)')})) AS sell, g.base AS base, toInteger(g.stock) AS stock, EXISTS { (:Plant)-[:MAKES]->(g) } AS made ORDER BY g.base`); }
  cargo() { return this.ledger.q('MATCH (:Ship)-[c:CARRIES]->(g:Good) RETURN g.id AS id, g.name AS name, c.n AS n, c.paid AS paid ORDER BY id'); }
  room() { return HOLDS[this.hold][0] - (this.ledger.val('MATCH (:Ship)-[c:CARRIES]->() RETURN sum(c.n)') ?? 0); }
  /** Copy today's prices from the live market into the ledger. The only way a price ever gets there. */
  #note() { const rows = this.goods().map((g) => ({ g: g.id, buy: g.buy, sell: g.sell })); this.w.total.crossings++; this.ledger.q('MATCH (p:Port {id: $port}) UNWIND $rows AS r MATCH (g:Good {id: r.g}) MERGE (p)-[q:QUOTED {day: $day}]->(g) SET q.buy = r.buy, q.sell = r.sell', { port: this.port, day: this.day, rows }); }

  /** News travels at the speed of ships. You hear of anything whose light has had time to get here. */
  #listen() {
    const far = this.days(); const heard = new Set(this.ledger.col('MATCH (n:News) RETURN n.id')); this.heard = [];
    for (const e of this.d.events) if (!heard.has(e.id) && e.day + far.get(PORTS[e.port]) <= this.day && e.day + e.len >= this.day - 2) {
      const [good] = this.chart.col('MATCH (:Plant {id: $id})-[:MAKES]->(g) RETURN g.id', { id: e.plant }); this.w.total.crossings++;
      this.ledger.q('MATCH (p:Port {id: $port}), (g:Good {id: $good}) CREATE (n:News {id: $id, text: $text, day: $day, until: $until, plant: $plant})-[:FROM]->(p) CREATE (n)-[:SCARCE]->(g)', { id: e.id, text: e.text, day: e.day, until: e.day + e.len, plant: e.plant, port: PORTS[e.port], good }); this.heard.push(e);
    }
  }
  news() { return this.ledger.q('MATCH (n:News)-[:FROM]->(p:Port) MATCH (n)-[:SCARCE]->(g) WHERE n.until >= $day RETURN n.id AS id, n.text AS text, n.day AS day, n.until AS until, n.plant AS plant, p.id AS port, g.name AS good ORDER BY day DESC', { day: this.day }); }
  /** Follow the supply lines down from a stopped plant: who runs short of what, and what they will stop making. */
  knock(plant) { return this.chart.q('MATCH p = (:Plant {id: $plant})-[:FEEDS]->{1,3}(q:Plant)<-[:HAS]-(port:Port) MATCH (q)-[:MAKES]->(g) RETURN port.id AS port, q.name AS plant, g.name AS good, length(p) - 1 AS step ORDER BY step, port', { plant }); }

  days(from = this.port) { const m = new Map([[from, 0]]); for (const r of this.chart.q("MATCH (a:Port {id: $from}), (b:Port) WHERE a <> b CALL apoc.algo.dijkstra(a, b, 'LANE', 'days') YIELD weight RETURN b.id AS id, toInteger(weight) AS d", { from })) m.set(r.id, r.d); return m; }
  about(port) { return { makes: this.chart.q('MATCH (:Port {id: $port})-[:HAS]->(p)-[:MAKES]->(g) RETURN g.id AS id, g.name AS good, p.name AS plant, [(p)-[:USES]->(u) | u.name] AS uses', { port }), needs: this.chart.q('MATCH (p:Port {id: $port}) MATCH (p)-[:HAS|USES|WANTS]->{1,2}(g:Good) RETURN DISTINCT g.id AS id, g.name AS good, g.base AS base ORDER BY base', { port }), seen: this.quotes(port) }; }
  quotes(port) { return this.ledger.q('MATCH (:Port {id: $port})-[q:QUOTED]->(g) WITH g, max(q.day) AS day MATCH (:Port {id: $port})-[q:QUOTED {day: day}]->(g) RETURN g.id AS id, g.name AS name, q.buy AS buy, q.sell AS sell, day', { port }); }
  /** The best runs from here, on your own notes: price here against the last price you saw there, per day of travel. */
  runs() {
    const far = [...this.days()].filter(([, d]) => d > 0).map(([port, d]) => ({ port, d })); this.w.total.crossings++;
    return this.ledger.q(`UNWIND $far AS f MATCH (b:Port {id: f.port})-[q:QUOTED]->(g:Good)<-[h:QUOTED {day: $day}]-(:Port {id: $here}) WITH f, g, h, max(q.day) AS seen MATCH (:Port {id: f.port})-[q:QUOTED {day: seen}]->(g) WHERE q.sell > h.buy
      RETURN g.id AS id, g.name AS good, f.port AS port, f.d AS days, q.sell - h.buy AS gain, $day - seen AS age ORDER BY gain * 1.0 / f.d DESC LIMIT 3`, { far, day: this.day, here: this.port });
  }

  buy(id, n = 1) {
    let got = 0; let spent = 0; while (got < n && !this.over) { const p = this.market.val(`MATCH (g:Good {id: $id}) WHERE g.stock >= 1 RETURN ${PRICE('g.stock')} AS p`, { id }); if (p == null || p > this.cash || this.room() < 1) break; this.market.q('MATCH (g:Good {id: $id}) SET g.stock = g.stock - 1', { id }); this.cash -= p; spent += p; got++; this.ledger.q('MATCH (s:Ship), (g:Good {id: $id}) MERGE (s)-[c:CARRIES]->(g) ON CREATE SET c.n = 1, c.paid = $p ON MATCH SET c.n = c.n + 1, c.paid = c.paid + $p', { id, p }); }
    if (got) { this.#trade(id, got, -spent); this.#note(); } return { got, spent };
  }
  sell(id, n = 1) {
    let sold = 0; let took = 0; while (sold < n && !this.over) { const have = this.ledger.row('MATCH (:Ship)-[c:CARRIES]->(:Good {id: $id}) RETURN c.n AS n, c.paid AS paid', { id }); const p = have && this.market.val(`MATCH (g:Good {id: $id}) RETURN toInteger(floor(0.95 * ${PRICE('(g.stock + 1)')})) AS p`, { id }); if (!have || p == null) break; const cost = have.paid / have.n; this.market.q('MATCH (g:Good {id: $id}) SET g.stock = g.stock + 1', { id }); this.cash += p; took += p; sold++; this.earned += p - cost; this.ledger.q('MATCH (:Ship)-[c:CARRIES]->(:Good {id: $id}) SET c.n = c.n - 1, c.paid = c.paid - $cost WITH c WHERE c.n < 1 DELETE c', { id, cost }); }
    if (sold) { this.#trade(id, sold, took); this.#note(); } return { sold, took };
  }
  #trade(id, n, cash) { this.ledger.q('MATCH (p:Port {id: $port}), (g:Good {id: $id}) CREATE (t:Trade {day: $day, n: $n, cash: $cash})-[:AT]->(p) CREATE (t)-[:OF]->(g)', { port: this.port, id, day: this.day, n, cash }); }
  refit() { const next = HOLDS[this.hold + 1]; if (!next || this.cash < next[1] || this.over) return false; this.cash -= next[1]; this.hold++; return true; }

  sail(port) { const d = this.days().get(port); if (this.over || !d) return null; if (this.day + d > DAYS) { this.day = DAYS; this.over = this.cash >= GOAL ? 'won' : 'lost'; return { late: true }; } this.#leave(); this.day += d; this.#dock(port); return { port, d, caught: this.caught, heard: this.heard }; }
  retire() { this.over = this.cash >= GOAL ? 'won' : 'lost'; }
  sleeping() { return [...this.asleep.values()].reduce((n, x) => n + x.file.length, 0); }
}
export { lean };
