import { h, s, clear, board, tappable, plural, sleep } from '../../lib/ui.js';
import { LayerJob, LEVELS, LAYERS } from './logic.js';
import { solve } from './model.js';

const BLUE = '#123a96'; const W = 20; const H = 28;
const ICON = {
  breaker: (on) => [s('rect', { x: -10, y: -12, width: 20, height: 24, rx: 2, fill: on ? '#ffd23f' : '#5b7fd6', stroke: BLUE, 'stroke-width': 2 }), s('path', { d: 'M2-9l-7 10h5l-2 8 7-10h-5z', fill: BLUE })],
  terminal: () => [s('rect', { x: -13, y: -11, width: 26, height: 17, rx: 2, fill: '#7ff0c5', stroke: BLUE, 'stroke-width': 2 }), s('path', { d: 'M-8-6l5 4-5 4M0 2h7M-7 11h14', fill: 'none', stroke: BLUE, 'stroke-width': 2.4 }), s('path', { d: 'M-8 10h16', stroke: '#7ff0c5', 'stroke-width': 4 })],
  cam: (on) => [s('path', { d: 'M-11-5h14l7-4v14l-7-4h-14z', fill: on ? '#ff8d7a' : '#5b7fd6', stroke: BLUE, 'stroke-width': 2 }), !on && s('path', { d: 'M-12 9L12-11', stroke: '#fff', 'stroke-width': 3 })],
  vault: (got) => [s('rect', { x: -14, y: -14, width: 28, height: 28, rx: 3, fill: got ? 'none' : '#fff', stroke: '#fff', 'stroke-width': 3 }), !got && [s('circle', { r: 8, fill: 'none', stroke: BLUE, 'stroke-width': 3 }), s('path', { d: 'M0-8v16M-8 0h16', stroke: BLUE, 'stroke-width': 2.5 })]],
  exit: () => s('path', { d: 'M-12-10v20M-6 0h16M4-7l8 7-8 7', fill: 'none', stroke: '#fff', 'stroke-width': 4 }),
  hub: (on) => [s('path', { d: 'M0-10l9 5v10l-9 5-9-5v-10z', fill: on ? '#7ff0c5' : '#5b7fd6', stroke: BLUE, 'stroke-width': 2 }), s('circle', { r: 3, fill: BLUE })],
};

