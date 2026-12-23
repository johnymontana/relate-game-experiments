import { h, s, clear, board, tappable, plural, sleep } from '../../lib/ui.js';
import { rng } from '../../lib/rng.js';
import { StarLedger, GOODS, PORTS, DAYS, GOAL, HOLDS } from './logic.js';

const INK = '#22180a'; const SKIN = [['#d8562c', '#f08b4a', '#8f2f1c'], ['#2e8c86', '#63b8a6', '#145350'], ['#f4e3bb', '#fff6dd', '#c9a667'], ['#7f3b52', '#b0607a', '#4e1f33'], ['#4c6b3c', '#86a35c', '#2c4425'], ['#c23d3d', '#ec7d63', '#7a1f28'], ['#365f7a', '#6d9db3', '#1d3a4e'], ['#e0c14c', '#f6e08a', '#9b7a22']];
const cr = (n) => Math.round(n).toLocaleString('en-US');
export function start(ctx) {
  let g; let pick = null; let story = null; let step = 5; let dead = false; let said = ''; let done = false;
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, draw, { role: 'group', 'aria-label': 'Sector chart' });
  const refresh = () => { paint(); panel(); };
  function deal() { g = new StarLedger(ctx.world(), { seed: ctx.newSeed() }); pick = story = null; done = false; said = 'Buy what they make here, then tap a planet that needs it.'; refresh(); }

  function planet(i, r) {
    const [a, b, c] = SKIN[i]; const R = rng(i * 31 + 4); const id = `slp${i}`; const ring = i === 2 || i === 5; const bands = i % 2 === 0;
    return [s('defs', {}, s('clipPath', { id }, s('circle', { r }))), ring && s('ellipse', { rx: r * 1.65, ry: r * 0.42, fill: 'none', stroke: INK, 'stroke-width': r * 0.24, transform: 'rotate(-16)' }), ring && s('ellipse', { rx: r * 1.65, ry: r * 0.42, fill: 'none', stroke: b, 'stroke-width': r * 0.14, transform: 'rotate(-16)' }), s('circle', { r, fill: a }),
      s('g', { 'clip-path': `url(#${id})` }, bands ? Array.from({ length: 4 }, (_, k) => s('path', { d: `M${-r} ${-r + r * 0.5 * k + R.next() * r * 0.2}q${r * 0.7} ${r * 0.2} ${r} 0t${r} 0v${r * (0.1 + R.next() * 0.2)}q${-r * 0.4} ${r * 0.18} ${-r} 0t${-r} 0z`, fill: k % 2 ? b : c, opacity: 0.8 })) : Array.from({ length: 6 }, () => { const x = (R.next() - 0.5) * 2 * r; const y = (R.next() - 0.5) * 2 * r; const q = r * (0.12 + R.next() * 0.24); return [s('circle', { cx: x, cy: y, r: q, fill: c }), s('circle', { cx: x + q * 0.2, cy: y + q * 0.2, r: q * 0.75, fill: b })]; }), s('path', { d: `M${r * 0.2} ${-r * 1.1}A${r * 1.15} ${r * 1.15} 0 0 1 ${r * 0.1} ${r * 1.1}A${r * 1.5} ${r * 1.5} 0 0 0 ${r * 0.2} ${-r * 1.1}z`, fill: INK, opacity: 0.35, transform: 'rotate(28)' })),
      s('circle', { r, fill: 'none', stroke: INK, 'stroke-width': 2.4 }), ring && s('path', { d: `M${-r * 1.65} 0A${r * 1.65} ${r * 0.42} 0 0 0 ${r * 1.65} 0`, fill: 'none', stroke: INK, 'stroke-width': r * 0.24, transform: 'rotate(-16)' }), ring && s('path', { d: `M${-r * 1.65} 0A${r * 1.65} ${r * 0.42} 0 0 0 ${r * 1.65} 0`, fill: 'none', stroke: b, 'stroke-width': r * 0.14, transform: 'rotate(-16)' })];
  }
  function draw(w, hh) {
    if (!g) return [];
    const px = Math.max(44, w * 0.09); const pt = 44; const pb = 68; const wide = w > hh * 1.2; const P = (i) => { const [x, y] = g.d.at[i]; const [u, v] = wide ? [y, x] : [x, y]; return [px + u * (w - px * 2), pt + v * (hh - pt - pb)]; }; const r = Math.max(15, Math.min(30, Math.min(w, hh) * 0.055)); const far = g.days(); const quotes = new Map(PORTS.map((p) => [p, g.quotes(p)[0]?.day]));
    const hurt = story ? new Map([[story.port, 'closed'], ...g.knock(story.plant).map((k) => [k.port, k.good])]) : new Map();
    // Labels go on last, above every planet, on whichever side of their own planet has the most room.
    const says = (name) => { const short = hurt.get(name); const seen = quotes.get(name); return short ? (short === 'closed' ? 'stopped' : `short of ${short.toLowerCase()}`) : name === g.port ? 'docked' : seen ? (g.day === seen ? 'seen today' : `${plural(g.day - seen, 'day')} ago`) : 'never seen'; };
    const taken = PORTS.map((_, i) => { const [x, y] = P(i); return [x - r - 4, y - r - 4, x + r + 4, y + r + 2, i]; }); const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const labels = PORTS.map((name, i) => {
      const [x, y] = P(i); const text = says(name); const half = Math.max(name.length * 4.9, text.length * 3.7) + 3; const cx = Math.max(half + 4, Math.min(w - half - 4, x));
      const spots = [[y + r + 6, 0], [y - r - 40, 60]].map(([top, cost]) => { const box = [cx - half, top, cx + half, top + 32]; return { box, top, cost: cost + (top < 2 || top + 32 > hh ? 1e4 : 0) + taken.reduce((n, b) => n + (b[4] === i ? 0 : over(box, b)), 0) }; }).sort((a, b) => a.cost - b.cost);
      taken.push([...spots[0].box, -1]); const ink = { fill: INK, stroke: '#f3cf8a', 'stroke-width': 4, 'paint-order': 'stroke' };
      return s('g', { 'pointer-events': 'none', transform: `translate(${cx} ${spots[0].top})` }, s('text', { class: 'sl-n', y: 13, ...ink }, name), s('text', { class: 'sl-s', y: 28, ...ink }, text));
    });
    return [
      ['#e2a336', '#dc8f33', '#d47830', '#c4602d', '#a9492c'].map((c, i) => s('path', { d: `M0 ${hh * (0.3 + i * 0.17)}Q${w * 0.3} ${hh * (0.22 + i * 0.17)} ${w * 0.55} ${hh * (0.3 + i * 0.17)}T${w} ${hh * (0.26 + i * 0.17)}V${hh}H0z`, fill: i ? c : 'none' })),
      s('circle', { cx: w * 0.8, cy: hh * 0.2, r: Math.min(w, hh) * 0.3, fill: '#f0bd58' }), s('circle', { cx: w * 0.8, cy: hh * 0.2, r: Math.min(w, hh) * 0.21, fill: '#f7d488' }),
      s('g', { fill: '#fbf0d6' }, Array.from({ length: 46 }, (_, i) => { const R = rng(i * 57 + 3); const x = R.next() * w; const y = R.next() * hh; const q = 1 + R.next() * 2.4; return i % 5 ? s('circle', { cx: x, cy: y, r: q * 0.6 }) : s('path', { d: `M${x} ${y - q * 2.4}l${q * 0.6} ${q * 1.8} ${q * 1.8} ${q * 0.6}-${q * 1.8} ${q * 0.6}-${q * 0.6} ${q * 1.8}-${q * 0.6}-${q * 1.8}-${q * 1.8}-${q * 0.6} ${q * 1.8}-${q * 0.6}z` }); })),
      g.d.lanes.map(([a, b, d]) => { const [x1, y1] = P(a); const [x2, y2] = P(b); const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2; return s('g', { 'pointer-events': 'none' }, s('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '1 7', 'stroke-linecap': 'round' }), Array.from({ length: d }, (_, i) => s('circle', { cx: mx + (i - (d - 1) / 2) * 9, cy: my, r: 3.6, fill: INK }))); }),
      PORTS.map((name, i) => {
        const [x, y] = P(i); const here = name === g.port; const d = far.get(name); const short = hurt.get(name);
        return s('g', { ...tappable(`${name}, ${here ? 'you are docked here' : plural(d, 'day')}`, () => { pick = pick === name || here ? null : name; story = null; refresh(); }, { 'data-id': name }), transform: `translate(${x} ${y})` },
          s('circle', { r: r + 14, fill: 'transparent' }), (pick === name || short) && s('circle', { r: r + 8, fill: 'none', stroke: short ? '#fff' : INK, 'stroke-width': 4, 'stroke-dasharray': short === 'closed' ? '5 5' : null }), planet(i, r * (0.86 + ((i * 7) % 4) * 0.09)),
          here && s('g', { transform: `translate(${r * 0.9} ${-r * 1.05}) rotate(38)` }, s('path', { d: 'M0-19Q9-8 7 9H-7Q-9-8 0-19z', fill: '#fbf0d6', stroke: INK, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }), s('path', { d: 'M-7 2L-14 13-7 10zM7 2L14 13 7 10z', fill: '#d8562c', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }), s('circle', { cy: -5, r: 3.4, fill: '#2e8c86', stroke: INK, 'stroke-width': 1.8 }), s('path', { d: 'M-4 10L0 19 4 10z', fill: '#f0b43f', stroke: INK, 'stroke-width': 1.6 })));
      }),
      labels,
    ];
  }

  function panel() {
    const cargo = new Map(g.cargo().map((c) => [c.id, c])); const room = g.room(); const next = HOLDS[g.hold + 1];
    const top = h('div', { class: 'meters' }, h('span', {}, 'Day ', h('b', {}, `${g.day} of ${DAYS}`)), h('span', {}, 'Cash ', h('b', {}, `${cr(g.cash)} of ${cr(GOAL)}`)), h('span', {}, 'Hold ', h('b', {}, `${HOLDS[g.hold][0] - room} of ${HOLDS[g.hold][0]}`)));
    if (pick) {
      const a = g.about(pick); const d = g.days().get(pick); const seen = new Map(a.seen.map((q) => [q.id, q])); const now = new Map(g.goods().map((x) => [x.id, x])); const line = (id, name, extra) => { const q = seen.get(id); const c = cargo.get(id); const n = now.get(id); return h('div', { class: 'sl-row' }, h('div', {}, h('b', {}, name), h('span', {}, extra)), h('span', {}, q ? `paid ${q.sell} on day ${q.day}` : `${GOODS[id][1]} is usual`), h('span', { style: { color: '#f7d488' } }, c ? `you hold ${c.n}` : n ? `${n.buy} here` : '')); }; const made = new Set(a.makes.map((m) => m.id));
      clear(side, top, h('h2', {}, pick), h('div', { class: 'acts' }, h('button', { class: 'btn main', 'data-act': 'sail', disabled: !!g.over, onclick: sail }, `Sail, ${plural(d, 'day')}`), h('button', { class: 'btn', 'data-act': 'back', onclick: () => { pick = null; refresh(); } }, 'Back to market')),
        h('div', {}, h('p', { class: 'quiet' }, 'Sells cheaply'), h('div', { class: 'sl-goods' }, a.makes.map((m) => line(m.id, m.good, m.uses.length ? `${m.plant}, from ${m.uses.join(' and ').toLowerCase()}` : m.plant)))), h('div', {}, h('p', { class: 'quiet' }, 'Pays well for'), h('div', { class: 'sl-goods' }, a.needs.filter((n) => !made.has(n.id)).map((n) => line(n.id, n.good, '')))));
      return;
    }
    const news = g.news(); const runs = g.runs();
    clear(side, top, said && h('p', { style: { margin: 0 } }, said),
      h('div', { class: 'sl-q' }, h('span', { class: 'quiet' }, 'Trade'), [1, 5, 99].map((n) => h('button', { class: 'btn', 'data-act': `q${n}`, 'aria-pressed': String(step === n), onclick: () => { step = n; panel(); } }, n === 99 ? 'All' : n))),
      h('div', { class: 'sl-goods' }, g.goods().map((x) => { const c = cargo.get(x.id); const cheap = x.buy < x.base * 0.8; const dear = x.sell > x.base * 1.15; return h('div', { class: 'sl-row' }, h('div', {}, h('b', {}, x.name), h('span', {}, c ? `hold ${c.n}, paid ${Math.round(c.paid / c.n)}` : x.made ? 'made here' : 'wanted here')), h('button', { class: `btn ${dear && c ? 'up' : ''}`, 'data-act': `sell-${x.id}`, disabled: !c || !!g.over, 'aria-label': `Sell ${x.name} at ${x.sell}`, onclick: () => trade('sell', x) }, `Sell ${x.sell}`), h('button', { class: `btn ${cheap ? 'dn' : ''}`, 'data-act': `buy-${x.id}`, disabled: x.buy > g.cash || !room || !!g.over, 'aria-label': `Buy ${x.name} at ${x.buy}`, onclick: () => trade('buy', x) }, `Buy ${x.buy}`)); })),
      [...cargo.values()].some((c) => !g.goods().some((x) => x.id === c.id)) && h('p', { class: 'quiet', style: { margin: 0 } }, `Also aboard, with no buyer here: ${[...cargo.values()].filter((c) => !g.goods().some((x) => x.id === c.id)).map((c) => `${c.n} ${c.name.toLowerCase()}`).join(', ')}.`),
      news.map((n) => { const on = story?.id === n.id; const k = on ? g.knock(n.plant) : []; return h('div', { class: 'sl-news' }, h('p', {}, `${n.text} on day ${n.day}. ${n.good} will be scarce until about day ${n.until}.`), on && h('p', {}, k.length ? k.map((x) => `${x.port}'s ${x.plant.toLowerCase()} runs short${x.step > 1 ? ' later' : ''}, so ${x.good.toLowerCase()} gets dearer there.`).join(' ') : 'Nobody further down depends on it.'), h('button', { class: 'btn', 'data-act': `story-${n.id}`, onclick: () => { story = on ? null : n; refresh(); } }, on ? 'Hide' : 'Who runs short next?')); }),
      runs.length > 0 && h('div', {}, h('p', { class: 'quiet', style: { margin: 0 } }, 'From your own notes'), runs.map((r) => h('button', { class: 'sl-run', onclick: () => { pick = r.port; refresh(); } }, `${r.good} to ${r.port}: ${r.gain} each, ${plural(r.days, 'day')} away. You last looked ${r.age ? plural(r.age, 'day') + ' ago' : 'today'}.`))),
      h('div', { class: 'acts' }, next && h('button', { class: 'btn', 'data-act': 'refit', disabled: g.cash < next[1] || !!g.over, onclick: () => { if (g.refit()) { said = `The hold now takes ${HOLDS[g.hold][0]}.`; refresh(); } } }, `Hold for ${next[0]}, ${next[1]} credits`), h('button', { class: 'btn', 'data-act': 'retire', disabled: !!g.over, onclick: () => { g.retire(); finish(); } }, 'Cash in now')));
  }
  function trade(side_, x) { const out = side_ === 'buy' ? g.buy(x.id, step) : g.sell(x.id, step); said = side_ === 'buy' ? (out.got ? `Bought ${out.got} ${x.name.toLowerCase()} for ${cr(out.spent)}.` : 'Not today.') : `Sold ${out.sold} ${x.name.toLowerCase()} for ${cr(out.took)}.`; const top = side.scrollTop; refresh(); side.scrollTop = top; }
  function sail() {
    const slept = g.asleep.has(pick); const out = g.sail(pick); pick = null; story = null; if (out.late) return finish();
    said = `${out.port}, day ${g.day}. ${slept ? `This market slept and has just caught up ${plural(out.caught, 'day')}.` : 'Your first time here.'}${out.heard.length ? ' There is news.' : ''}`; side.scrollTop = 0; refresh(); if (g.day >= DAYS) ctx.toast('Last day. Sell everything, then cash in.', 'bad');
  }
  async function finish() {
    if (done) return; done = true; refresh(); const won = g.over === 'won'; if (g.cash > (ctx.best() ?? 0)) ctx.best(g.cash); await sleep(200); if (dead) return; const n = g.ledger.val('MATCH (t:Trade) RETURN count(t)');
    await ctx.dialog({ title: won ? 'Paid in full' : 'Not enough to buy the ship', body: h('p', {}, `${cr(g.cash)} credits on day ${g.day}, from ${plural(n, 'trade')} at ${plural(g.asleep.size + 1, 'port')}. ${won ? 'The ship is yours.' : `The ship costs ${cr(GOAL)}.`} The ${plural(g.asleep.size, 'market')} you left behind ${g.asleep.size === 1 ? 'is' : 'are'} asleep in ${Math.max(1, Math.round(g.sleeping() / 1024))} KB.`), actions: [{ id: 'again', label: 'New sector', main: true }] }); if (!dead) deal();
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal, refresh };
}
