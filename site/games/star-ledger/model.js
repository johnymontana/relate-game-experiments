// The sector on paper: goods, who makes them from what, where the plants stand, and which strikes are coming.
// Also a plain-JavaScript copy of the market arithmetic, so the tests can hold the databases to it.
import { rng } from '../../lib/rng.js';
import { scatter, gabriel } from '../../lib/geo.js';

export const GOODS = {
  ore: ['Ore', 10], grain: ['Grain', 8], spores: ['Spores', 15], crystal: ['Crystal', 20], alloy: ['Alloy', 30], rations: ['Rations', 22], medicine: ['Medicine', 46], lenses: ['Lenses', 58], engines: ['Engines', 88], drones: ['Drones', 124],
};
export const PLANTS = {
  mine: ['Mine', 'ore', []], farm: ['Farm', 'grain', []], vats: ['Spore vats', 'spores', []], quarry: ['Quarry', 'crystal', []], smelter: ['Smelter', 'alloy', ['ore']], kitchen: ['Kitchens', 'rations', ['grain']], lab: ['Laboratory', 'medicine', ['spores', 'grain']], grinder: ['Lens works', 'lenses', ['crystal']], yard: ['Shipyard', 'engines', ['alloy']], works: ['Drone works', 'drones', ['alloy', 'lenses']],
};
const SITES = ['mine', 'farm', 'vats', 'quarry', 'smelter', 'smelter', 'kitchen', 'lab', 'grinder', 'yard', 'works'];
export const PORTS = ['Hesper', 'Juno', 'Calloway', 'Brink', 'Marrow', 'Tansy', 'Ovid', 'Pell'];
const WHY = { mine: 'A cave-in has shut', farm: 'Blight has shut', vats: 'A bad batch has shut', quarry: 'A cave-in has shut', smelter: 'A strike has shut', kitchen: 'A fire has shut', lab: 'Quarantine has shut', grinder: 'A strike has shut', yard: 'A strike has shut', works: 'A recall has shut' };
export const DAYS = 24;

export function distances(n, lanes) { const D = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : 99))); for (const [a, b, d] of lanes) D[a][b] = D[b][a] = d; for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) D[i][j] = Math.min(D[i][j], D[i][k] + D[k][j]); return D; }

export function draft(seed) {
  const r = rng(seed * 379); const n = PORTS.length; const pts = scatter(r, n); const at = pts.map((p) => [p.x, p.y]); const span = gabriel(pts).map(([a, b]) => [a, b, Math.hypot(at[a][0] - at[b][0], (at[a][1] - at[b][1]) * 1.2)]); const cut = span.map((x) => x[2]).sort((a, b) => a - b); const lanes = span.map(([a, b, d]) => [a, b, d < cut[Math.floor(cut.length * 0.55)] ? 1 : 2]); const D = distances(n, lanes);
  let homes; const bad = () => SITES.some((s, i) => SITES.some((t, j) => i !== j && homes[i] === homes[j] && (s === t || PLANTS[s][2].includes(PLANTS[t][1])))) || new Set(homes).size < n;
  do { homes = SITES.map(() => r.int(0, n - 1)); } while (bad());
  const plants = SITES.map((k, i) => ({ id: `${k}-${i}`, kind: k, name: PLANTS[k][0], port: homes[i], makes: PLANTS[k][1], uses: PLANTS[k][2] }));
  const nearest = (good, port) => plants.filter((p) => p.makes === good).sort((a, b) => D[a.port][port] - D[b.port][port] || (a.id < b.id ? -1 : 1))[0];
  const feeds = plants.flatMap((p) => p.uses.map((g) => ({ from: nearest(g, p.port).id, to: p.id, good: g })));
  const wants = PORTS.map((_, i) => r.shuffle(['rations', 'medicine', 'engines', 'drones', 'lenses']).filter((g) => !plants.some((p) => p.port === i && (p.makes === g || p.uses.includes(g)))).slice(0, 2));
  const by = Object.fromEntries(plants.map((p) => [p.id, p])); const events = []; let last = null;
  for (let day = 2; day < DAYS - 5; day += r.int(3, 5)) { const p = r.pick(plants.filter((x) => x !== last && feeds.some((f) => f.from === x.id))); last = p; events.push({ id: `e${events.length}`, day, len: r.int(6, 8), plant: p.id, port: p.port, text: `${WHY[p.kind]} the ${p.name.toLowerCase()} on ${PORTS[p.port]}` }); }
  // A shortage rolls down the supply lines, one plant at a time, as fast as freight does.
  const shocks = []; const hit = (port, good, e, wait) => { if (e.day + wait <= DAYS) shocks.push({ port, good, from: e.day + wait, to: e.day + wait + e.len }); };
  for (const e of events) { const q = [{ p: by[e.plant], wait: 0 }]; for (const { p, wait } of q) { hit(p.port, p.makes, e, wait); for (const f of feeds.filter((x) => x.from === p.id)) { const to = by[f.to]; const w = wait + D[p.port][to.port] + 1; hit(to.port, f.good, e, w); q.push({ p: to, wait: w }); } wants.forEach((ws, i) => { if (ws.includes(p.makes) && nearest(p.makes, i) === p) hit(i, p.makes, e, wait + D[p.port][i] + 1); }); } }
  const stock = PORTS.map((_, i) => Object.fromEntries(goodsAt(plants, wants, i).map((g) => [g, Math.round(40 * lean(plants, i, g) * (0.8 + r.next() * 0.4))])));
  return { at, lanes, D, plants, feeds, wants, events, shocks, stock };
}
export const goodsAt = (plants, wants, i) => [...new Set([...plants.filter((p) => p.port === i).flatMap((p) => [p.makes, ...p.uses]), ...wants[i]])].sort((a, b) => GOODS[a][1] - GOODS[b][1]);
export const lean = (plants, i, g) => (plants.some((p) => p.port === i && p.makes === g) ? 1.65 : 0.45);
export const price = (base, stock, norm = 40) => { const s = stock / norm; return Math.max(1, Math.round(base * (s >= 1 ? Math.max(0.5, 1 - 0.6 * (s - 1)) : 1 + 1.4 * (1 - s) ** 1.5))); };
export const drift = (stock, target) => stock + (40 * target - stock) * 0.25;
