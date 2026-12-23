import { h, s, clear, board, tappable, plural, sleep } from '../../lib/ui.js';
import { rng, hash } from '../../lib/rng.js';
import { Archipelago, LEVELS, SPECIES, SPOTS } from './logic.js';
import { ART } from './art.js';

const INK = '#06323b'; const RING = { plant: '#5fbf4a', grazer: '#ffd447', hunter: '#ef5b4c' };
export function start(ctx) {
  let g; let level = Math.min(ctx.save('level') ?? 0, LEVELS.length - 1); let pick = null; let to = null; let look = null; let boat = null; let dead = false; let said = ''; let turn = 0;
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, draw, { role: 'group', 'aria-label': 'Islands' });
  const refresh = () => { paint(); panel(); };
  function deal(l = level) { level = l; ctx.save('level', l); const S = LEVELS[l].seeds; const n = ctx.seed != null ? ctx.seed % S.length : (turn++ + ctx.newSeed()) % S.length; g = new Archipelago(ctx.world(), { level, seed: S[n] }); pick = to = look = null; boat = g.names[0]; said = `If nobody does anything, only ${g.d.idle} of ${g.d.start} kinds will be left at the end. Tap a creature.`; refresh(); }

  const coast = (name, rx, ry) => { const r = rng(hash(name)); const n = 11; const p = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283; const k = 0.93 + r.next() * 0.12; const sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.6; return [Math.cos(a) * rx * k * sq * 0.86, Math.sin(a) * ry * k * sq * 0.86]; }); return `${p.map((q, i) => { const w = p[(i + 1) % n]; const m = [(q[0] + w[0]) / 2, (q[1] + w[1]) / 2]; return i ? `Q${q}${' '}${m}` : `M${[(p[n - 1][0] + q[0]) / 2, (p[n - 1][1] + q[1]) / 2]}Q${q} ${m}`; }).join('')}z`; };

  function draw(w, hh) {
    if (!g) return [];
    const wide = w > hh * 1.15; const spots = SPOTS[g.names.length]; const three = spots.length === 3; const P = (i) => { const [x, y] = spots[i]; return wide ? (three ? [y * w, (0.28 + (x - 0.27) * 1.0) * hh] : [x * w, y * hh]) : [x * w, y * hh]; };
    const rx = wide ? (three ? w * 0.18 : w * 0.235) : w * 0.235; const ry = wide ? (three ? hh * 0.3 : hh * 0.21) : (three ? hh * 0.16 : hh * 0.215);
    const goes = pick ? g.routes(pick.isle) : []; const pos = Object.fromEntries(g.names.map((n, i) => [n, P(i)]));
    return [
      s('g', { stroke: '#fff', opacity: 0.35, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, Array.from({ length: 16 }, (_, i) => { const r = rng(i * 91 + 5); const x = r.next() * w; const y = r.next() * hh; return s('path', { d: `M${x} ${y}q6-6 12 0t12 0` }); })),
      g.currents().map((c) => { const [x1, y1] = pos[c.a]; const [x2, y2] = pos[c.b]; const on = pick && (pick.isle === c.a || pick.isle === c.b); return s('line', { x1, y1, x2, y2, stroke: on ? '#ffd447' : '#fff', 'stroke-width': on ? 6 : 4, 'stroke-dasharray': '2 13', 'stroke-linecap': 'round' }); }),
      g.names.map((name) => {
        const [x, y] = pos[name]; const folk = g.who(name); const crown = new Set(g.keystones(name).map((k) => k.id)); const goal = goes.includes(name); const chosen = pick && folk.find((f) => f.id === pick.k);
        const cols = Math.max(3, Math.min(5, Math.ceil(Math.sqrt(folk.length * (rx / ry) * 0.9)))); const rows = Math.max(1, Math.ceil(folk.length / cols)); const cell = Math.min((rx * 1.72) / cols, (ry * 1.55 - 8) / rows, 78); const k = cell / 50;
        return s('g', { transform: `translate(${x} ${y})` },
          s('g', tappable(`${name}, ${plural(folk.length, 'kind')}${goal ? ', the ferry can go there' : ''}`, () => tapIsle(name), { 'data-isle': name }),
            s('path', { d: coast(name, rx * 1.09, ry * 1.13), fill: '#8fe3df' }), s('path', { d: coast(name, rx, ry), fill: '#ffe2a0', stroke: to === name ? '#ffd447' : goal ? '#fff' : 'none', 'stroke-width': to === name ? 8 : 5, 'stroke-dasharray': goal && to !== name ? '4 10' : null, 'stroke-linecap': 'round' }), s('path', { d: coast(name, rx * 0.93, ry * 0.92), fill: '#b9e07a' }),
            s('text', { class: 'ar-name', y: Math.max(-ry * 0.98 + 17, 21 - y) }, name)),
          folk.map((f, i) => { const row = Math.floor(i / cols); const inRow = Math.min(cols, folk.length - row * cols); const cx = ((i % cols) - (inRow - 1) / 2) * cell; const cy = (row - (rows - 1) / 2) * cell + 9; const me = pick && pick.isle === name && pick.k === f.id; const ring = me ? '#fff' : chosen?.eats.includes(f.id) ? '#3da33a' : chosen?.hunters.includes(f.id) ? '#e33f31' : null;
            return s('g', { ...tappable(`${SPECIES[f.id].name} on ${name}, ${f.n}`, (e) => { e.stopPropagation(); tapKind(name, f.id); }, { 'data-id': `${name}.${f.id}` }), transform: `translate(${cx} ${cy}) scale(${k})` },
              s('rect', { x: -24, y: -24, width: 48, height: 48, fill: 'transparent' }), ring && s('circle', { r: 23, fill: me ? '#fff' : 'none', stroke: ring, 'stroke-width': 4 }),
              s('g', { transform: `scale(${0.62 + Math.min(f.n, 12) * 0.024})` }, ART[f.id]()),
              s('g', { transform: 'translate(15 15)' }, s('circle', { r: 9.5, fill: RING[SPECIES[f.id].kind], stroke: INK, 'stroke-width': 1.8 }), s('text', { class: 'ar-num', y: 5, fill: SPECIES[f.id].kind === 'hunter' ? '#fff' : INK }, f.n)),
              crown.has(f.id) && s('path', { d: 'M-21-12v-9l4 4 4-6 4 6 4-4v9z', fill: '#ffd447', stroke: INK, 'stroke-width': 1.6 })); }));
      }),
      boat && s('g', { transform: `translate(${pos[boat][0] + rx * 0.86} ${pos[boat][1] + ry * 0.98})`, 'pointer-events': 'none' }, s('path', { d: 'M-20 2h40l-7 12h-26z', fill: '#e4483b', stroke: INK, 'stroke-width': 2 }), s('path', { d: 'M-8 2v-10h16v10', fill: '#fff', stroke: INK, 'stroke-width': 2 }), s('path', { d: 'M2-8v-9h5v9', fill: '#ffd447', stroke: INK, 'stroke-width': 2 })),
    ];
  }
  function tapKind(isle, k) {
    if (g.over) return;
    if (pick && pick.isle !== isle && g.routes(pick.isle).includes(isle)) { tapIsle(isle); return; }
    pick = pick?.isle === isle && pick.k === k ? null : { isle, k }; to = null; look = null; said = ''; refresh();
  }
  function tapIsle(name) {
    if (g.over || !pick) return; if (!g.routes(pick.isle).includes(name)) { if (name !== pick.isle) ctx.toast('No current runs there.'); return; }
    to = name; look = { go: g.forecast(pick.k, pick.isle, name), stay: [g.forecast(null, pick.isle)[0], g.forecast(null, name)[0]] }; refresh();
  }
  /** Small bar chart per species, straight from the forked databases. */
  function chart(f, stay) {
    const first = f.rows[0]; const last = f.rows.at(-1); const end = stay.rows.at(-1); const all = [...new Set([...Object.keys(first), ...Object.keys(end)])]; const n = f.rows.length;
    return h('div', { class: 'ar-fc' }, h('h3', {}, `${f.isle}: ${Object.keys(last).length} kinds in ${n - 1} years`, h('span', { class: 'quiet', style: { font: '400 15px var(--body)' } }, ` (${Object.keys(end).length} if you do nothing)`)),
      h('div', { class: 'ar-rows' }, all.map((k) => { const saved = last[k] && !end[k]; return h('div', { class: `ar-row ${last[k] ? (saved ? 'new' : '') : 'dead'}` }, SPECIES[k].name, s('svg', { viewBox: `0 0 ${n * 10} 13`, preserveAspectRatio: 'none', 'aria-label': f.rows.map((r) => r[k] ?? 0).join(', ') }, f.rows.map((r, i) => s('rect', { x: i * 10 + 1, y: 13 - Math.max(0.8, r[k] ?? 0), width: 8, height: Math.max(0.8, r[k] ?? 0), fill: r[k] ? (saved ? '#ffe58a' : '#fff') : '#ff8d7a' })))); })));
  }
  function panel() {
    const L = g.rules; const names = (list) => list.map((x) => SPECIES[x].name.toLowerCase()).join(' and ') || 'nothing here'; const me = pick && g.who(pick.isle).find((x) => x.id === pick.k); if (pick && !me) pick = null;
    const next = h('button', { class: `btn ${look ? '' : 'main'}`, 'data-act': 'year', disabled: !!g.over, onclick: year }, 'Let the year pass');
    clear(side, h('div', { class: 'meters' }, h('span', {}, 'Year ', h('b', {}, `${g.year} of ${L.years}`)), h('span', {}, 'Trips ', h('b', {}, g.trips)), h('span', {}, 'Kinds alive ', h('b', {}, `${g.alive()}, need ${g.goal}`))),
      said && h('p', {}, said),
      me && !look && h('p', {}, h('b', {}, `${SPECIES[pick.k].name} on ${pick.isle}. `), SPECIES[pick.k].kind === 'plant' ? '' : `Eating ${names(me.eats)}. `, `Eaten by ${names(me.hunters)}. `, g.trips ? 'Tap an island one current away to see what moving two of them would do.' : 'The ferry is done for this year.'),
      look && h('div', { class: 'acts' }, h('button', { class: 'btn main', 'data-act': 'send', disabled: !g.trips, onclick: send }, g.trips ? `Ferry two to ${to}` : 'No trips left this year')), next,
      look && look.go.map((f, i) => chart(f, look.stay[i])));
  }
  function send() { const out = g.send(pick.k, pick.isle, to); if (!out) return; boat = to; said = `${out.n} ${SPECIES[out.k].name.toLowerCase()} landed on ${out.b}.`; pick = to = look = null; refresh(); }
  function year() {
    const gone = g.endYear(); pick = to = look = null; said = gone.length ? `Lost this year: ${gone.map((x) => `${SPECIES[x.k].name.toLowerCase()} on ${x.isle}`).join(', ')}.` : 'A quiet year. Nobody was lost.'; if (gone.length) ctx.toast(`${plural(gone.length, 'kind')} died out.`, 'bad'); refresh(); if (g.over) finish();
  }
  async function finish() {
    const n = g.alive(); const won = g.over === 'won'; const sc = n * 10 + level * 50; if (won && sc > (ctx.best() ?? 0)) ctx.best(sc); const more = won && level < LEVELS.length - 1; await sleep(200); if (dead) return;
    const a = await ctx.dialog({ title: won ? 'The islands hold' : 'Too quiet out there', body: h('p', {}, `${n} kinds are alive. You needed ${g.goal}, and doing nothing would have left ${g.d.idle}. ${plural(g.w.total.opened - g.names.length - 2, 'forecast')} were copied, run and thrown away to get here.`), actions: [more ? { id: 'next', label: `Next: ${LEVELS[level + 1].name}`, main: true } : { id: 'again', label: 'New islands', main: true }, ...(more ? [{ id: 'again', label: 'New islands' }] : [])] });
    if (!dead) deal(a === 'next' ? level + 1 : level);
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal };
}
