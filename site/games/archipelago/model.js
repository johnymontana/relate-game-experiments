// The same ecology on plain objects: { species: count }. The tests hold the databases to it, and the level
// generator uses it to look for islands that are in trouble but can be saved.
import { rng } from '../../lib/rng.js';

export const SPECIES = {
  grass: { name: 'Grass', kind: 'plant', eats: [] }, berries: { name: 'Berries', kind: 'plant', eats: [] }, kelp: { name: 'Kelp', kind: 'plant', eats: [] },
  rabbit: { name: 'Rabbits', kind: 'grazer', eats: ['grass', 'berries'] }, goat: { name: 'Goats', kind: 'grazer', eats: ['grass', 'berries', 'kelp'] }, snail: { name: 'Snails', kind: 'grazer', eats: ['grass', 'kelp'] }, duck: { name: 'Ducks', kind: 'grazer', eats: ['snail', 'kelp'] }, beetle: { name: 'Beetles', kind: 'grazer', eats: ['berries'] },
  fox: { name: 'Foxes', kind: 'hunter', eats: ['rabbit', 'duck'] }, owl: { name: 'Owls', kind: 'hunter', eats: ['rabbit', 'beetle'] }, otter: { name: 'Otters', kind: 'hunter', eats: ['duck', 'snail'] }, wolf: { name: 'Wolves', kind: 'hunter', eats: ['goat', 'fox'] },
};
export const IDS = Object.keys(SPECIES); export const CAP = 12;

export function year(isle) {
  const out = {}; const alive = Object.keys(isle).filter((k) => isle[k] > 0); const prey = (h) => SPECIES[h].eats.filter((x) => isle[x] > 0);
  for (const k of alive) {
    const n = isle[k]; const bite = alive.reduce((b, h) => b + (SPECIES[h].eats.includes(k) ? (isle[h] * 0.5) / prey(h).length : 0), 0); let m;
    if (SPECIES[k].kind === 'plant') m = n + 2 + Math.floor(n / 3); else { const food = prey(k).reduce((a, x) => a + isle[x], 0); m = food >= 2 * n ? n + 1 + Math.floor(n / 5) : food < n ? n - Math.ceil(n / 3) : n; }
    m = Math.min(CAP, m) - Math.round(bite); if (m > 0) out[k] = m;
  }
  return out;
}
export const run = (isle, years) => { let x = isle; for (let i = 0; i < years; i++) x = year(x); return x; };
export const living = (world) => world.reduce((n, i) => n + Object.keys(i).length, 0);
export function ferry(world, k, a, b) { const w = world.map((i) => ({ ...i })); const n = Math.min(2, w[a][k]); w[a][k] -= n; if (!w[a][k]) delete w[a][k]; w[b][k] = Math.min(CAP, (w[b][k] ?? 0) + n); return w; }

/** Best single trip, judged by how many kinds are still alive at the end. */
export function best(world, links, years) {
  const score = (w) => { const end = w.map((i) => run(i, years)); return living(end) * 100 + end.reduce((s, i) => s + Object.values(i).reduce((a, b) => a + Math.min(b, 4), 0), 0); };
  let top = { v: score(world), trip: null };
  for (const [a, b] of links.flatMap(([x, y]) => [[x, y], [y, x]])) for (const k of Object.keys(world[a])) { const v = score(ferry(world, k, a, b)); if (v > top.v) top = { v, trip: { k, a, b } }; }
  return top.trip;
}
export function draft(seed, { isles, years, trips }) {
  const r = rng(seed); const world = Array.from({ length: isles }, () => { const o = {}; const n = r.int(5, 7); const plants = r.shuffle(['grass', 'berries', 'kelp']).slice(0, 2); for (const p of plants) o[p] = r.int(4, 10); for (const k of r.shuffle(IDS.slice(3))) { if (Object.keys(o).length >= n) break; if (SPECIES[k].eats.some((x) => o[x])) o[k] = r.int(2, 7); } return o; });
  const links = isles === 3 ? [[0, 1], [1, 2]] : [[0, 1], [0, 2], [1, 3], [2, 3]];
  const idle = living(world.map((i) => run(i, years))); let w = world; const plan = [];
  for (let y = 0; y < years; y++) { for (let t = 0; t < trips; t++) { const m = best(w, links, years - y); plan.push(m); if (m) w = ferry(w, m.k, m.a, m.b); } w = w.map(year); }
  return { world, links, idle, good: living(w), start: living(world), plan };
}
