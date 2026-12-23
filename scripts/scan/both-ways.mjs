// Searches for puzzles that need more than one timeline. Prints the best levels as JSON.
// node scripts/scan/both-ways.mjs <seed> <seconds> <w> <h> <slots> <levers> <locks> <ways> <gems> <need> [most actions]
import { rng } from '../../site/lib/rng.js';
import { compile, solve } from '../../site/games/both-ways/solver.js';

const [seed, secs, w, h, slots, levers, locks, ways, gems, need, most = 99] = process.argv.slice(2).map(Number);
const r = rng(seed); const end = Date.now() + secs * 1000; const best = []; let tried = 0;
while (Date.now() < end) {
  tried++;
  const n = w * h; const all = [];
  for (let i = 0; i < n; i++) { if (i % w < w - 1) all.push([i, i + 1]); if (i + w < n) all.push([i, i + w]); }
  const edges = r.shuffle(all).slice(0, Math.round(all.length * 0.82));
  const doors = edges.map(([a, b]) => ({ a, b, open: true }));
  const spare = r.shuffle(doors.map((_, i) => i));
  const L = { w, h, slots, need, doors, levers: [], items: [], start: r.int(0, n - 1), exit: r.int(0, n - 1) };
  if (L.start === L.exit) continue;
  for (let k = 0; k < locks; k++) { const d = doors[spare.pop()]; d.open = false; d.lock = ['red', 'blue'][k % 2]; }
  for (let k = 0; k < ways; k++) { const d = doors[spare.pop()]; d.way = r.chance(0.5) ? d.a : d.b; }
  const rooms = r.shuffle([...Array(n).keys()].filter((i) => i !== L.exit && i !== L.start));
  for (let k = 0; k < levers; k++) {
    const flips = [spare.pop(), spare.pop()]; if (r.chance(0.35)) flips.push(spare.pop());
    flips.forEach((i, j) => { doors[i].open = j === 1; });
    L.levers.push({ at: rooms.pop(), flips });
  }
  for (let k = 0; k < gems; k++) L.items.push({ at: rooms.pop(), kind: 'gem' });
  for (let k = 0; k < locks; k++) L.items.push({ at: rooms.pop(), kind: ['red', 'blue'][k % 2] });
  if (solve(compile({ ...L, slots: slots - 1 }), undefined, 120000) !== null) continue;
  const sol = solve(compile(L), undefined, 250000);
  if (!sol) continue;
  const acts = sol.filter((m) => m.kind !== 'walk');
  if (acts.length > most) continue;
  const kinds = new Set(sol.map((m) => m.kind));
  // Every mechanism should matter, and shifting back and forth is where the fun is.
  const used = new Set(acts.map((m) => `${m.kind}${m.lever ?? m.item ?? m.door ?? ''}`)).size;
  const idle = levers + L.items.length - new Set(acts.filter((m) => m.kind === 'flip' || m.kind === 'take').map((m) => m.kind + (m.lever ?? m.item))).size;
  best.push({ score: acts.length + used + kinds.size - idle * 3 + sol.length * 0.2, len: sol.length, acts: acts.length, idle, L });
  best.sort((a, b) => b.score - a.score); best.length = Math.min(best.length, 6);
}
for (const b of best.slice(0, 3)) console.log(JSON.stringify({ tried, ...b }));
