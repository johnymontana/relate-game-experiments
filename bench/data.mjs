// The worlds every store is given. Same seed, same worlds, same questions.
import { rng } from '../site/lib/rng.js';

export const SIDE = 40;
export function worlds() {
  const r = rng(20261223); const n = SIDE * SIDE;
  const rooms = Array.from({ length: n }, (_, id) => ({ id, kind: r.pick(['hall', 'cell', 'crypt']), owner: r.chance(0.68) ? 'red' : 'blue', blocked: r.chance(0.22) }));
  for (const i of [0, n - 1]) rooms[i].blocked = false; rooms[0].owner = 'red';
  const doors = []; for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const i = y * SIDE + x; if (x + 1 < SIDE) doors.push([i, i + 1]); if (y + 1 < SIDE) doors.push([i, i + SIDE]); }
  const beasts = []; const GEN = 9; const PER = 40; for (let g = 0; g < GEN; g++) for (let i = 0; i < PER; i++) { const id = g * PER + i; beasts.push({ id, dam: g ? (g - 1) * PER + r.int(0, PER - 1) : null, sire: g ? (g - 1) * PER + r.int(0, PER - 1) : null }); if (g && beasts[id].dam === beasts[id].sire) beasts[id].sire = (g - 1) * PER + ((beasts[id].dam + 1) % PER); }
  const P = 400; const people = Array.from({ length: P }, (_, id) => ({ id })); const pair = (k) => { const s = new Set(); while (s.size < k) { const a = r.int(0, P - 1); const b = r.int(0, P - 1); if (a !== b) s.add(a < b ? `${a},${b}` : `${b},${a}`); } return [...s].map((x) => x.split(',').map(Number)); };
  const friends = pair(1400); const rivals = pair(700).map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]));
  const G = 60; const groups = Array.from({ length: G }, (_, id) => ({ id, parent: id ? r.int(Math.max(0, id - 14), id - 1) : null })); const member = people.map((p) => [p.id, r.int(0, G - 1)]); const D = 200; const opens = []; for (let d = 0; d < D; d++) for (const g of new Set([r.int(0, G - 1), r.int(0, G - 1)])) opens.push([g, d]);
  const mind = (k) => { const q = rng(k + 1); return { facts: Array.from({ length: 50 }, (_, id) => ({ id, text: `fact ${q.int(0, 999)}` })), from: Array.from({ length: 49 }, (_, i) => [i + 1, q.int(0, i)]) }; };
  return { rooms, doors, beasts, people, friends, rivals, groups, member, doorCount: D, opens, mind };
}
/** Inputs for the i-th repetition of each question. Every store gets the same ones. */
export const ask = {
  read: (i) => [(i * 733) % 1600], write: (i) => [(i * 733) % 1600, i % 2 ? 'red' : 'blue'], near: (i) => [(i * 733) % 1600], route: (i) => [(i * 7) % 40, 1599 - ((i * 13) % 40)], safe: (i) => [0, 1599 - 40 * (i % 2 ? 1 : 0)], reach: (i) => [(i * 733) % 1600], supply: () => [0],
  kin: (i) => [320 + (i % 40), 320 + ((i * 7 + 3) % 40)], access: (i) => [(i * 37) % 200], plot: (i) => [(i * 91) % 400], fork: (i) => [i], recall: (i) => [i % 100, 49 - (i % 9)],
};
Object.assign(ask, { routeTuned: ask.route, safeTuned: ask.safe, supplyTuned: ask.supply });
export const WHAT = {
  minds: 'Open 100 separate stores and give each one 50 facts', recall: 'Ask one of those 100 where a fact came from, back to the source', load: 'Load a map: 1,600 rooms, 3,120 doors', read: 'Read one room', write: 'Change one room', near: 'Rooms next door', route: 'Shortest way across the whole map', safe: 'Shortest way that avoids blocked rooms', reach: 'How many rooms are within 5 steps', supply: 'How many rooms are still connected to the capital through your own land', kin: 'Common ancestors of two animals, 5 generations back', access: 'Who can open this door, through nested groups', plot: 'Friends and their friends who share a rival', fork: 'Copy the whole map and change one room in the copy',
};
