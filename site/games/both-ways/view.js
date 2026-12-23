import { h, s, clear, board, tappable, sleep, calm } from '../../lib/ui.js';
import { BothWays, LEVELS, HUES } from './logic.js';
import { compile, solve } from './solver.js';

const INK = '#131313';
const KEYS = { red: 'round key', blue: 'square key', gem: 'gem' };
// Each lever has a shape, and so does every door it moves.
const mark = (n, r, attrs) => [() => s('circle', { r, ...attrs }), () => s('path', { d: `M0 ${-r * 1.15}L${r * 1.1} ${r * 0.85}H${-r * 1.1}z`, ...attrs }), () => s('rect', { x: -r * 0.9, y: -r * 0.9, width: r * 1.8, height: r * 1.8, ...attrs })][n]();
const gem = (k, fill = '#fff') => s('path', { d: `M0 ${-11 * k}L${9 * k} 0 0 ${11 * k} ${-9 * k} 0z`, fill, stroke: INK, 'stroke-width': 2.5 * k, 'stroke-linejoin': 'round' });
const head = (lock, r, attrs) => (lock === 'red' ? s('circle', { r, ...attrs }) : s('rect', { x: -r, y: -r, width: r * 2, height: r * 2, ...attrs }));
const key = (lock, k) => s('g', { transform: `scale(${k})` }, head(lock, 6.5, { cx: 0, cy: 0, fill: 'none', stroke: INK, 'stroke-width': 4.5, transform: 'translate(-6 0)' }), s('path', { d: 'M1 0h15M10 0v6M15 0v6', stroke: INK, 'stroke-width': 4, fill: 'none' }));

