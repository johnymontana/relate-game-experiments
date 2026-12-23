// The rules of Layer Job on plain objects. It is used to find levels that can be done without tripping
// a single camera, to give hints, and by the tests as a second opinion on what the databases say.
import { rng } from '../../lib/rng.js';

/** Cut a rectangle into rooms, join them with doors, and wire them up. */
export function draft(seed, spec) {
  const r = rng(seed); const W = 20; const H = 28;
  let rooms = [{ x: 0, y: 0, w: W, h: H }];
  while (rooms.length < spec.rooms) {
    rooms.sort((a, b) => b.w * b.h - a.w * a.h);
    const b = rooms[0]; const tall = b.h > b.w * 1.1 || (b.h > b.w * 0.8 && r.chance(0.5)); const span = tall ? b.h : b.w;
    if (span < 10) break;
    const at = r.int(5, span - 5); rooms.shift();
    if (tall) rooms.push({ ...b, h: at }, { ...b, y: b.y + at, h: b.h - at }); else rooms.push({ ...b, w: at }, { ...b, x: b.x + at, w: b.w - at });
  }
  rooms.sort((a, b) => a.y - b.y || a.x - b.x);
  const walls = [];
  rooms.forEach((a, i) => rooms.forEach((b, j) => {
    if (j <= i) return;
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if ((a.y + a.h === b.y || b.y + b.h === a.y) && ox >= 3) walls.push({ a: i, b: j, x: Math.max(a.x, b.x) + ox / 2, y: a.y + a.h === b.y ? b.y : a.y, flat: true });
    if ((a.x + a.w === b.x || b.x + b.w === a.x) && oy >= 3) walls.push({ a: i, b: j, x: a.x + a.w === b.x ? b.x : a.x, y: Math.max(a.y, b.y) + oy / 2, flat: false });
  }));
  const root = rooms.map((_, i) => i); const find = (n) => (root[n] === n ? n : find(root[n]));
  const doors = []; const spare = [];
  for (const w of r.shuffle(walls)) { const A = find(w.a); const B = find(w.b); if (A !== B) { root[A] = B; doors.push({ ...w, kind: 'door' }); } else spare.push(w); }
  for (let k = 0; k < spec.extra && spare.length; k++) doors.push({ ...spare.pop(), kind: 'door' });
  for (let k = 0; k < spec.vents && spare.length; k++) doors.push({ ...spare.pop(), kind: 'vent' });
  const L = { rooms, doors, spec };
  const all = rooms.map((_, i) => i); const start = r.pick(all.filter((i) => rooms[i].y + rooms[i].h === H)); const D = hops(L, start);
  const vault = r.shuffle(all).sort((a, b) => D[b] - D[a])[0]; const free = r.shuffle(all.filter((i) => i !== start && i !== vault));
  if (free.length < spec.breakers + spec.terminals + spec.cams) return null;
  L.start = start; L.vault = vault;
  L.breakers = free.splice(0, spec.breakers); L.terminals = free.splice(0, spec.terminals);
  const cams = [vault, ...free.splice(0, spec.cams - 1)];
  const lockable = r.shuffle(doors.map((_, i) => i).filter((i) => doors[i].kind === 'door'));
  const gate = lockable.filter((i) => doors[i].a === vault || doors[i].b === vault); const locks = [...new Set([...gate, ...lockable])].slice(0, Math.max(gate.length, spec.locks));
  if (gate.length > spec.locks + 1) return null;
  locks.forEach((i) => { doors[i].kind = 'lock'; });
  L.devices = [...cams.map((room, i) => ({ id: `cam${i}`, kind: 'cam', room })), ...locks.map((door, i) => ({ id: `lock${i}`, kind: 'lock', door })), ...Array.from({ length: spec.hubs }, (_, i) => ({ id: `hub${i}`, kind: 'hub' }))];
  // Every device hangs off one breaker. Hubs too, so cutting power can cost you a terminal's reach.
  L.power = L.devices.map((d) => [r.int(0, spec.breakers - 1), d.id]);
  L.net = []; const hubs = L.devices.filter((d) => d.kind === 'hub').map((d) => d.id);
  hubs.slice(1).forEach((h, i) => L.net.push([hubs[i], h]));
  L.terminals.forEach((_, i) => L.net.push([`term${i}`, hubs[i % hubs.length]]));
  L.devices.filter((d) => d.kind !== 'hub').forEach((d) => { if (r.chance(0.8)) L.net.push([r.pick(hubs), d.id]); });
  L.guards = []; const far = r.shuffle(all.filter((i) => D[i] >= 2 && i !== vault));
  for (let k = 0; k < spec.guards; k++) { const a = far.pop(); const DD = hops(L, a, true); const b = r.pick(all.filter((i) => DD[i] >= 2 && DD[i] <= 4)); if (b == null) return null; const path = [a]; while (path.at(-1) !== b) path.push(nextHop(L, path.at(-1), b)); L.guards.push([...path, ...path.slice(1, -1).reverse()]); }
  return L;
}

