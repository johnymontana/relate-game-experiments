import { h, s, clear, board, tappable, plural, sleep, calm } from '../../lib/ui.js';
import { rng, hash } from '../../lib/rng.js';
import { Rulebound, FLOORS } from './logic.js';
import { BEAST, ITEM, stairs, ruleArt } from './art.js';

export function start(ctx) {
  let g; let card = null; let spots = []; let dead = false; let busy = false; let ended = false;
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, draw, { role: 'group', 'aria-label': 'The floor as you remember it' });
  const refresh = () => { paint(); panel(); };
  function deal() { g = new Rulebound(ctx.world(), { seed: ctx.newSeed() }); card = null; spots = []; busy = false; ended = false; refresh(); }

  function draw(w, hh) {
    if (!g) return [];
    const [nx, ny] = g.size; const wide = Math.min(w / ny, hh / nx) > Math.min(w / nx, hh / ny); const [cols, rows] = wide ? [ny, nx] : [nx, ny]; const cw = w / cols; const ch = hh / rows; const size = Math.min(cw * 0.74, ch * 0.74, 124); const k = size / 78;
    const rooms = g.map(); const at = g.at(); const near = new Map(g.next().map((n) => [n.id, n.y])); const pos = Object.fromEntries(rooms.map((r) => [r.id, wide ? [(ny - r.y - 0.5) * cw, (r.x + 0.5) * ch] : [(r.x + 0.5) * cw, (r.y + 0.5) * ch]])); const cell = Object.fromEntries(rooms.map((r) => [r.id, [r.x, r.y]]));
    const all = Object.values(pos);
    const road = (e) => { const [x1, y1] = pos[e.a]; const [x2, y2] = pos[e.b]; const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2; const L = Math.hypot(x2 - x1, y2 - y1); const d = Math.abs(cell[e.a][0] - cell[e.b][0]) + Math.abs(cell[e.a][1] - cell[e.b][1]); // bow long passages around whatever stands between
      const hit = (cx, cy) => all.reduce((n, [px, py]) => { if ((px === x1 && py === y1) || (px === x2 && py === y2)) return n; let m = 1e9; for (let t = 0.15; t < 0.9; t += 0.1) m = Math.min(m, Math.hypot((1 - t) ** 2 * x1 + 2 * t * (1 - t) * cx + t * t * x2 - px, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * cy + t * t * y2 - py)); return n + (m < size * 0.62 ? 1 : 0); }, 0);
      let best = [mx, my]; if (d > 1) { let v = 1e9; for (const b of [0, 0.32, -0.32, 0.6, -0.6, 0.95, -0.95]) { const cx = mx + ((y1 - y2) / L) * L * b; const cy = my + ((x2 - x1) / L) * L * b; const c = hit(cx, cy) * 10 + Math.abs(b) + (cx < 4 || cx > w - 4 || cy < 4 || cy > hh - 4 ? 4 : 0); if (c < v) { v = c; best = [cx, cy]; } } }
      return { d: `M${x1} ${y1}Q${best} ${x2} ${y2}`, m: [(x1 + 2 * best[0] + x2) / 4, (y1 + 2 * best[1] + y2) / 4] }; };
    const ways = g.ways().map((e) => ({ ...e, ...road(e) }));
    return [
      s('g', { fill: '#1c1917' }, Array.from({ length: 40 }, (_, i) => { const r = rng(i * 77 + g.floor); return s('rect', { x: r.next() * w, y: r.next() * hh, width: 18 + r.next() * 30, height: 9 + r.next() * 9, rx: 3 }); })),
      ways.map((e) => s('path', { d: e.d, fill: 'none', stroke: '#0e0b0a', 'stroke-width': size * 0.36 })), ways.map((e) => s('path', { d: e.d, fill: 'none', stroke: '#6b5b4e', 'stroke-width': size * 0.26 })),
      ways.filter((e) => e.y === 'GATE').map((e) => s('g', { transform: `translate(${e.m}) scale(${k})` }, s('rect', { x: -15, y: -15, width: 30, height: 30, rx: 4, fill: '#8a4b22', stroke: '#120d0b', 'stroke-width': 2.4 }), s('path', { d: 'M-15-6H15M-15 6H15', stroke: '#4c2710', 'stroke-width': 3 }), s('circle', { cy: -1, r: 4, fill: '#120d0b' }), s('path', { d: 'M-2 0L-3 8H3L2 0z', fill: '#120d0b' }))),
      rooms.map((r) => {
        const [x, y] = pos[r.id]; const here = r.id === at; const stale = r.seen < g.turn; const glow = spots.includes(r.id); const step = !card && near.has(r.id); const R = rng(hash(r.id)); const j = () => (R.next() - 0.5) * 7; const a = 37; const d = `M${-a + j()} ${-a + j()}L${j()} ${-a - 2}L${a + j()} ${-a + j()}L${a + 1} ${j()}L${a + j()} ${a + j()}L${j()} ${a + 1}L${-a + j()} ${a + j()}L${-a - 1} ${j()}z`;
        const beasts = r.things.filter((t) => t.kind === 'monster'); const loot = r.things.filter((t) => t.kind !== 'monster');
        const label = `${here ? 'You are here. ' : ''}${r.stairs ? 'Stairs down. ' : ''}${beasts.map((t) => `${t.name} ${t.n}${t.hunts ? ', hunting' : ''}`).join(', ')} ${loot.map((t) => t.kind).join(', ')}${!r.things.length && !r.stairs ? (r.walked ? 'Empty room' : 'Room') : ''}${stale ? ', as you remember it' : ''}${near.get(r.id) === 'GATE' ? ', behind a locked gate' : ''}`;
        return s('g', { ...tappable(label, () => tapRoom(r.id), { 'data-id': r.id }), transform: `translate(${x} ${y}) scale(${k})` },
          s('path', { d, fill: here ? '#d9b27c' : stale ? '#5b5048' : r.walked ? '#a08a70' : '#8a7862', stroke: glow ? '#ff9d3c' : step ? '#f2e6d0' : '#0e0b0a', 'stroke-width': glow ? 7 : step ? 4 : 3, 'stroke-linejoin': 'round', class: glow ? 'rb-glow' : '' }),
          s('g', { stroke: '#0003', 'stroke-width': 1.6, fill: 'none' }, s('path', { d: 'M-30-12H28M-28 12H30M-8-34V-12M12-12V12M-14 12V34' })),
          r.stairs && s('g', { transform: 'translate(0 2) scale(1.25)' }, stairs()),
          loot.map((t, i) => s('g', { transform: `translate(${(i - (loot.length - 1) / 2) * 22 + (beasts.length || here ? 14 : 0)} ${beasts.length || here ? 19 : 0}) scale(${beasts.length || here ? 0.85 : 1.25})`, opacity: stale ? 0.75 : 1 }, ITEM[t.kind]())),
          beasts.map((t, i) => s('g', { transform: `translate(${(i - (beasts.length - 1) / 2) * 30 - (beasts.length === 1 ? 4 : 0)} -6)`, opacity: stale ? 0.65 : 1 }, s('g', { transform: 'scale(1.3)' }, BEAST[t.name](t.hunts)), s('circle', { cx: 18, cy: -17, r: 11, fill: '#120d0b' }), s('text', { class: 'rb-t', x: 18, y: -11, fill: t.n - g.blade > 0 ? '#ff8b6b' : '#a9d67b' }, Math.max(0, t.n - g.blade)))),
          here && s('g', { transform: 'translate(0 -2)' }, s('path', { d: 'M-12 24Q-14-2 0-4 14-2 12 24z', fill: '#2f6f8f', stroke: '#120d0b', 'stroke-width': 2.4 }), s('circle', { cy: -11, r: 10, fill: '#f0c49a', stroke: '#120d0b', 'stroke-width': 2.4 }), s('path', { d: 'M-11-11Q-10-24 0-24 10-24 11-11 0-17-11-11z', fill: '#2f6f8f', stroke: '#120d0b', 'stroke-width': 2.4 }), s('path', { d: 'M15 20V0', stroke: '#6b4524', 'stroke-width': 4 }), s('path', { d: 'M15 2q-8-7 0-17 8 10 0 17z', fill: '#ffb03a', stroke: '#120d0b', 'stroke-width': 1.6 })));
      }),
    ];
  }

  function panel() {
    clear(side, h('div', { class: 'meters' }, h('span', { 'aria-label': `Health ${g.hp} of ${g.max}` }, 'Health ', h('b', {}, g.hp), h('span', { class: 'rb-hp' }, Array.from({ length: g.max }, (_, i) => h('i', { class: i < g.hp ? 'on' : '' })))), h('span', {}, 'Floor ', h('b', {}, `${g.floor} of ${FLOORS}`)), h('span', {}, 'Gold ', h('b', {}, g.gold)), h('span', {}, 'Blade ', h('b', {}, g.blade)), h('span', {}, 'Keys ', h('b', {}, g.keys))),
      h('p', { class: 'rb-log' }, card ? (spots.length ? `${g.rules[card].text} Tap a glowing room.` : `${g.rules[card].text} Nothing in reach fits that picture right now.`) : g.log.join(' ') || 'Quiet.'),
      g.hand.length ? h('div', { class: 'rb-hand' }, g.hand.map((c, i) => h('button', { class: 'rb-card', 'data-act': `card-${i}`, 'aria-pressed': String(card === c), 'aria-label': `${g.rules[c].card}. ${g.rules[c].text}`, onclick: () => pickCard(c) }, ruleArt(g.rules[c]), h('b', {}, g.rules[c].card)))) : h('p', { class: 'quiet' }, 'No rules in hand. Treasure rooms hold scrolls.'));
  }
  function pickCard(c) { if (busy || g.over) return; card = card === c ? null : c; spots = card ? g.targets(card) : []; refresh(); }
  async function tapRoom(id) {
    if (busy || g.over) return;
    if (card) { if (spots.includes(id)) { g.play(card, id); card = null; spots = []; refresh(); if (g.over) finish(); } else { card = null; spots = []; refresh(); } return; }
    const at = g.at(); if (id === at) return;
    if (g.next().some((n) => n.id === id)) return void after(g.step(id));
    const p = g.path(id); if (!p) { ctx.toast('You know of no clear way there.'); return; }
    busy = true; for (const to of p.slice(1)) { const hp = g.hp; const f = g.floor; const out = g.step(to); refresh(); if (!out?.ok || g.over || g.hp < hp || g.floor !== f) break; await sleep(150); if (dead) return; } busy = false; if (g.over) finish();
  }
  function after(out) { if (out?.locked) ctx.toast('Locked. You need a key.'); refresh(); if (g.over) finish(); }
  async function finish() {
    if (ended) return; ended = true; const sc = g.score(); const out = g.over === 'out'; if (sc > (ctx.best() ?? 0)) ctx.best(sc); await sleep(calm() ? 0 : 350); if (dead) return;
    await ctx.dialog({ title: out ? 'Daylight' : `The ${g.by.toLowerCase()} was one too many`, body: h('p', {}, `${out ? 'All four floors behind you' : `You reached floor ${g.floor}`}, with ${plural(g.gold, 'piece', 'pieces')} of gold. That is ${sc} points.`), actions: [{ id: 'again', label: 'Go again', main: true }] }); if (!dead) deal();
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal, refresh };
}
