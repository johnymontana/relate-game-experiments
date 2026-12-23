// Plain JavaScript: Maps, arrays and hand-written searches. The answers from this one are the answer key.
export const name = 'Plain JavaScript'; export const pkg = null;
export async function boot() { return null; }

const world = (w) => { const next = w.rooms.map(() => []); for (const [a, b] of w.doors) { next[a].push(b); next[b].push(a); } return { rooms: w.rooms.map((r) => ({ ...r })), next }; };
const bfs = (m, a, goal, ok = () => true) => { const d = new Map([[a, 0]]); const q = [a]; for (const x of q) { if (x === goal) return d; for (const y of m.next[x]) if (!d.has(y) && ok(m.rooms[y])) { d.set(y, d.get(x) + 1); q.push(y); } } return d; };
export function open(_, w) {
  const S = {}; let minds; let map;
  const kids = new Map(); w.groups.forEach((g) => { if (g.parent != null) kids.set(g.parent, [...(kids.get(g.parent) ?? []), g.id]); }); const members = w.groups.map(() => []); for (const [p, g] of w.member) members[g].push(p); const mayOpen = Array.from({ length: w.doorCount }, () => []); for (const [g, d] of w.opens) mayOpen[d].push(g);
  const friend = w.people.map(() => []); for (const [a, b] of w.friends) { friend[a].push(b); friend[b].push(a); } const rival = w.people.map(() => new Set()); for (const [a, b] of w.rivals) rival[a].add(b);
  S.minds = (n = 100) => { minds = Array.from({ length: n }, (_, k) => { const m = w.mind(k); return { facts: new Map(m.facts.map((f) => [f.id, f])), from: new Map(m.from) }; }); return minds.length; };
  S.recall = (k, f) => { let n = 0; const m = minds[k]; while (m.from.has(f)) { f = m.from.get(f); n++; } return n; };
  S.load = () => { map = world(w); return map.rooms.length; };
  S.read = (id) => map.rooms[id].kind;
  S.write = (id, owner) => { map.rooms[id].owner = owner; return owner; };
  S.near = (id) => map.next[id].length;
  S.route = (a, b) => bfs(map, a, b).get(b);
  S.safe = (a, b) => bfs(map, a, b, (r) => !r.blocked).get(b) ?? null;
  S.reach = (a) => { let n = 0; const d = new Map([[a, 0]]); const q = [a]; for (const x of q) { n++; if (d.get(x) < 5) for (const y of map.next[x]) if (!d.has(y)) { d.set(y, d.get(x) + 1); q.push(y); } } return n; };
  S.supply = (a) => bfs(map, a, -1, (r) => r.owner === 'red').size;
  S.kin = (a, b) => { const up = (x) => { const s = new Set(); let f = [x]; for (let g = 0; g < 5; g++) f = [...new Set(f.flatMap((i) => [w.beasts[i].dam, w.beasts[i].sire].filter((v) => v != null)))].map((i) => (s.add(i), i)); return s; }; const A = up(a); return [...up(b)].filter((x) => A.has(x)).length; };
  S.access = (d) => { const q = [...mayOpen[d]]; const seen = new Set(q); for (const g of q) for (const k of kids.get(g) ?? []) if (!seen.has(k)) { seen.add(k); q.push(k); } let n = 0; for (const g of seen) n += members[g].length; return n; };
  S.plot = (p) => { const s = new Set(); for (const a of friend[p]) for (const b of friend[a]) if (b !== p) for (const x of rival[a]) if (rival[b].has(x)) s.add(`${a},${b},${x}`); return s.size; };
  S.fork = (i) => { const c = structuredClone(map); c.rooms[5].kind = `copy ${i}`; return map.rooms[5].kind !== c.rooms[5].kind; };
  return S;
}
