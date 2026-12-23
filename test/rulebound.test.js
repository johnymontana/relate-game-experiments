import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './engine.js';
import { World, dump } from '../site/lib/relate.js';
import { Rulebound, FLOORS, CARDS } from '../site/games/rulebound/logic.js';

engine();
/** Can the stairs be reached by picking up keys and opening gates, whatever the monsters do? */
const solvable = (d) => { const g = dump(d); const id = (i) => g.nodes[i].p.id; const key = new Set(); const E = []; for (const r of g.rels) { if (r.y === 'IN' && g.nodes[r.s].p.kind === 'key') key.add(id(r.t)); if (r.y === 'EXIT' || r.y === 'GATE') E.push([id(r.s), id(r.t), r.y]); } const stairs = g.nodes.find((n) => n.p.stairs).p.id; const open = new Set();
  for (;;) { const seen = new Set(['start']); const q = ['start']; for (const n of q) E.forEach(([a, b, y], i) => { const m = a === n ? b : b === n ? a : null; if (m && !seen.has(m) && (y === 'EXIT' || open.has(i))) { seen.add(m); q.push(m); } }); if (seen.has(stairs)) return true; const have = [...key].filter((k) => seen.has(k)).length; const gate = E.findIndex(([a, b, y], i) => y === 'GATE' && !open.has(i) && (seen.has(a) || seen.has(b))); if (gate < 0 || have <= open.size) return false; open.add(gate); } };

export function bot(g) { // cautious: nearest useful unseen room by its own memory, weakest fight first
  const map = g.map(); const at = g.at(); const val = (r) => { const m = r.things.filter((t) => t.kind === 'monster').reduce((s, t) => s + Math.max(0, t.n - g.blade), 0); const good = r.things.some((t) => t.kind !== 'monster') ? 3 : 0; return (r.walked ? 0 : 2) + good - m * (g.hp < 6 ? 3 : 1.2) - (r.stairs && map.some((x) => !x.walked && !x.stairs && !x.things.some((t) => t.kind === 'monster')) ? 4 : 0) + (r.stairs ? 2.5 : 0); };
  const opts = map.filter((r) => r.id !== at && (!r.walked || r.things.length)).map((r) => { const p = g.path(r.id); const n = g.next().find((x) => x.id === r.id); if (p) return { to: p[1], v: val(r) - p.length * 0.4 }; if (n?.y === 'GATE' && g.keys) return { to: r.id, v: val(r) + 1 }; return null; }).filter(Boolean).sort((a, b) => b.v - a.v);
  if (opts.length) return opts[0].to; for (const r of map) for (const w of g.ways()) if (w.y === 'GATE' && (w.a === r.id || w.b === r.id) && r.walked) { const p = g.path(r.id); if (p) return p[1]; } return g.next().find((x) => x.y === 'EXIT')?.id;
}
test('every generated floor can be finished', () => {
  for (let s = 1; s <= 12; s++) { const w = new World('t'); const g = new Rulebound(w, { seed: s }); for (let f = 1; f <= FLOORS; f++) { assert.ok(solvable(g.dungeon), `seed ${s} floor ${f}`); if (f < FLOORS) g.descend(); } w.destroy(); }
});
test('each card does what its picture says', () => {
  const done = new Set();
  for (let s = 1; s <= 40 && done.size < CARDS.length; s++) for (const c of CARDS) { if (done.has(c)) continue; const w = new World('t'); const g = new Rulebound(w, { seed: s }); g.hand = [c]; g.max = g.hp = 99;
    for (let k = 0; k < 12 && !g.over; k++) { const t = g.targets(c); if (t.length) { const e0 = g.dungeon.counts(); const at = g.at(); g.play(c, t[0]); const e1 = g.dungeon.counts(); if (c === 'fold') assert.ok(g.dungeon.val('MATCH (:Room {id: $at})-[:EXIT]-(:Room {id: $t}) RETURN count(*)', { at, t: t[0] }) > 0); if (c === 'cave') assert.ok(e1.rels < e0.rels); if (c === 'rust') assert.equal(e1.rels, e0.rels); assert.equal(g.hand.includes(c) && c !== 'x' && g.hand.length === 1 && g.hand[0] === c, false); done.add(c); break; } const to = bot(g); if (!to || !g.step(to)) break; }
    w.destroy(); }
  assert.deepEqual([...done].sort(), [...CARDS].sort());
});
test('a cautious crawler gets out alive sometimes', () => {
  const res = {}; const floors = []; for (let s = 1; s <= 20; s++) { const w = new World('t'); const g = new Rulebound(w, { seed: s }); for (let k = 0; k < 200 && !g.over; k++) { const to = bot(g); if (!to) break; const o = g.step(to); if (o?.locked) break; } res[g.over] = (res[g.over] ?? 0) + 1; floors.push(g.floor); if (process.env.TALK && s === 1) console.log(JSON.stringify(w.summary())); w.destroy(); }
  if (process.env.TALK) console.log(JSON.stringify(res), floors.join()); assert.ok(res.out > 0, JSON.stringify(res));
});
