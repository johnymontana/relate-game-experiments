import { h, s, clear, board, tappable, plural } from '../../lib/ui.js';
import { Fogline, LEVELS, SIDES } from './logic.js';

export function start(ctx) {
  let g; let level = ctx.save('level') ?? 0; let pick = null; let half = false; let spy = null; let dead = false; let marks = [];
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, draw, { role: 'group', 'aria-label': 'Map of regions' });
  const refresh = () => { paint(); panel(); };

  function deal(l = level) {
    level = l; ctx.save('level', level);
    g = new Fogline(ctx.world(), { level, seed: ctx.newSeed() });
    pick = null; spy = null; marks = []; refresh();
  }

  function draw(w, hh) {
    if (!g) return [];
    const wide = w > hh; const pad = 12;
    // Cells live in the unit square with a small overhang; turn the map on its side for wide screens.
    const P = ([a, b]) => { const u = (a + 0.09) / 1.18; const v = (b + 0.07) / 1.14; const [x, y] = wide ? [1 - v, u] : [u, v]; return [pad + x * (w - pad * 2), pad + y * (hh - pad * 2)]; };
    const rows = g.map('you'); const near = pick == null ? [] : g.targets(pick);
    const thinks = spy && new Map(g.intel[spy].q('MATCH (r:Region {owner: "you"}) RETURN r.id AS id, r.troops AS troops, r.seen AS seen').map((r) => [r.id, r]));
    const poly = (id) => `M${g.cells[id].map((v) => P(v).map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
    const mid = (id) => { const c = g.cells[id].map(P); let A = 0; let X = 0; let Y = 0; c.forEach((a, i) => { const b = c[(i + 1) % c.length]; const k = a[0] * b[1] - b[0] * a[1]; A += k; X += (a[0] + b[0]) * k; Y += (a[1] + b[1]) * k; }); return [X / (3 * A), Y / (3 * A)]; };
    const fresh = (r) => r.seen === g.turn || r.owner === 'you';
    return [
      s('defs', {}, s('pattern', { id: 'fog', width: 9, height: 9, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(38)' }, s('rect', { width: 9, height: 9, fill: '#8fa5a4' }), s('rect', { width: 4, height: 9, fill: '#87a09f' })),
        s('pattern', { id: 'old', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(38)' }, s('rect', { width: 3, height: 7, fill: '#26414a', opacity: 0.28 }))),
      rows.map((r) => {
        const fill = r.owner === '?' ? 'url(#fog)' : r.owner === 'none' ? '#ddd2b3' : SIDES[r.owner].color;
        const d = poly(r.id);
        return s('g', tappable(`${r.name}, ${r.owner === '?' ? 'unknown' : `${r.owner === 'none' ? 'unclaimed' : SIDES[r.owner].name}, ${plural(r.troops, 'troop')}`}`, () => tapRegion(r), { 'data-id': r.id }),
          s('path', { class: 'fl-cell', d, fill }), !fresh(r) && r.owner !== '?' && s('path', { d, fill: 'url(#old)' }));
      }),
      rows.filter((r) => r.id === pick).map((r) => s('path', { class: 'fl-seat', d: poly(r.id), stroke: '#fff' })),
      near.map((id) => s('path', { class: 'fl-goal', d: poly(id) })),
      rows.map((r) => {
        const [x, y] = mid(r.id); const dark = r.owner === '?' ? '#3c5558' : r.owner === 'none' ? '#5b5136' : '#fff'; const t = thinks?.get(r.id);
        return s('g', { transform: `translate(${x} ${y})`, 'pointer-events': 'none' },
          s('text', { class: 'fl-name', y: -13, fill: dark }, r.name),
          r.owner !== '?' && [
            r.seat && r.seat === r.owner ? s('path', { d: 'M-17 13v-20h6v5h5v-5h12v5h5v-5h6v20z', fill: SIDES[r.owner].dark, transform: 'translate(0 2)' }) : s('circle', { r: 14, cy: 5, fill: r.owner === 'none' ? '#8d8055' : SIDES[r.owner].dark, opacity: fresh(r) ? 1 : 0.55 }),
            s('text', { class: 'fl-num', y: 11.5, fill: '#fff', opacity: fresh(r) ? 1 : 0.75 }, r.troops)],
          g.lies && r.id in g.lies && s('text', { class: 'fl-name', y: 34, fill: '#fff' }, `they see ${g.lies[r.id]}`),
          t && !(g.lies && r.id in g.lies) && s('text', { class: 'fl-name', y: 34, fill: '#fff' }, `thinks ${t.troops}`));
      }),
      marks.map(([a, b, col]) => { const [x1, y1] = mid(a); const [x2, y2] = mid(b); const k = 0.24; const X1 = x1 + (x2 - x1) * k; const Y1 = y1 + (y2 - y1) * k; const X2 = x2 - (x2 - x1) * k; const Y2 = y2 - (y2 - y1) * k; const n = Math.atan2(y2 - y1, x2 - x1);
        return s('g', { 'pointer-events': 'none' }, s('line', { x1: X1, y1: Y1, x2: X2, y2: Y2, stroke: '#1b2f36', 'stroke-width': 10, 'stroke-linecap': 'round' }), s('line', { x1: X1, y1: Y1, x2: X2, y2: Y2, stroke: col, 'stroke-width': 5, 'stroke-linecap': 'round' }), s('path', { d: 'M9 0L-6-9V9z', fill: col, stroke: '#1b2f36', 'stroke-width': 2, transform: `translate(${X2} ${Y2}) rotate(${n * 57.3})` })); }),
    ];
  }

  function tapRegion(r) {
    if (g.over) return;
    if (pick != null && r.id !== pick && g.targets(pick).includes(r.id)) {
      const out = g.order(pick, r.id, half);
      if (!out) ctx.toast(g.orders < 1 ? 'No orders left this turn.' : 'That region has no troops to spare.');
      else {
        marks = [[out.from, out.to, SIDES.you.color]];
        if (out.kind === 'take') ctx.toast(`${r.name} is yours.`, 'good');
        if (out.kind === 'repelled') ctx.toast(`Driven back from ${r.name}.`, 'bad');
        pick = out.kind === 'repelled' ? pick : r.id;
      }
      refresh();
      if (g.over) finish();
      return;
    }
    marks = []; pick = r.owner === 'you' ? (pick === r.id ? null : r.id) : null;
    refresh();
  }

  function panel() {
    const rows = g.map('you'); const p = pick != null && rows.find((r) => r.id === pick);
    const tally = g.rules.sides.map((k) => [k, k === 'you' ? rows.filter((r) => r.owner === k).length : rows.filter((r) => r.owner === k).length]);
    const free = g.orders > 0 && !g.over;
    clear(side,
      h('div', { class: 'meters' }, h('span', {}, 'Turn ', h('b', {}, `${Math.min(g.turn, g.rules.turns)} of ${g.rules.turns}`)), h('span', {}, 'Orders ', h('b', {}, g.orders)), h('span', {}, 'Hold ', h('b', {}, `${tally[0][1]} of ${g.rules.goal}`))),
      h('div', { class: 'fl-bar', 'aria-label': 'Regions known to be held' }, tally.map(([k, n]) => h('div', { style: { '--c': SIDES[k].color } }, SIDES[k].name, h('i', { style: { width: `${(n / g.rules.goal) * 100}%` } }), n))),
      p ? h('p', {}, h('b', {}, p.name), ` has ${plural(p.troops, 'troop')}. Tap an outlined neighbour to march ${half ? 'half of them' : 'all but one'}.`) : h('p', {}, 'Tap a region you hold.'),
      p && h('div', { class: 'acts' },
        h('button', { class: 'btn', 'data-act': 'half', 'aria-pressed': String(half), onclick: () => { half = !half; panel(); } }, half ? 'Send all but one' : 'Send half'),
        h('button', { class: 'btn', 'data-act': 'strong', disabled: !free, onclick: () => bluff(true) }, 'Bluff strong'),
        h('button', { class: 'btn', 'data-act': 'weak', disabled: !free, onclick: () => bluff(false) }, 'Bluff weak')),
      h('div', { class: 'acts' },
        h('button', { class: 'btn', 'data-act': 'spy', onclick: () => { const list = [null, ...g.rules.sides.slice(1)]; spy = list[(list.indexOf(spy) + 1) % list.length]; refresh(); } }, spy ? `${SIDES[spy].name}’s view of you` : 'What do they think?'),
        h('button', { class: 'btn main', 'data-act': 'end', disabled: !!g.over, onclick: end }, 'End turn')));
  }
  function bluff(strong) { if (g.bluff(pick, strong)) ctx.toast(strong ? 'Extra campfires lit.' : 'Banners hidden.'); refresh(); }

  function end() {
    const log = g.endTurn(); const name = new Map(g.map('you').map((r) => [r.id, r.name]));
    marks = log.map((e) => [e.from, e.to, SIDES[e.side].color]);
    const hits = log.filter((e) => e.was === 'you'); const lost = hits.filter((e) => e.kind === 'take').map((e) => name.get(e.to)); const held = hits.filter((e) => e.kind !== 'take');
    if (lost.length) ctx.toast(`You lost ${lost.join(' and ')}.`, 'bad');
    if (held.length) ctx.toast(`${name.get(held[0].to)} held${held.some((e) => e.lied) ? '. They believed your bluff' : ''}.`, 'good');
    if (pick != null && g.region(pick).owner !== 'you') pick = null;
    refresh();
    if (g.over) finish();
  }

  async function finish() {
    const won = g.over === 'won'; const sc = g.score(); if (sc > (ctx.best() ?? 0)) ctx.best(sc);
    const more = won && level < LEVELS.length - 1;
    const a = await ctx.dialog({ title: { won: 'The map is yours', lost: 'Your capital has fallen', stalled: 'The season ends in stalemate' }[g.over],
      body: h('p', {}, won ? `Won on turn ${g.turn} with a score of ${sc}. Open the databases to compare the true field with what each rival believed.` : 'Keep a few troops at home, look for regions whose loss would cut a rival off from its capital, and bluff weak where you are strong.'),
      actions: [more ? { id: 'next', label: `Next: ${LEVELS[level + 1].name.toLowerCase()}`, main: true } : { id: 'again', label: 'New map', main: true }, { id: 'look', label: 'Look at the map' }] });
    if (dead) return;
    if (a === 'look') { side.append(h('button', { class: 'btn main', onclick: () => deal() }, 'New map')); return; }
    deal(a === 'next' ? level + 1 : level);
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal, refresh };
}
