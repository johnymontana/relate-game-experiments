// A plain breadth-first solver for Both Ways. It shares no code with the databases, so the tests can use
// it to check them, and the Hint button can use it to find the next step from wherever you are.
//
// level = { w, h, start, exit, need, slots, doors: [{a, b, open, lock?, way?}], levers: [{at, flips}], items: [{at, kind}] }
// kind is 'gem', 'red' or 'blue'. A lock takes one key of its colour. way is the only room a door lets you into.
const KIND = { gem: 0, red: 1, blue: 2 };

export function compile(L) {
  const D = L.doors.length;
  const near = Array.from({ length: L.w * L.h }, () => []);
  L.doors.forEach((d, i) => { near[d.a].push([i, d.b]); near[d.b].push([i, d.a]); });
  return {
    ...L, D, near,
    masks: L.levers.map((v) => v.flips.reduce((m, i) => m | (1 << i), 0)),
    first: L.doors.reduce((m, d, i) => m | (d.open ? 1 << i : 0), 0) | (((1 << L.items.length) - 1) << D),
  };
}

export const begin = (C) => ({ at: C.start, bag: [0, 0, 0], now: 0, lines: [C.first] });

export function moves(C, s) {
  const out = []; const t = s.lines[s.now];
  for (const [i, to] of C.near[s.at]) {
    const d = C.doors[i];
    if (d.way != null && d.way !== to) continue;
    if (t >> i & 1) out.push({ kind: 'walk', to });
    else if (d.lock && s.bag[KIND[d.lock]] > 0) out.push({ kind: 'unlock', door: i, to });
  }
  C.levers.forEach((v, i) => { if (v.at === s.at) out.push({ kind: 'flip', lever: i }); });
  C.items.forEach((it, i) => { if (it.at === s.at && t >> (C.D + i) & 1) out.push({ kind: 'take', item: i }); });
  if (s.lines.length < C.slots) out.push({ kind: 'fork' });
  s.lines.forEach((_, i) => { if (i !== s.now) out.push({ kind: 'shift', line: i }); });
  return out;
}

export function step(C, s, m) {
  const n = { at: s.at, bag: [...s.bag], now: s.now, lines: [...s.lines] };
  if (m.kind === 'walk') n.at = m.to;
  if (m.kind === 'unlock') { n.bag[KIND[C.doors[m.door].lock]]--; n.lines[n.now] |= 1 << m.door; }
  if (m.kind === 'flip') n.lines[n.now] ^= C.masks[m.lever];
  if (m.kind === 'take') { n.bag[KIND[C.items[m.item].kind]]++; n.lines[n.now] &= ~(1 << (C.D + m.item)); }
  if (m.kind === 'fork') n.lines.push(n.lines[n.now]);
  if (m.kind === 'shift') n.now = m.line;
  return n;
}

const code = (s) => `${s.at}|${s.bag}|${s.lines[s.now]}|${s.lines.filter((_, i) => i !== s.now).sort((a, b) => a - b)}`;
export const won = (C, s) => s.at === C.exit && s.bag[0] >= C.need;

/** Shortest list of moves to the exit, or null. Gives up (undefined) past the limit. */
export function solve(C, from = begin(C), limit = 400000) {
  const seen = new Set([code(from)]); let edge = [{ s: from, m: null, up: null }];
  while (edge.length) {
    const next = [];
    for (const n of edge) {
      if (won(C, n.s)) { const path = []; for (let k = n; k.m; k = k.up) path.unshift(k.m); return Object.assign(path, { seen: seen.size }); }
      for (const m of moves(C, n.s)) {
        const s = step(C, n.s, m); const c = code(s);
        if (!seen.has(c)) { seen.add(c); next.push({ s, m, up: n }); }
      }
    }
    if (seen.size > limit) return undefined;
    edge = next;
  }
  return null;
}