export function start(ctx) {
  let g; let level = Math.min(ctx.save('level') ?? 0, LEVELS.length - 1); let marks = []; let dead = false; let glow = null; let busy = false;
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, (w, hh) => (g ? world(g.me().now, w, hh, { big: true }) : []), { role: 'group', 'aria-label': 'Rooms' });

  /** Draws one timeline from its own database. Used for the board and for every thumbnail. */
  function world(n, w, hh, { big } = {}) {
    const v = g.view(n); const me = g.me(); const { L } = g; const wide = w > hh * 1.05 && L.h > L.w;
    const cols = wide ? L.h : L.w; const rows = wide ? L.w : L.h;
    const cell = Math.min(w / cols, hh / rows); const ox = (w - cell * cols) / 2; const oy = (hh - cell * rows) / 2; const k = cell / 100; const half = cell * 0.36;
    const at = (id) => { const r = v.rooms[id]; const [x, y] = wide ? [r.y, L.w - 1 - r.x] : [r.x, r.y]; return [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell]; };
    const hue = HUES[n].color; const shade = `color-mix(in srgb, ${hue}, ${INK} 34%)`; const lit = `color-mix(in srgb, ${hue}, #fff 34%)`;
    const reach = big ? new Set(g.reach()) : new Set(); const odd = big ? null : new Set(g.diff(n));
    const ring = (id) => odd?.has(id) && s('circle', { r: 21 * k, fill: 'none', stroke: '#fff', 'stroke-width': 5 * k });
    return [
      v.doors.map((d) => { const [x1, y1] = at(d.a); const [x2, y2] = at(d.b); const flat = Math.abs(y1 - y2) < 1; const cx = (x1 + x2) / 2; const cy = (y1 + y2) / 2; const t = cell * 0.17;
        const to = d.way == null ? 0 : (() => { const [a, b] = d.way === d.b ? [at(d.a), at(d.b)] : [at(d.b), at(d.a)]; return Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3; })();
        return s('g', {},
          s('rect', { x: flat ? cx - cell * 0.16 : cx - t, y: flat ? cy - t : cy - cell * 0.16, width: flat ? cell * 0.32 : t * 2, height: flat ? t * 2 : cell * 0.32, fill: d.open ? shade : `color-mix(in srgb, ${hue}, ${INK} 12%)` }),
          !d.open && s('rect', { x: flat ? cx - 6 * k : cx - t - 4 * k, y: flat ? cy - t - 4 * k : cy - 6 * k, width: flat ? 12 * k : t * 2 + 8 * k, height: flat ? t * 2 + 8 * k : 12 * k, rx: 3 * k, fill: INK }),
          s('g', { transform: `translate(${cx} ${cy})` },
            d.way != null && s('path', { d: `M${-10 * k} ${-9 * k}L0 0 ${-10 * k} ${9 * k}M${1 * k} ${-9 * k}L${11 * k} 0 ${1 * k} ${9 * k}`, fill: 'none', stroke: '#fff', 'stroke-width': 4.5 * k, transform: `rotate(${to})` }),
            d.lock && !d.open && [s('circle', { r: 13 * k, fill: INK }), head(d.lock, 5 * k, { fill: hue })],
            d.levers.length > 0 && [s('circle', { r: 13 * k, fill: d.open ? shade : INK }), mark(d.levers[0], 6.5 * k, { fill: d.open ? 'none' : '#fff', stroke: '#fff', 'stroke-width': 2.5 * k })],
            ring(`d${d.n}`))); }),
      v.rooms.map((r) => { const [x, y] = at(r.id); const can = big && (reach.has(r.id) || r.id === me.at);
        const body = [s('rect', { class: 'bw-room', x: x - half, y: y - half, width: half * 2, height: half * 2, rx: 13 * k, fill: can ? lit : shade, ...(glow === r.id ? { stroke: '#fff', 'stroke-width': 5 * k } : {}) }),
          r.exit && [s('circle', { cx: x, cy: y, r: 25 * k, fill: 'none', stroke: can ? INK : '#fff', 'stroke-width': 5 * k }), Array.from({ length: L.need }, (_, i) => { const a = -1.57 + (i / L.need) * 6.283; const have = me.bag.filter((b) => b === 'gem').length > i; return s('g', { transform: `translate(${x + (L.need > 1 ? 12 * k * Math.cos(a) : 0)} ${y + (L.need > 1 ? 12 * k * Math.sin(a) : 0)}) scale(.62)` }, gem(k, have ? '#fff' : 'none')); })]];
        return big ? s('g', tappable(`Room ${r.id + 1}${r.exit ? ', the exit' : ''}${r.id === me.at ? ', you are here' : ''}`, () => go(r.id), { 'data-id': r.id }), body) : body; }),
      v.levers.map((l) => { const [x, y] = at(l.at); const d = l.down ? 1 : -1;
        return s('g', { transform: `translate(${x - 15 * k} ${y + 12 * k})`, 'pointer-events': 'none' }, s('path', { d: `M0 0L${d * 11 * k} ${-20 * k}`, stroke: INK, 'stroke-width': 5 * k, 'stroke-linecap': 'round' }), s('rect', { x: -12 * k, y: -3 * k, width: 24 * k, height: 10 * k, rx: 3 * k, fill: INK }), s('g', { transform: `translate(${d * 12 * k} ${-22 * k})` }, mark(l.n, 7.5 * k, { fill: '#fff', stroke: INK, 'stroke-width': 2.5 * k }))); }),
      v.items.map((i) => { const [x, y] = at(i.at); return s('g', { transform: `translate(${x + 15 * k} ${y + 12 * k})`, 'pointer-events': 'none' }, i.kind === 'gem' ? gem(1.25 * k) : key(i.kind, 1.05 * k), ring(`i${i.n}`)); }),
      (() => { const [x, y] = at(me.at); const o = big ? 1 : 0.55; return s('g', { transform: `translate(${x} ${y - 8 * k}) scale(${k})`, opacity: o, 'pointer-events': 'none' }, s('path', { d: 'M-13 20v-21a13 13 0 0 1 26 0v21z', fill: '#fff', stroke: INK, 'stroke-width': 3 }), s('circle', { cx: -4, cy: -2, r: 2.4, fill: INK }), s('circle', { cx: 5, cy: -2, r: 2.4, fill: INK })); })(),
    ];
  }

  function refresh() {
    const me = g.me(); const v = g.view(me.now);
    ctx.shell.style.setProperty('--hue', HUES[me.now].color);
    paint();
    const lever = v.levers.find((l) => l.at === me.at); const item = v.items.find((i) => i.at === me.at); const left = g.L.slots - g.lines.length;
    clear(side,
      h('div', { class: 'meters' }, h('span', {}, h('b', {}, `${level + 1}. ${g.L.name}`)), h('span', { class: 'bw-bag', 'aria-label': `You carry ${me.bag.map((b) => KEYS[b]).join(', ') || 'nothing'}` }, me.bag.length ? me.bag.map((b) => s('svg', { viewBox: '-17 -17 34 34' }, s('circle', { r: 16, fill: '#8d8d8d' }), s('g', { transform: 'translate(0 0)' }, b === 'gem' ? gem(1) : key(b, 0.8)))) : h('span', { class: 'quiet' }, 'Empty hands'))),
      h('div', { class: 'bw-lines' },
        g.lines.map((_, n) => h('button', { style: { '--c': HUES[n].color }, 'data-act': `line-${n}`, 'aria-current': String(n === me.now), 'aria-label': `${HUES[n].name} timeline${n === me.now ? ', you are in it' : ''}`, onclick: () => n !== me.now && doing(() => g.shift(n)) },
          s('svg', { viewBox: `0 0 ${g.L.w * 40} ${g.L.h * 34}` }, world(n, g.L.w * 40, g.L.h * 34)))),
        left > 0 && h('button', { class: 'bw-slot', 'data-act': 'fork', disabled: !!g.over, onclick: () => doing(() => g.fork()) }, 'Split time here')),
      h('div', { class: 'acts' },
        lever && h('button', { class: 'btn main', 'data-act': 'flip', onclick: () => doing(() => g.flip(lever.n)) }, 'Pull the lever'),
        item && h('button', { class: 'btn main', 'data-act': 'take', onclick: () => doing(() => g.take(item.n)) }, `Take the ${KEYS[item.kind]}`)),
      h('div', { class: 'acts' },
        h('button', { class: 'btn', 'data-act': 'undo', disabled: !marks.length, onclick: undo }, 'Undo'),
        h('button', { class: 'btn', 'data-act': 'hint', onclick: hint }, 'Hint'),
        h('button', { class: 'btn', 'data-act': 'levels', onclick: levels }, 'Levels')));
  }

  function doing(fn) {
    if (g.over || busy) return; const n = g.past.length; glow = null;
    fn(); if (g.past.length > n) marks.push(n);
    refresh(); if (g.over) finish();
  }
  async function go(id) {
    if (g.over || busy) return; const n = g.past.length; const from = g.me().at; glow = null;
    if (id === from) return;
    const out = g.go(id);
    if (out.kind === 'blocked') { const d = out.door; ctx.toast(!d ? 'No open way there from here.' : d.lock && !d.open ? `That door needs a ${KEYS[d.lock]}.` : d.open ? 'That door only opens the other way.' : 'That door is shut. A lever with the same shape moves it.'); return; }
    marks.push(n);
    if (out.path && !calm()) { // walk it on screen; the databases are already there
      busy = true; const real = g.me.bind(g); const goal = real();
      for (const at of out.path.slice(1, -1)) { g.me = () => ({ ...goal, at }); paint(); await sleep(90); if (dead) return; }
      g.me = real; busy = false;
    }
    refresh(); if (g.over) finish();
  }

  function deal(l = level, replay = []) {
    level = l; ctx.save('level', level); glow = null;
    g = new BothWays(ctx.world(), { level });
    for (const m of replay) g.act(m);
    if (!replay.length) marks = [];
    refresh();
  }
  function undo() { if (busy || g.over) return; const n = marks.pop(); const m = [...marks]; deal(level, g.past.slice(0, n)); marks = m; refresh(); }
  function hint() {
    const path = solve(compile(g.L), g.state(), 250000);
    if (path === null) { ctx.toast('There is no way out from here. Undo a step or two.', 'bad'); return; }
    const m = path?.[0]; if (!m) return;
    const i = path.findIndex((x) => x.kind !== 'walk' && x.kind !== 'unlock');
    if (m.kind === 'walk' || m.kind === 'unlock') { glow = (i < 0 ? path.at(-1) : path[i - 1]).to; paint(); ctx.toast(i < 0 ? 'Walk to the exit.' : 'Head for the outlined room.'); } else ctx.toast({ flip: 'Pull the lever here.', take: `Take the ${KEYS[g.L.items[m.item]?.kind]}.`, fork: 'This is the moment to split.', shift: `Step into the ${HUES[m.line]?.name.toLowerCase()} timeline.` }[m.kind]);
  }
  async function levels() {
    const done = ctx.save('done') ?? 0;
    const a = await ctx.dialog({ title: 'Levels', body: h('p', {}, 'Every one of these needs more than one timeline.'), actions: LEVELS.map((L, i) => ({ id: String(i), label: `${i + 1}. ${L.name}`, main: i === Math.min(done, LEVELS.length - 1) })) });
    if (a != null && !dead) deal(Number(a));
  }
  async function finish() {
    const n = g.past.length; const last = level === LEVELS.length - 1;
    ctx.save('done', Math.max(ctx.save('done') ?? 0, level + 1)); if ((ctx.best() ?? 0) < level + 1) ctx.best(level + 1);
    await sleep(300); if (dead) return;
    const a = await ctx.dialog({ title: last ? 'All eight solved' : 'Out', body: h('p', {}, `You took ${n} steps. The shortest way is ${g.L.par}. You leave ${g.lines.length} different worlds behind.`), actions: [last ? { id: 'levels', label: 'Pick a level', main: true } : { id: 'next', label: `Next: ${LEVELS[level + 1].name}`, main: true }, { id: 'again', label: 'Play it again' }] });
    if (dead) return;
    if (a === 'levels') { deal(); levels(); } else deal(a === 'next' ? level + 1 : level);
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal, undo };
}
