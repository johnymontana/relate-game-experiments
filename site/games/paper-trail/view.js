import { h, s, clear, tappable, plural, sleep } from '../../lib/ui.js';
import { face } from '../../lib/art.js';
import { rng } from '../../lib/rng.js';
import { PaperTrail, CASES, AGENCIES } from './logic.js';

const ICON = {
  phone: 'M-6-7q-3 2-1 6t6 6 6-1l-3-4-3 1q-3-2-3-4l2-2-2-4z', plate: 'M-9-5h18v10h-18zM-5 0h10', address: 'M-8 0L0-8 8 0M-6-1v8h12v-8', account: 'M-9-5h18v10h-18zM-9-1h18', place: 'M0 8q-7-8-7-11a7 7 0 0 1 14 0q0 3-7 11z', suspect: '',
};
const size = (c) => (c.kind === 'suspect' ? [84, 92] : [Math.max(96, c.id.length * 8.4 + 40), 34]);
const COLOR = { ...Object.fromEntries(Object.entries(AGENCIES).map(([k, a]) => [k, a.color])), police: '#777' };

export function start(ctx) {
  let g; let level = Math.min(ctx.save('level') ?? 0, CASES.length - 1); let sel = null; let dead = false; let pos = new Map(); let hot = new Set(); let said = '';
  const sheet = s('svg', { role: 'group', 'aria-label': 'Case board' }); const roll = h('div', { class: 'pt-scroll' }, sheet);
  const map = h('div', { class: 'board' }, roll); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  let vw = 0; let vh = 0;
  const ro = new ResizeObserver(() => { const r = map.getBoundingClientRect(); if (Math.abs(r.width - vw) > 40) { vw = r.width; vh = r.height; if (g) { settle(400); draw(); } } else { vw = r.width; vh = r.height; } });
  // Mouse drag pans; touch already scrolls.
  let grab = null;
  roll.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') grab = [e.clientX + roll.scrollLeft, e.clientY + roll.scrollTop]; });
  const drag = (e) => { if (grab) { roll.scrollLeft = grab[0] - e.clientX; roll.scrollTop = grab[1] - e.clientY; } }; const drop = () => { grab = null; };
  addEventListener('pointermove', drag); addEventListener('pointerup', drop);

  function deal(l = level) {
    level = l; ctx.save('level', l); g = new PaperTrail(ctx.world(), { level, seed: ctx.newSeed() }); pos = new Map(); hot = new Set(); sel = g.lead;
    said = `Someone paid for ${g.rules.what} to be stolen. This car was at ${g.rules.where} at the time. Start with it.`;
    const b = map.getBoundingClientRect(); vw = b.width; vh = b.height; settle(500); draw(); panel(); focus(sel);
  }

  /** Cards push each other apart, strings pull. Runs to rest at once, so nothing wobbles while you read. */
  function settle(steps) {
    const cards = g.cards(); const ties = g.strings(); const r = rng(cards.length * 7 + 3); 
    const area = cards.length * 122 * 108; let W = Math.max(vw, Math.sqrt(area * (vw / vh))); let H = Math.max(vh, area / W);
    cards.forEach((c, i) => { if (pos.has(c.id)) return; const t = ties.find((q) => (q.a === c.id && pos.has(q.b)) || (q.b === c.id && pos.has(q.a))); const p = t && pos.get(t.a === c.id ? t.b : t.a); pos.set(c.id, p ? { x: p.x + r.next() * 60 - 30, y: p.y + r.next() * 60 - 30 } : { x: W * (0.15 + 0.7 * r.next()), y: H * (0.15 + 0.7 * r.next()) }); });
    for (let n = 0; n < steps; n++) {
      const heat = Math.max(0, 1 - n / (steps * 0.75)); // the last quarter only untangles overlaps
      const f = new Map(cards.map((c) => [c.id, [0, 0]]));
      for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
        const a = pos.get(cards[i].id); const b = pos.get(cards[j].id); const [w1, h1] = size(cards[i]); const [w2, h2] = size(cards[j]);
        const dx = b.x - a.x || 0.1; const dy = b.y - a.y || 0.1; const ox = (w1 + w2) / 2 + 14 - Math.abs(dx); const oy = (h1 + h2) / 2 + 20 - Math.abs(dy); let px = 0; let py = 0;
        if (ox > 0 && oy > 0) { if (ox / (w1 + w2) < oy / (h1 + h2)) px = Math.sign(dx) * ox * 0.5; else py = Math.sign(dy) * oy * 0.5; } else { const d = Math.hypot(dx, dy); if (d < 230) { const k = heat * (1 - d / 230) * 5; px = (dx / d) * k; py = (dy / d) * k; } }
        f.get(cards[i].id)[0] -= px; f.get(cards[i].id)[1] -= py; f.get(cards[j].id)[0] += px; f.get(cards[j].id)[1] += py;
      }
      for (const t of ties) { const a = pos.get(t.a); const b = pos.get(t.b); const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; const k = Math.min(12, (d - 84) * 0.09) * heat; const px = ((b.x - a.x) / d) * k; const py = ((b.y - a.y) / d) * k; f.get(t.a)[0] += px; f.get(t.a)[1] += py; f.get(t.b)[0] -= px; f.get(t.b)[1] -= py; }
      for (const c of cards) { const p = pos.get(c.id); const v = f.get(c.id); v[0] += (W / 2 - p.x) * 0.006 * heat; v[1] += (H / 2 - p.y) * 0.006 * heat; p.x += v[0] * 0.6; p.y += v[1] * 0.6; }
    }
    // The sheet grows to fit the cards, never the other way round.
    const edge = (f, k) => f(...cards.map((c) => pos.get(c.id)[k] + (f === Math.min ? -1 : 1) * (size(c)[k === 'x' ? 0 : 1] / 2 + 14)));
    const x0 = edge(Math.min, 'x'); const y0 = edge(Math.min, 'y'); const w = edge(Math.max, 'x') - x0; const hh = edge(Math.max, 'y') - y0; W = Math.max(vw, w); H = Math.max(vh, hh);
    for (const c of cards) { const p = pos.get(c.id); p.x += (W - w) / 2 - x0; p.y += (H - hh) / 2 - y0; }
    sheet.setAttribute('width', W); sheet.setAttribute('height', H); sheet.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  function draw() {
    const cards = g.cards(); const ties = g.strings(); const red = new Set(); // strings on a path from the lead to a suspect
    for (const who of g.suspects) { const p = g.trail(who); p?.slice(1).forEach((x, i) => red.add([p[i], x].sort().join('|'))); }
    const seen = new Set();
    clear(sheet,
      ties.map((t) => { const key = [t.a, t.b].sort().join('|'); if (seen.has(key)) return null; seen.add(key); const a = pos.get(t.a); const b = pos.get(t.b); const on = red.has(key); const near = sel === t.a || sel === t.b; const sag = Math.min(26, Math.hypot(a.x - b.x, a.y - b.y) * 0.12);
        return s('path', { d: `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + sag} ${b.x} ${b.y}`, fill: 'none', stroke: on ? '#e0201b' : near ? '#fff' : '#5b3f20', 'stroke-width': on ? 4 : near ? 3 : 2 }); }),
      cards.map((c) => { const p = pos.get(c.id); const [w, hh] = size(c); const on = sel === c.id; const tilt = ((c.id.length * 37 + c.id.charCodeAt(c.id.length - 1)) % 5) - 2;
        return s('g', { ...tappable(`${c.kind} ${c.id}`, () => { sel = c.id; draw(); panel(); }, { 'data-id': c.id }), transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${tilt * 0.7})` },
          s('rect', { x: -w / 2 + 2, y: -hh / 2 + 3, width: w, height: hh, fill: '#5b3f20', opacity: 0.5 }),
          s('rect', { x: -w / 2, y: -hh / 2, width: w, height: hh, fill: c.kind === 'place' ? '#2c2622' : hot.has(c.id) ? '#ffef9e' : '#fff', stroke: on ? '#e0201b' : 'none', 'stroke-width': 4 }),
          c.kind === 'suspect' ? [s('rect', { x: -34, y: -40, width: 68, height: 58, fill: '#cfd6d2' }), s('svg', { x: -34, y: -40, width: 68, height: 58, viewBox: '-30 -28 60 52' }, face(c.id, { mood: 'sour' })), s('text', { class: 'pt-text', y: 36, style: { fontSize: '12.5px' } }, c.id.replace(/^(\w)\w+/, '$1.'))]
            : [s('path', { d: ICON[c.kind], transform: `translate(${-w / 2 + 15} 0)`, fill: 'none', stroke: c.kind === 'place' ? '#fff' : '#6b5b4d', 'stroke-width': 2, 'stroke-linejoin': 'round' }), s('text', { class: 'pt-text', x: 11, y: 5, style: c.kind === 'place' ? { fill: '#fff' } : {} }, c.id)],
          s('circle', { cy: -hh / 2 + 1, r: 4, fill: '#e0201b', stroke: '#7d0f0c', 'stroke-width': 1 })); }));
  }
  const focus = (id) => { const p = pos.get(id); if (p) { roll.scrollLeft = p.x - vw / 2; roll.scrollTop = p.y - vh / 2; } };

  function ask(agency) {
    const out = g.ask(agency, sel); if (!out) return; const was = said; hot = new Set(out.fresh);
    said = out.found ? `${AGENCIES[agency].name}: ${plural(out.found, 'fact')}, ${out.fresh.length ? `${out.fresh.length} new on the board` : 'nothing new'}.` : `${AGENCIES[agency].name} has nothing on this.`;
    settle(260); draw(); panel();
    for (const p of out.proof) if (p.money || p.call) { const key = `${p.who}${!!p.money}${!!p.call}`; if (!was.includes(key) && !told.has(key)) { told.add(key); ctx.toast(`The string reaches ${p.who}.`, 'good'); } }
    if (!g.warrants) ctx.toast('That was the last warrant. Time to name someone.');
    if (sel) focus(sel);
  }
  const told = new Set();

  function panel() {
    const card = sel && g.cards().find((c) => c.id === sel); const proofs = g.proofs();
    const head = h('div', { class: 'meters' }, h('span', {}, 'Warrants ', h('b', {}, g.warrants)), h('span', {}, h('b', {}, g.rules.name)));
    if (!card) {
      clear(side, head, h('p', {}, said), h('div', { class: 'pt-row' }, proofs.map((p) => h('button', { 'data-act': `who-${p.who.split(' ')[0]}`, onclick: () => { sel = p.who; draw(); panel(); focus(sel); } }, p.who, h('i', { class: p.call ? 'on' : '' }, 'call'), h('i', { class: p.money ? 'on' : '' }, 'money')))));
      return;
    }
    const facts = g.strings().filter((t) => t.a === sel || t.b === sel);
    const asks = Object.keys(AGENCIES).filter((a) => AGENCIES[a].takes.includes(card.kind));
    const proof = proofs.find((p) => p.who === sel);
    clear(side, head, h('h2', {}, card.id), said && h('p', { class: 'quiet' }, said),
      h('ul', { class: 'pt-facts' }, facts.map((t) => h('li', { style: { '--c': COLOR[t.src] ?? '#777' } }, t.type === 'SAME' ? `${t.note} (${t.a === sel ? t.b : t.a})` : t.a === sel ? `${t.note}: ${t.b}` : `${t.type === 'PAID' ? `was ${t.note}` : t.note}, by ${t.a}`))),
      asks.length > 0 && h('div', { class: 'pt-ask' }, asks.map((a) => h('button', { class: 'btn', style: { '--c': AGENCIES[a].color }, 'data-act': `ask-${a}`, disabled: !g.canAsk(a, sel), onclick: () => ask(a) }, `Ask ${AGENCIES[a].short.toLowerCase()}`))),
      proof && [h('p', {}, proof.call ? `Call: a line tied to them ${proof.call.note}.` : 'No call to the driver yet.', h('br'), proof.money ? `Money: an account tied to them ${proof.money.note}.` : 'No payment to the driver yet.'), h('button', { class: 'btn main', 'data-act': 'accuse', disabled: !!g.over, onclick: () => accuse(sel) }, `Charge ${sel}`)],
      h('button', { class: 'btn', 'data-act': 'suspects', onclick: () => { sel = null; draw(); panel(); } }, 'All suspects'));
  }

  async function accuse(who) {
    const ok = await ctx.dialog({ title: `Charge ${who}?`, body: h('p', {}, 'You only get one. A night call and a large payment together make a case nobody can argue with.'), actions: [{ id: 'yes', label: 'Charge them', main: true }, { id: 'no', label: 'Keep looking' }] });
    if (ok !== 'yes' || dead) return;
    const out = g.accuse(who); const sc = g.score(); if (sc > (ctx.best() ?? 0)) ctx.best(sc);
    await sleep(200); if (dead) return; const more = out.right && level < CASES.length - 1;
    const a = await ctx.dialog({ title: out.right ? ['', 'Right, but thin', 'A solid case', 'Watertight'][out.stars] : 'The wrong name', body: [h('p', {}, out.right ? `${who} paid for it. You proved ${['nothing beyond the name', 'one of the two links', 'both the call and the money'][out.stars - 1]}, with ${plural(g.warrants, 'warrant')} left. Score ${sc}.` : `It was ${g.boss.name}. The call came from ${g.real.burner} and the money from ${g.real.biz}.`)],
      actions: [more ? { id: 'next', label: `Next: ${CASES[level + 1].name}`, main: true } : { id: 'again', label: 'New case', main: true }, ...(more ? [{ id: 'again', label: 'New case' }] : [])] });
    if (!dead) { told.clear(); deal(a === 'next' ? level + 1 : level); }
  }
  ro.observe(map); deal();
  return { destroy() { dead = true; ro.disconnect(); removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); }, get logic() { return g; }, deal };
}