export function hops(L, from, guard = false) {
  const d = L.rooms.map(() => 99); d[from] = 0; const q = [from];
  for (const n of q) for (const e of L.doors) { if (guard && e.kind === 'vent') continue; const m = e.a === n ? e.b : e.b === n ? e.a : -1; if (m >= 0 && d[m] === 99) { d[m] = d[n] + 1; q.push(m); } }
  return d;
}
/** Guards take the shortest way, lowest room number on a tie. */
export function nextHop(L, at, to) {
  if (at === to) return at; const d = ((L.memo ??= {})[to] ??= hops(L, to, true)); let best = at;
  for (const e of L.doors) { if (e.kind === 'vent') continue; const m = e.a === at ? e.b : e.b === at ? e.a : -1; if (m >= 0 && (best === at || d[m] < d[best] || (d[m] === d[best] && m < best))) best = m; }
  return best;
}

export const fresh = (L) => ({ at: L.start, loot: false, alarms: 0, off: 0, hacked: '', turn: 0, over: null, guards: L.guards.map((b) => ({ at: b[0], leg: 0, call: -1 })) });
const has = (s, id) => s.hacked.includes(`${id} `);
export const live = (L, s) => new Set(L.power.filter(([b]) => !(s.off >> b & 1)).map(([, id]) => id));

export function controls(L, s, term) {
  const on = live(L, s); const seen = new Set([`term${term}`]); const q = [`term${term}`];
  for (const n of q) for (const [a, b] of L.net) { const m = a === n ? b : b === n ? a : null; if (m && !seen.has(m) && on.has(m) && !m.startsWith('term')) { seen.add(m); if (m.startsWith('hub')) q.push(m); } }
  return [...seen].filter((id) => /cam|lock/.test(id) && !has(s, id)).sort();
}
export function choices(L, s) {
  if (s.over) return [];
  const on = live(L, s); const out = [{ kind: 'wait' }];
  L.doors.forEach((d, i) => {
    const to = d.a === s.at ? d.b : d.b === s.at ? d.a : -1; if (to < 0) return;
    if (d.kind === 'lock') { const id = L.devices.find((x) => x.door === i).id; if (on.has(id) && !has(s, id)) return; }
    out.push({ kind: 'move', to });
  });
  const b = L.breakers.indexOf(s.at); if (b >= 0 && !(s.off >> b & 1)) out.push({ kind: 'cut', breaker: b });
  const t = L.terminals.indexOf(s.at); if (t >= 0) for (const id of controls(L, s, t)) out.push({ kind: 'hack', id });
  return out;
}
export function act(L, s, m) {
  const n = { ...s, turn: s.turn + 1, guards: s.guards.map((g) => ({ ...g })) };
  const call = (room) => { const d = hops(L, room, true); let best = null; for (const g of n.guards) if (best == null || d[g.at] < d[best.at]) best = g; if (best) best.call = room; };
  if (m.kind === 'move') n.at = m.to;
  if (m.kind === 'cut') { n.off |= 1 << m.breaker; call(L.breakers[m.breaker]); }
  if (m.kind === 'hack') n.hacked = `${[...n.hacked.trim().split(' ').filter(Boolean), m.id].sort().join(' ')} `;
  if (n.guards.some((g) => g.at === n.at)) { n.over = 'caught'; return n; }
  if (n.at === L.vault) n.loot = true;
  const cam = L.devices.find((d) => d.kind === 'cam' && d.room === n.at);
  if (cam && live(L, n).has(cam.id) && !has(n, cam.id)) { n.alarms++; call(n.at); if (n.alarms >= 3) { n.over = 'sealed'; return n; } }
  if (n.loot && n.at === L.start) { n.over = 'won'; return n; }
  n.guards.forEach((g, i) => {
    const beat = L.guards[i];
    if (g.call >= 0) g.at = nextHop(L, g.at, g.call); else if (g.at !== beat[g.leg]) g.at = nextHop(L, g.at, beat[g.leg]); else { g.leg = (g.leg + 1) % beat.length; g.at = beat[g.leg]; }
    if (g.at === g.call) g.call = -1;
    const b = L.breakers.indexOf(g.at); if (b >= 0) n.off &= ~(1 << b);
    if (g.at === n.at) n.over = 'caught';
  });
  return n;
}
const code = (s) => `${s.at}${s.loot ? 'L' : ''}|${s.off}|${s.hacked}|${s.guards.map((g) => `${g.at}.${g.leg}.${g.call}`)}`;
/** Fewest turns to get out with the loot without tripping a camera. null if impossible, undefined if too big. */
export function solve(L, from = fresh(L), { limit = 60000, ban = () => false } = {}) {
  const seen = new Set([code(from)]); let edge = [{ s: from }];
  while (edge.length) {
    const next = [];
    for (const n of edge) for (const m of choices(L, n.s)) {
      if (ban(m)) continue;
      const s = act(L, n.s, m); if (s.alarms > from.alarms || (s.over && s.over !== 'won')) continue;
      const k = { s, m, up: n };
      if (s.over === 'won') { const p = []; for (let x = k; x.m; x = x.up) p.unshift(x.m); return Object.assign(p, { seen: seen.size }); }
      const c = code(s); if (!seen.has(c)) { seen.add(c); next.push(k); }
    }
    if (seen.size > limit) return undefined;
    edge = next;
  }
  return null;
}