export function start(ctx) {
  let g; let level = Math.min(ctx.save('level') ?? 0, LEVELS.length - 1); let layer = 'building'; let dead = false; let said = '';
  const map = h('div', { class: 'board' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const paint = board(map, draw, { role: 'group', 'aria-label': 'Floor plan' });
  const refresh = () => { paint(); panel(); };
  function deal(l = level) { level = l; ctx.save('level', l); g = new LayerJob(ctx.world(), { level }); said = `${LEVELS[l].name}. The vault room is the white safe.`; refresh(); }

  function draw(w, hh) {
    if (!g) return [];
    const wide = w > hh; const u = Math.min((w - 16) / (wide ? H : W), (hh - 16) / (wide ? W : H)); const k = Math.max(0.72, Math.min(1.25, u / 19)); const ox = (w - u * (wide ? H : W)) / 2; const oy = (hh - u * (wide ? W : H)) / 2;
    const P = (x, y) => (wide ? [ox + (H - y) * u, oy + x * u] : [ox + x * u, oy + y * u]);
    const rooms = g.rooms(); const doors = g.doors(); const me = g.me(); const live = new Set(g.powered()); const free = new Set(g.released()); const eyes = g.eyes(); const brk = g.breakers(); const terms = g.terminals(); const next = g.next(); const go = new Map(g.over ? [] : g.exits().map((e) => [e.to, e.by]));
    const mid = (i) => { const r = rooms[i]; return P(r.x + r.w / 2, r.y + r.h / 2); };
    const stuff = (i) => [brk.some((b) => b.room === i) && ['breaker', brk.find((b) => b.room === i).on, brk.find((b) => b.room === i).id], terms.some((t) => t.room === i) && ['terminal', true, terms.find((t) => t.room === i).id], eyes.some((c) => c.room === i) && ['cam', eyes.find((c) => c.room === i).live && !eyes.find((c) => c.room === i).looped, eyes.find((c) => c.room === i).id], rooms[i].vault && ['vault', me.loot], rooms[i].exit && ['exit']].filter(Boolean);
    const spot = new Map(); // where each device is drawn, so every layer can point at it
    const box = (r) => { const [x1, y1] = P(r.x, r.y); const [x2, y2] = P(r.x + r.w, r.y + r.h); return [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)]; };
    for (const r of rooms) { const [bx, by, bw] = box(r); const list = stuff(r.id); list.forEach(([, , id], i) => { if (id) spot.set(id, [bx + bw / 2 + (i - (list.length - 1) / 2) * 30 * k, by + 20 * k]); }); }
    for (const d of doors) if (d.lock) spot.set(d.id, P(d.x, d.y));
    const hubs = g.network.q('MATCH (h:Hub)-[:LINK]-(n) RETURN h.id AS id, collect(n.id) AS ids'); for (const b of hubs) { const at = b.ids.map((i) => spot.get(i)).filter(Boolean); spot.set(b.id, at.length ? [at.reduce((m, p) => m + p[0], 0) / at.length + 9, at.reduce((m, p) => m + p[1], 0) / at.length + 9] : P(W / 2, H / 2)); }
    const wire = (a, b, on, color) => { const p = spot.get(a); const q = spot.get(b); return p && q && s('path', { d: `M${p}L${q}`, stroke: color, 'stroke-width': on ? 3.5 : 2, 'stroke-dasharray': on ? null : '3 6', opacity: on ? 1 : 0.7, fill: 'none' }); };
    const dim = layer === 'building' ? 1 : 0.45;
    return [
      rooms.map((r) => { const [x, y, a, b] = box(r); const cam = eyes.find((c) => c.room === r.id); const hot = cam && cam.live && !cam.looped; const can = go.has(r.id);
        return s('g', tappable(`Room ${r.id + 1}${can ? ', you can go there' : ''}${hot ? ', camera on' : ''}`, () => tapRoom(r.id), { 'data-id': r.id }), s('rect', { x, y, width: a, height: b, fill: hot ? (can ? '#b3638f' : '#7a4796') : can ? '#6f9bff' : r.id === me.at ? '#3f74e6' : '#1a47b2', stroke: '#fff', 'stroke-width': 3 }), s('text', { class: 'lj-t', x: x + 13, y: y + b - 9, fill: '#c6d6ff' }, r.id + 1)); }),
      doors.map((d) => { const [x, y] = P(d.x, d.y); const flat = wide ? !d.flat : d.flat; const n = u * 1.15; const shut = d.lock && live.has(d.id) && !free.has(d.id); const line = flat ? `M${x - n} ${y}H${x + n}` : `M${x} ${y - n}V${y + n}`;
        return s('g', { 'pointer-events': 'none' }, s('path', { d: line, stroke: '#1d4fc4', 'stroke-width': 6 }), d.kind === 'VENT' ? s('path', { d: line, stroke: '#fff', 'stroke-width': 8, 'stroke-dasharray': '3 4' }) : shut ? s('path', { d: line, stroke: '#ff8d7a', 'stroke-width': 7 }) : s('path', { d: flat ? `M${x - n} ${y}v${-n * 1.3}a${n * 1.6} ${n * 1.6} 0 0 1 ${n * 1.6} ${n * 1.3}` : `M${x} ${y - n}h${n * 1.3}a${n * 1.6} ${n * 1.6} 0 0 1 ${-n * 1.3} ${n * 1.6}`, fill: 'none', stroke: d.lock ? '#ffd23f' : '#fff', 'stroke-width': 1.6, opacity: 0.85 }),
          shut && s('g', { transform: `translate(${x} ${y}) scale(${k * 0.85})` }, s('rect', { x: -8, y: -5, width: 16, height: 13, rx: 2, fill: '#ff8d7a', stroke: BLUE, 'stroke-width': 2 }), s('path', { d: 'M-5-5v-4a5 5 0 0 1 10 0v4', fill: 'none', stroke: '#ff8d7a', 'stroke-width': 3 }))); }),
      layer === 'power' && brk.map((b) => b.feeds.map((f) => wire(b.id, f, b.on, '#ffd23f'))),
      layer === 'network' && g.network.q('MATCH (a)-[:LINK]->(b) RETURN a.id AS a, b.id AS b').map((e) => wire(e.a, e.b, [e.a, e.b].every((x) => x.startsWith('term') || live.has(x)), '#7ff0c5')),
      rooms.map((r) => stuff(r.id).map(([kind, on, id], i, all) => { const [bx, by, bw] = box(r); const p = id ? spot.get(id) : [bx + bw / 2 + (i - (all.length - 1) / 2) * 30 * k, by + 20 * k]; const mine = { power: ['breaker', 'cam'], network: ['terminal', 'cam'], guards: [], building: ['vault', 'exit', 'cam', 'breaker', 'terminal'] }[layer].includes(kind); return s('g', { transform: `translate(${p}) scale(${k * 0.92})`, opacity: mine ? 1 : 0.5, 'pointer-events': 'none' }, ICON[kind](on)); })),
      ['network', 'power'].includes(layer) && hubs.map((b) => s('g', { transform: `translate(${spot.get(b.id)}) scale(${k})`, 'pointer-events': 'none' }, ICON.hub(live.has(b.id)))),
      layer === 'guards' && g.L.guards.map((beat) => s('path', { d: `M${beat.slice(0, beat.length / 2 + 1).map((i) => mid(i)).join('L')}`, fill: 'none', stroke: '#ff8d7a', 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round', 'pointer-events': 'none' })),
      next.map((n) => { const [x, y] = mid(n.at); const [tx, ty] = mid(n.to); const a = Math.atan2(ty - y, tx - x); return s('g', { 'pointer-events': 'none' },
        n.to !== n.at && s('path', { d: `M${x + Math.cos(a) * 18} ${y + Math.sin(a) * 18 + 6}L${x + Math.cos(a) * 38} ${y + Math.sin(a) * 38 + 6}`, stroke: '#ff8d7a', 'stroke-width': 5 }), n.to !== n.at && s('path', { d: 'M12 0L-4-9V9z', fill: '#ff8d7a', transform: `translate(${x + Math.cos(a) * 42} ${y + Math.sin(a) * 42 + 6}) rotate(${a * 57.3})` }),
        s('g', { transform: `translate(${x} ${y + 6}) scale(${k})` }, s('path', { d: 'M-14 16q0-16 14-16t14 16z', fill: '#ff8d7a', stroke: BLUE, 'stroke-width': 2.5 }), s('circle', { cy: -7, r: 8.5, fill: '#f0c9a6', stroke: BLUE, 'stroke-width': 2.5 }), s('path', { d: 'M-12-9h24M-8-10q0-8 8-8t8 8z', fill: '#ff8d7a', stroke: BLUE, 'stroke-width': 2.5 }), n.called && s('text', { class: 'lj-t', x: 17, y: -10, fill: '#fff', style: { fontSize: '24px' } }, '!'))); }),
      (() => { const [x, y] = mid(me.at); return s('g', { transform: `translate(${x} ${y + 6}) scale(${k * 1.05})`, opacity: dim < 1 ? 0.85 : 1, 'pointer-events': 'none' }, s('path', { d: 'M-14 16q0-18 14-18t14 18z', fill: '#fff', stroke: BLUE, 'stroke-width': 2.5 }), s('circle', { cy: -7, r: 9.5, fill: '#fff', stroke: BLUE, 'stroke-width': 2.5 }), s('path', { d: 'M-9.5-9h19v5h-19z', fill: BLUE }), me.loot && s('path', { d: 'M8 4l7-6 7 6-7 10z', fill: '#ffd23f', stroke: BLUE, 'stroke-width': 2 })); })(),
    ];
  }

  function tapRoom(id) {
    if (g.over) return; const me = g.me();
    if (id === me.at) return;
    if (g.exits().some((e) => e.to === id)) doing({ kind: 'move', to: id });
    else ctx.toast(g.doors().some((d) => (d.a === id && d.b === me.at) || (d.b === id && d.a === me.at)) ? 'The maglock is holding that door.' : 'One room at a time.');
  }
  function doing(m) {
    const ev = g.act(m); if (!ev) return;
    const bits = [];
    if (m.kind === 'cut') bits.push(tell(ev.effect), 'A guard is on the way to the breaker.');
    if (m.kind === 'hack') bits.push(m.id.startsWith('cam') ? 'That camera now shows an empty room.' : 'That lock will stay open.');
    if (ev.loot) bits.push('You have it. Now leave the way you came.');
    if (ev.seen) { bits.push(`A camera saw you. Alarm ${g.alarms} of 3.`); ctx.toast(`A camera saw you. Alarm ${g.alarms} of 3.`, 'bad'); }
    if (ev.restored) bits.push('A guard switched the breaker back on.');
    said = bits.join(' ') || said; if (!bits.length) said = '';
    refresh(); if (g.over) finish();
  }
  const tell = (e) => [e.cams.length && `${plural(e.cams.length, 'camera')} down`, e.locks.length && `${plural(e.locks.length, 'lock')} open`, e.cut.length && `the terminals lose ${plural(e.cut.length, 'device')}`].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()).concat('.') || 'Nothing changes.';

  function panel() {
    const opts = g.options(); const cut = opts.find((o) => o.kind === 'cut'); const hacks = opts.filter((o) => o.kind === 'hack'); const at = g.me().at; const term = g.terminals().find((t) => t.room === at);
    const where = (id) => (id.startsWith('cam') ? `Loop the camera in ${id === 'cam0' ? 'the vault room' : `room ${g.eyes().find((c) => c.id === id).room + 1}`}` : (() => { const d = g.doors().find((x) => x.id === id); return `Release the lock between rooms ${d.a + 1} and ${d.b + 1}`; })());
    clear(side,
      h('div', { class: 'meters' }, h('span', {}, 'Turn ', h('b', {}, g.turn)), h('span', {}, 'Alarms ', h('b', {}, `${g.alarms} of 3`)), h('span', {}, g.me().loot ? h('b', {}, 'Loot in hand') : 'No loot yet')),
      h('div', { class: 'lj-tabs' }, Object.entries(LAYERS).map(([k, l]) => h('button', { style: { '--c': l.color }, 'data-act': `layer-${k}`, 'aria-pressed': String(layer === k), onclick: () => { layer = k; refresh(); } }, l.name))),
      said && h('p', {}, said),
      h('div', { class: 'lj-do' },
        cut && h('button', { class: 'btn main', 'data-act': 'cut', onclick: () => doing(cut) }, 'Pull the breaker', h('small', {}, tell(g.whatIf(`brk${cut.breaker}`)))),
        hacks.map((o) => h('button', { class: 'btn', 'data-act': `hack-${o.id}`, onclick: () => doing(o) }, where(o.id))),
        term && !hacks.length && h('p', { class: 'quiet' }, 'This terminal reaches nothing right now.')),
      h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-act': 'wait', disabled: !!g.over, onclick: () => doing({ kind: 'wait' }) }, 'Wait'), h('button', { class: 'btn', 'data-act': 'hint', disabled: !!g.over, onclick: hint }, 'Hint'), h('button', { class: 'btn', 'data-act': 'restart', onclick: () => deal() }, 'Restart')));
    if (term && layer === 'building' && hacks.length) said ||= '';
  }
  function hint() {
    const p = solve(g.L, g.state()); if (!p) { ctx.toast('No clean way out from here. Restart, or risk an alarm.', 'bad'); return; }
    const m = p[0]; ctx.toast({ move: `Go to room ${m.to + 1}.`, wait: 'Wait a turn.', cut: 'Pull the breaker.', hack: 'Use the terminal.' }[m.kind]);
    if (m.kind === 'move') map.querySelector(`[data-id="${m.to}"] rect`)?.setAttribute('stroke-width', 8);
  }
  async function finish() {
    const won = g.over === 'won'; const sc = g.score(); if (sc > (ctx.best() ?? 0)) ctx.best(sc); const more = won && level < LEVELS.length - 1;
    await sleep(250); if (dead) return;
    const a = await ctx.dialog({ title: { won: 'Clean away', caught: 'A guard has you', sealed: 'The building is sealed' }[g.over], body: h('p', {}, won ? `${g.turn} turns and ${plural(g.alarms, 'alarm')}, for ${sc} points. The shortest silent way takes ${solve(g.L).length} turns.` : 'Watch the arrows: guards move after you do. A pulled breaker also pulls a guard off the beat.'),
      actions: [more ? { id: 'next', label: `Next: ${LEVELS[level + 1].name}`, main: true } : { id: 'again', label: 'Try again', main: true }, ...(more ? [{ id: 'again', label: 'Play it again' }] : [{ id: 'pick', label: 'Pick a job' }])] });
    if (dead) return;
    if (a === 'pick') { const b = await ctx.dialog({ title: 'Jobs', body: '', actions: LEVELS.map((l, i) => ({ id: String(i), label: l.name, main: i === level })) }); if (!dead) deal(b == null ? level : Number(b)); } else deal(a === 'next' ? level + 1 : level);
  }
  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal };
}
