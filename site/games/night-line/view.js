import { h, s, clear, board, tappable, sleep, plural } from '../../lib/ui.js';
import { NightLine, LEVELS, COPS, LINES, W, H } from './logic.js';

const INK = '#161616';
export function start(ctx) {
  let g; let level = ctx.save('level') ?? 0; let pick = null; let file = null; let opts = []; let fog = {}; let dead = false; let trail = null; let said = ''; let busy = false;
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, draw, { role: 'group', 'aria-label': 'City map' });

  function deal(l = level) {
    level = l; ctx.save('level', level); g = new NightLine(ctx.world(), { level, seed: ctx.newSeed() });
    pick = null; trail = null; file = g.rules.cops[0]; said = `Lift ${g.rules.need} parcels, then get to a harbour. Tap a ringed station.`; look();
  }
  function look() { opts = g.over ? [] : g.options(); fog = {}; for (const o of opts) fog[o.how] ??= g.forecast(o.how); refresh(); }
  const refresh = () => { paint(); panel(); };

  function draw(w, hh) {
    if (!g) return [];
    const wide = w > hh; const C = wide ? H : W; const R = wide ? W : H; const cx = (w - 8) / C; const cy = (hh - 8) / R; const k = Math.min(cx, cy) / 62;
    const P = (id) => { const x = id % W; const y = Math.floor(id / W); return wide ? [4 + (H - 1 - y + 0.5) * cx, 4 + (x + 0.5) * cy] : [4 + (x + 0.5) * cx, 4 + (y + 0.5) * cy]; };
    const st = g.map(); const ed = g.edges(); const me = g.me(); const cops = g.cops(); const maybe = new Set(g.maybe(file)); const can = new Map(); for (const o of opts) can.set(o.to, [...(can.get(o.to) ?? []), o.how]);
    const line = (a, b, off = 0) => { const [x1, y1] = P(a); const [x2, y2] = P(b); const d = Math.hypot(x2 - x1, y2 - y1) || 1; const nx = (-(y2 - y1) / d) * off; const ny = ((x2 - x1) / d) * off; return { x1: x1 + nx, y1: y1 + ny, x2: x2 + nx, y2: y2 + ny }; };
    const both = new Map(); for (const e of ed) { const key = [Math.min(e.a, e.b), Math.max(e.a, e.b)].join(); both.set(key, [...(both.get(key) ?? []), e]); }
    return [
      s('g', { fill: '#ffe45c' }, st.filter((n) => maybe.has(n.id)).map((n) => { const [x, y] = P(n.id); return s('circle', { cx: x, cy: y, r: 25 * k }); })),
      [...both.values()].map((es) => { const rail = es.filter((e) => e.y !== 'WALK'); return [
        es.some((e) => e.y === 'WALK') && s('line', { ...line(es[0].a, es[0].b), stroke: '#a9b1ad', 'stroke-width': 4 * k, 'stroke-dasharray': rail.length ? null : `${2 * k} ${6 * k}`, 'stroke-linecap': 'round' }),
        rail.map((e, i) => s('line', { ...line(e.a, e.b, (i - (rail.length - 1) / 2) * 9 * k), stroke: LINES[e.y].color, 'stroke-width': 8.5 * k, 'stroke-linecap': 'round' }))]; }),
      st.map((n) => {
        const [x, y] = P(n.id); const ways = can.get(n.id); const on = pick === n.id;
        return s('g', tappable(`Station ${n.id + 1}${n.box ? ', parcel here' : ''}${n.dock ? ', harbour' : ''}${n.id === me ? ', you are here' : ''}${maybe.has(n.id) ? ', suspected' : ''}`, () => tapped(n.id), { 'data-id': n.id }),
          s('circle', { cx: x, cy: y, r: 26 * k, fill: 'transparent' }),
          ways && s('circle', { cx: x, cy: y, r: (on ? 19 : 15) * k, fill: on ? INK : 'none', stroke: INK, 'stroke-width': 3 * k }),
          s('circle', { cx: x, cy: y, r: 9 * k, fill: '#fff', stroke: INK, 'stroke-width': 4 * k }),
          n.box && s('g', { transform: `translate(${x} ${y}) scale(${k})` }, s('path', { d: 'M-15-11h30v24h-30z', fill: '#c98b4b', stroke: INK, 'stroke-width': 3 }), s('path', { d: 'M-15-2h30M0-11v24', stroke: INK, 'stroke-width': 3 })),
          n.dock && s('g', { transform: `translate(${x} ${y}) scale(${k})` }, s('circle', { r: 17, fill: g.carried >= g.rules.need ? '#ffd500' : '#fff', stroke: INK, 'stroke-width': 3 }), s('path', { d: 'M0-7v17M-6-3h12M-9 3q1 7 9 7t9-7', fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }), s('circle', { cy: -9, r: 2.6, fill: 'none', stroke: INK, 'stroke-width': 2.4 })));
      }),
      trail && s('g', { 'pointer-events': 'none' }, trail.map((m) => s('line', { ...line(m.from, m.to), stroke: COPS[m.cop].color, 'stroke-width': 5 * k, 'stroke-dasharray': `${3 * k} ${8 * k}`, 'stroke-linecap': 'round' }))),
      cops.map((c) => { const [x, y] = P(c.at); return s('g', { transform: `translate(${x} ${y}) scale(${k})`, 'pointer-events': 'none' }, s('path', { d: 'M-15 17q0-15 15-15t15 15z', fill: COPS[c.id].color, stroke: '#fff', 'stroke-width': 2.5 }), s('circle', { cy: -6, r: 9, fill: '#f0c9a6', stroke: '#fff', 'stroke-width': 2 }), s('path', { d: 'M-15-8h30M-9-9q0-10 9-10t9 10z', fill: COPS[c.id].color, stroke: COPS[c.id].color, 'stroke-width': 4, 'stroke-linejoin': 'round' })); }),
      (() => { const [x, y] = P(me); return s('g', { transform: `translate(${x} ${y - 3 * k}) scale(${k})`, 'pointer-events': 'none' }, s('path', { d: 'M-15 19q0-19 15-19t15 19z', fill: '#ffd500', stroke: INK, 'stroke-width': 3 }), s('circle', { cy: -7, r: 11, fill: '#ffd500', stroke: INK, 'stroke-width': 3 }), s('path', { d: 'M-11-8h22v5h-22z', fill: INK })); })(),
    ];
  }

  function tapped(id) {
    if (g.over || busy) return;
    const ways = opts.filter((o) => o.to === id);
    if (!ways.length) { pick = null; refresh(); return; }
    if (pick === id) { go(ways.sort((a, b) => fog[b.how] - fog[a.how])[0]); return; }
    pick = id; refresh();
  }
  async function go(o) {
    const out = g.go(o.to, o.how); if (!out) return;
    pick = null; trail = null; busy = true; opts = [];
    if (out.box) said = `Parcel ${g.carried} of ${g.rules.need}. Its alarm tells everyone where you are.`;
    else if (!g.over) { const c = out.counts; said = out.jammed ? `Radio jammed. ${Object.entries(c).map(([n, v]) => `${COPS[n].name} says ${v}`).join(', ')}.` : `They compared files. You could be in ${plural(Object.values(c)[0], 'place')}.`; }
    refresh(); await sleep(260); if (dead) return;
    trail = out.moves ?? null; busy = false;
    if (g.over) { refresh(); finish(); } else look();
  }

  function panel() {
    const ways = opts.filter((o) => o.to === pick); const n = g.rules;
    clear(side,
      h('div', { class: 'meters' }, h('span', {}, 'Turn ', h('b', {}, `${Math.min(g.turn, n.turns)} of ${n.turns}`)), h('span', {}, 'Parcels ', h('b', {}, `${g.carried} of ${n.need}`)), h('span', {}, 'Rides ', h('b', {}, g.rides))),
      h('div', { class: 'nl-cops' }, n.cops.map((c) => h('button', { style: { '--c': COPS[c].color }, 'aria-pressed': String(file === c), 'data-act': `file-${c}`, onclick: () => { file = c; refresh(); } }, h('span', {}, h('i'), COPS[c].name), h('b', {}, plural(g.maybe(c).length, 'place'))))),
      ways.length ? h('div', { class: 'nl-ways' }, ways.map((o) => h('button', { class: 'btn main nl-way', style: { '--c': LINES[o.how].color }, 'data-act': `go-${o.how}`, onclick: () => go(o) }, h('i'), LINES[o.how].name, h('span', {}, `they would suspect ${fog[o.how]}`)))) : h('p', {}, said),
      h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-act': 'jam', disabled: g.jammed || !g.jams || !!g.over, onclick: () => { if (g.jam()) { said = 'Their radio is out for one move. They cannot compare files.'; look(); } } }, g.jammed ? 'Radio jammed' : `Jam the radio (${g.jams})`)));
  }

  async function finish() {
    const won = g.over === 'won'; const sc = g.score(); if (sc > (ctx.best() ?? 0)) ctx.best(sc); const more = won && level < LEVELS.length - 1;
    const a = await ctx.dialog({ title: { won: 'Out with the tide', caught: `${COPS[g.by]?.name ?? 'They'} found you`, late: 'The last boat has gone' }[g.over], body: h('p', {}, won ? `Turn ${g.turn}, score ${sc}. ${plural(g.w.total.crossings, 'list')} went from one case file to another over the radio.` : 'Each detective can read one kind of ticket. Ride a line while the radio is jammed, and the others learn almost nothing.'),
      actions: [more ? { id: 'next', label: `Next: ${LEVELS[level + 1].name}`, main: true } : { id: 'again', label: 'New city', main: true }, ...(more ? [{ id: 'again', label: 'New city' }] : level > 0 ? [{ id: 'first', label: 'Back to level 1' }] : [])] });
    if (!dead) deal(a === 'next' ? level + 1 : a === 'first' ? 0 : level);
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal, look };
}
