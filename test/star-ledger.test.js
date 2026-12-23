import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World } from '../site/lib/relate.js';
import { StarLedger, GOODS, PORTS, DAYS, GOAL, HOLDS } from '../site/games/star-ledger/logic.js';
import { draft, price, drift, goodsAt, lean } from '../site/games/star-ledger/model.js';

engine();
/** Plays from the ledger and the chart alone: what is made cheap here, wanted there, and what the news says. */
export function trade(g) {
  const guess = (port, id) => { const q = g.quotes(port).find((x) => x.id === id); if (q && g.day - q.day <= 7) return q.sell; const a = g.about(port); if (!a.needs.some((n) => n.id === id)) return 0; const short = g.news().some((n) => n.good === GOODS[id][0] || g.knock(n.plant).some((k) => k.port === port && k.good === GOODS[id][0])); return GOODS[id][1] * (a.makes.some((m) => m.id === id) ? 0.55 : short ? 1.9 : 1.35); };
  while (!g.over) {
    const here = g.goods(); for (const c of g.cargo()) { const p = here.find((x) => x.id === c.id); if (!p) continue; let n = c.n; while (n-- > 0) { const now = g.goods().find((x) => x.id === c.id).sell; if (now < (c.paid / c.n) * 1.02 && g.day < DAYS - 4) break; g.sell(c.id, 1); } }
    if (g.hold < 2 && g.cash > HOLDS[g.hold + 1][1] * 2.2 && g.day < DAYS - 7) g.refit();
    let best = { v: -1 }; const far = g.days(); for (const [port, d] of far) { if (!d || g.day + d > DAYS) continue; let v = 0; const picks = []; let cash = g.cash; let room = g.room(); for (const x of here.map((x) => ({ ...x, up: guess(port, x.id) - x.buy })).filter((x) => x.up > 1).sort((a, b) => b.up / b.buy ** 0.3 - a.up / a.buy ** 0.3)) { const n = Math.min(room, Math.floor(cash / (x.buy * 1.25)), 12, x.stock); if (n > 0) { v += n * x.up * 0.72; cash -= n * x.buy * 1.2; room -= n; picks.push([x.id, n]); } } for (const c of g.cargo()) v += c.n * guess(port, c.id) * 0.6; if (v / (d + 0.4) > best.v) best = { v: v / (d + 0.4), port, picks }; }
    if (!best.port) { g.retire(); break; } for (const [id, n] of best.picks) g.buy(id, n); g.sail(best.port);
  }
}
test('a market that slept and caught up equals one that never closed', () => {
  for (const seed of [1, 2, 3]) {
    const w = new World('t'); const g = new StarLedger(w, { seed }); const d = draft(seed); const m = d.stock.map((x) => ({ ...x })); let day = 0; const run = (to) => { while (day < to) { day++; m.forEach((s, i) => { for (const k of goodsAt(d.plants, d.wants, i)) s[k] = drift(s[k], d.shocks.some((h) => h.port === i && h.good === k && h.from <= day && day <= h.to) ? 0.05 : lean(d.plants, i, k)); }); } };
    for (let hop = 0; hop < 14 && !g.over; hop++) {
      run(g.day); const i = PORTS.indexOf(g.port); for (const x of g.goods()) { assert.equal(x.buy, price(GOODS[x.id][1], m[i][x.id]), `${g.port} ${x.id} day ${g.day}`); assert.equal(x.sell, Math.floor(price(GOODS[x.id][1], m[i][x.id] + 1) * 0.95)); }
      const x = g.goods()[hop % g.goods().length]; const got = g.buy(x.id, 2).got; m[i][x.id] -= got; assert.equal(w.dbs.size, 3); const next = [...g.days()].filter(([, n]) => n > 0).sort((a, b) => a[1] - b[1])[hop % 3][0]; g.sail(next);
    } w.destroy();
  }
});
test('the sector is mapped and lanes differ in length', () => { for (let s = 1; s <= 20; s++) { const d = draft(s); assert.ok(d.at.every((p) => p.every((v) => v >= 0 && v <= 1))); assert.deepEqual([...new Set(d.lanes.map((l) => l[2]))].sort(), [1, 2]); assert.ok(d.events.length >= 4 && d.shocks.length > d.events.length); } });
test('buying and selling straight back never pays', () => { const w = new World('t'); const g = new StarLedger(w, { seed: 5 }); const c = g.cash; for (const x of g.goods()) { const n = g.buy(x.id, 4).got; g.sell(x.id, n); assert.ok(g.cash <= c); } w.destroy(); });
test('the ledger only knows ports you have visited', () => { const w = new World('t'); const g = new StarLedger(w, { seed: 7 }); assert.deepEqual(g.ledger.col('MATCH (p:Port)-[:QUOTED]->() RETURN DISTINCT p.id'), [g.port]); const e = g.d.events[0]; const k = g.knock(e.plant); assert.ok(k.length); w.destroy(); });
test('a trader who reads the ledger can win', () => {
  const out = []; for (let seed = 1; seed <= 8; seed++) { const w = new World('t'); const g = new StarLedger(w, { seed }); trade(g); out.push(g.cash); if (process.env.TALK && seed === 1) console.log(JSON.stringify(w.summary()), g.sleeping()); w.destroy(); } if (process.env.TALK) console.log(out.join()); assert.ok(out.filter((x) => x >= GOAL).length >= 2, out.join());
});
