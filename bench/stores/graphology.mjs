// graphology: a graph data structure for JavaScript. Storage and neighbours come with it. Most questions are
// still loops you write yourself.
import Graph from 'graphology';
import { bidirectional } from 'graphology-shortest-path/unweighted.js';

export const name = 'graphology'; export const pkg = 'graphology';
export async function boot() { return null; }
export function open(_, w) {
  const S = {}; let minds; let map; let rest;
  const bfs = (g, a, stop, each = 'forEachNeighbor', ok = () => true) => { const d = new Map([[String(a), 0]]); const q = [String(a)]; for (const x of q) { if (x === stop) break; g[each](x, (y, at) => { if (!d.has(y) && ok(at, d.get(x))) { d.set(y, d.get(x) + 1); q.push(y); } }); } return d; };
  S.minds = (n = 100) => { minds = Array.from({ length: n }, (_, k) => { const m = w.mind(k); const g = new Graph({ type: 'directed' }); m.facts.forEach((f) => g.addNode(f.id, { text: f.text })); m.from.forEach(([a, b]) => g.addEdge(a, b)); return g; }); return minds.length; };
  S.recall = (k, f) => { let n = 0; let x = String(f); for (;;) { const up = minds[k].outNeighbors(x)[0]; if (up == null) return n; x = up; n++; } };
  S.load = () => { map = new Graph({ type: 'undirected' }); w.rooms.forEach(({ id, ...a }) => map.addNode(id, a)); w.doors.forEach(([a, b]) => map.addEdge(a, b)); return map.order; };
  S.ready = () => { rest = { kin: new Graph({ type: 'directed' }), friend: new Graph({ type: 'undirected' }), rival: new Graph({ type: 'directed' }), access: new Graph({ type: 'directed' }) }; w.beasts.forEach((b) => rest.kin.addNode(b.id)); w.beasts.forEach((b) => [b.dam, b.sire].forEach((p) => p != null && rest.kin.addEdge(b.id, p))); for (const g of [rest.friend, rest.rival]) w.people.forEach((p) => g.addNode(p.id)); w.friends.forEach(([a, b]) => rest.friend.addEdge(a, b)); w.rivals.forEach(([a, b]) => rest.rival.addEdge(a, b));
    const A = rest.access; w.groups.forEach((g) => A.addNode(`g${g.id}`)); w.people.forEach((p) => A.addNode(`p${p.id}`)); for (let i = 0; i < w.doorCount; i++) A.addNode(`d${i}`); w.groups.forEach((g) => g.parent != null && A.addEdge(`g${g.id}`, `g${g.parent}`)); w.member.forEach(([p, g]) => A.addEdge(`p${p}`, `g${g}`)); w.opens.forEach(([g, d]) => A.addEdge(`g${g}`, `d${d}`)); };
  S.read = (id) => map.getNodeAttribute(id, 'kind');
  S.write = (id, owner) => { map.setNodeAttribute(id, 'owner', owner); return owner; };
  S.near = (id) => map.neighbors(id).length;
  S.route = (a, b) => bidirectional(map, String(a), String(b)).length - 1;
  S.safe = (a, b) => bfs(map, a, String(b), 'forEachNeighbor', (r) => !r.blocked).get(String(b)) ?? null;
  S.reach = (a) => bfs(map, a, null, 'forEachNeighbor', (_, d) => d < 5).size;
  S.supply = (a) => bfs(map, a, null, 'forEachNeighbor', (r) => r.owner === 'red').size;
  S.kin = (a, b) => { const up = (x) => { const s = bfs(rest.kin, x, null, 'forEachOutNeighbor', (_, d) => d < 5); s.delete(String(x)); return s; }; const A = up(a); return [...up(b).keys()].filter((x) => A.has(x)).length; };
  S.access = (d) => [...bfs(rest.access, `d${d}`, null, 'forEachInNeighbor').keys()].filter((x) => x[0] === 'p').length;
  S.plot = (p) => { let n = 0; const P = String(p); rest.friend.forEachNeighbor(P, (a) => rest.friend.forEachNeighbor(a, (b) => { if (b !== P) rest.rival.forEachOutNeighbor(a, (x) => { if (rest.rival.hasEdge(b, x)) n++; }); })); return n; };
  S.fork = (i) => { const c = map.copy(); c.setNodeAttribute(5, 'kind', `copy ${i}`); return c.getNodeAttribute(5, 'kind') !== map.getNodeAttribute(5, 'kind'); };
  return S;
}
