import { h, s, clear, plural } from '../../lib/ui.js';
import { Studbook, GENES, GOAL } from './logic.js';

const rec = (g) => g === g.toLowerCase(); const shows = (d, k) => { const [D, r] = Object.values(GENES[k]); return rec(d[k]) ? r : D; };
const pct = (f) => `${Math.round(f * 1000) / 10}%`;

/** A dragon drawn from its genes. */
export function drake(d) {
  const c = d.color; const dark = `color-mix(in srgb, ${c}, #1a0506 45%)`; const pale = `color-mix(in srgb, ${c}, #fff0cf 45%)`; const fire = rec(d.fire) ? ['#3f7fd0', '#bfe3ff'] : ['#d8452a', '#ffd257'];
  return s('svg', { viewBox: '0 0 120 84', 'aria-hidden': 'true' },
    rec(d.wing) ? s('path', { d: 'M52 44C44 26 30 12 10 6c8 8 10 14 9 20 8 0 12 4 13 9 7-2 12 2 20 9z', fill: dark }) : s('path', { d: 'M54 44C52 24 44 10 28 3c1 9-2 15-8 19 7 1 10 5 10 11 6-2 10 1 11 6 4-1 8 1 13 5z', fill: dark }),
    s('path', { d: 'M44 58c-12 2-20 10-30 10-5 0-8-3-8-6l-5 5 6 9c16 4 28-4 38-10z', fill: c }),
    s('path', { d: 'M38 56c0-12 12-18 26-16 8 1 12-3 13-12 1-10 8-17 19-16l12 6-2 5-13 1c-4 1-5 5-5 11 0 16-8 30-26 31-14 1-24-2-24-10z', fill: c }),
    s('path', { d: 'M48 62c10 4 22 1 28-8 4-6 5-12 6-19-6 3-6 10-12 15-7 6-16 5-22 12z', fill: pale }),
    rec(d.scale) && [[56, 48], [64, 46], [72, 41], [78, 32], [82, 23], [50, 54], [28, 64], [38, 60]].map(([x, y], i) => s('path', { d: `M${x} ${y - 4}l3.4 4-3.4 4-3.4-4z`, fill: ['#ffe07a', '#9ff0e0', '#ffb3c7'][i % 3], stroke: dark, 'stroke-width': 0.8 })),
    rec(d.wing) ? s('path', { d: 'M58 44C56 26 48 12 34 2c5 10 5 16 3 21 8 1 10 6 10 11 5-1 8 4 11 10z', fill: pale, stroke: dark, 'stroke-width': 1.5 }) : s('path', { d: 'M60 45C64 26 60 10 48 0c0 9-5 14-12 17 7 2 9 7 8 13 6-1 9 3 9 8 3 1 5 4 7 7z', fill: pale, stroke: dark, 'stroke-width': 1.5 }),
    s('path', { d: 'M50 64l-3 14h9l2-11zM66 63l1 15h9l-3-18z', fill: dark }),
    rec(d.horn) ? s('path', { d: 'M91 14c-7-7-15-3-14 4 1 5 8 5 8 0', fill: 'none', stroke: '#f7ead0', 'stroke-width': 4, 'stroke-linecap': 'round' }) : s('path', { d: 'M90 13L78 2l6 14z', fill: '#f7ead0', stroke: dark, 'stroke-width': 1 }),
    s('circle', { cx: 97, cy: 16, r: 2, fill: '#fff' }), s('circle', { cx: 97.6, cy: 16, r: 1, fill: '#000' }),
    s('path', { d: 'M107 22c6 0 9 4 12 9-6-1-10 1-14-3z', fill: fire[0] }), s('path', { d: 'M108 23c4 1 6 2 8 5-4 0-7 0-9-2z', fill: fire[1] }));
}

export function start(ctx) {
  let g; let him = null; let her = null; let stock = null; let checked = new Map(); let dead = false; let said = '';
  const list = h('div', { class: 'sb-list' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, h('div', { class: 'board' }, list), side));
  function deal() { g = new Studbook(ctx.world(), { seed: ctx.newSeed() }); him = her = stock = null; checked = new Map(); said = 'Tap one of your males and one of your females to plan a hatching.'; draw(); }

  const card = (d, on, tap, extra = {}) => h('button', { class: 'sb-card', 'data-id': d.id, 'aria-pressed': String(on), onclick: tap, ...extra }, h('span', { class: 'sex', 'aria-label': d.sex === 'M' ? 'male' : 'female' }, d.sex === 'M' ? '\u2642\uFE0E' : '\u2640\uFE0E'), drake(d), h('b', {}, d.name), extra.sub);
  const want = (o) => Object.entries(o.want).map(([k, v]) => (v === v.toLowerCase() ? Object.values(GENES[k])[1] : Object.values(GENES[k])[0])).join(', ');

  function draw() {
    const own = g.dragons(); const market = g.market(); const live = (id) => own.find((d) => d.id === id); if (him && !live(him)) him = null; if (her && !live(her)) her = null; if (stock && !market.some((m) => m.id === stock)) stock = null;
    const picked = [live(him), live(her)].filter(Boolean); const one = picked.length === 1 ? picked[0] : null; const top = list.scrollTop;
    clear(list,
      h('h2', {}, 'Buyers'), h('div', { class: 'sb-orders' }, g.orders.map((o) => { const fit = own.filter((d) => g.fits(o, d)); const ready = one && fit.includes(one) ? one : null; return h('button', { class: `sb-order ${ready ? 'fit' : ''}`, 'data-act': ready ? 'sell' : `order-${o.id}`, onclick: () => (ready ? sell(o, ready) : ctx.toast(fit.length ? `${fit.map((d) => d.name).join(', ')} would do. Tap one, then this buyer.` : `Nobody you own fits. They want kinship under ${pct(o.purity)}.`)) }, h('b', {}, `${o.pay} coins`), want(o), ready ? h('div', {}, `Sell ${ready.name}`) : fit.length > 0 && h('div', {}, `${plural(fit.length, 'dragon')} would do`)); })),
      h('h2', {}, 'Your stable'), h('div', { class: 'sb-grid' }, own.map((d) => card(d, d.id === him || d.id === her, () => { stock = null; if (d.sex === 'M') him = him === d.id ? null : d.id; else her = her === d.id ? null : d.id; said = ''; draw(); }, { 'data-spent': String(g.bred.has(d.id)) }))),
      h('h2', {}, 'For sale'), h('div', { class: 'sb-grid' }, market.map((d) => card(d, stock === d.id, () => { stock = stock === d.id ? null : d.id; said = ''; draw(); }, { sub: h('span', {}, `${d.price} from ${d.house}`) }))));
    list.scrollTop = top; panel(own, market);
  }

  /** Three generations, drawn from whichever book is being read. Shared ancestors are marked. */
  function tree(id, db, mark) {
    const rows = g.tree(id, db); const W = 300; const cw = W / 4; const at = new Map();
    const y = (via) => { let lo = 0; let hi = 1; for (const r of via) { const m = (lo + hi) / 2; if (r === 'sire') hi = m; else lo = m; } return (lo + hi) / 2; };
    for (const r of rows) at.set(r.via.join(), [4 + r.via.length * cw, 8 + y(r.via) * 150]);
    return s('svg', { class: 'sb-tree', viewBox: `0 0 ${W} 166` }, rows.map((r) => { const [x, yy] = at.get(r.via.join()); const up = r.via.length && at.get(r.via.slice(0, -1).join()); return [up && s('path', { d: `M${up[0] + cw - 12} ${up[1]}H${x - 4}V${yy}H${x}`, fill: 'none', stroke: '#e8b93f', 'stroke-width': 1.5 })]; }),
      rows.map((r) => { const [x, yy] = at.get(r.via.join()); const hit = mark.has(r.name); return s('g', {}, s('rect', { x, y: yy - 8.5, width: cw - 12, height: 17, rx: 3, fill: hit ? '#e0503c' : '#f3e0b5' }), s('text', { x: x + (cw - 12) / 2, y: yy + 4.5, 'text-anchor': 'middle', style: { fontSize: r.via.length > 2 ? '13px' : '15px', ...(hit ? { fill: '#fff' } : {}) } }, r.name)); }));
  }
  const risk = (k) => { const cold = Math.min(0.9, k.f * 2.4); return [h('div', {}, `Kinship ${pct(k.f)}, so ${cold < 0.02 ? 'almost no' : `about ${Math.round(cold * 100)} in 100`} chance of a cold egg.`), h('div', { class: 'sb-risk', style: { '--c': cold > 0.4 ? '#e0503c' : cold > 0.12 ? '#e8b93f' : '#7fb08a' } }, h('i', { style: { width: `${Math.max(3, cold * 100)}%` } })), k.via.length > 0 && h('div', { class: 'quiet' }, `Through ${k.via.slice(0, 4).join(', ')}.`)]; };
  const genes = (d) => h('div', { class: 'chips' }, Object.keys(GENES).map((k) => h('span', { class: 'chip' }, shows(d, k), !rec(d[k]) && d[k] !== d[k].toUpperCase() && h('span', { class: 'quiet' }, `carries ${Object.values(GENES[k])[1].split(' ')[0]}`))));

  function panel(own, market) {
    const head = h('div', { class: 'meters' }, h('span', {}, 'Season ', h('b', {}, `${g.season} of ${g.seasons}`)), h('span', {}, 'Coins ', h('b', {}, g.coins)), h('span', {}, 'Renown ', h('b', {}, `${g.renown} of ${GOAL}`)));
    const next = h('button', { class: 'btn', 'data-act': 'season', onclick: season }, 'Next season'); const m = own.find((d) => d.id === him); const f = own.find((d) => d.id === her); const q = market.find((d) => d.id === stock); let body;
    if (q) {
      const mate = q.sex === 'M' ? f : m; const lies = checked.get(q.id); const k = mate && g.tryOn(q.house, q.id, mate.id);
      body = [h('h2', {}, `${q.name}, sold by ${q.house}`), genes(q),
        lies && h('p', {}, lies.length ? lies.map((x) => `Forged. The Crown says ${x.child}’s ${x.role} was ${x.real}, not ${x.told}.`).join(' ') : 'The Crown knows of nothing wrong here.'),
        k ? h('div', {}, h('b', {}, `With ${mate.name}: `), risk(k)) : h('p', { class: 'quiet' }, `Tap one of your ${q.sex === 'M' ? 'females' : 'males'} to compare bloodlines before you pay.`),
        h('div', { class: 'acts' }, h('button', { class: 'btn main', 'data-act': 'buy', disabled: q.price > g.coins || own.length >= 9, onclick: () => { if (g.buy(q.house, q.id, lies ?? [])) { said = `${q.name} is yours. The pedigree is now in your book.`; stock = null; draw(); } } }, `Buy for ${q.price}`), !lies && h('button', { class: 'btn', 'data-act': 'check', disabled: g.coins < 3, onclick: () => { const bad = g.check(q.house, q.id); checked.set(q.id, bad); if (bad.length) ctx.toast('That pedigree is forged.', 'bad'); draw(); } }, 'Ask the Crown (3)')), tree(q.id, g.houses[q.house], new Set(lies?.length ? lies.map((x) => x.told) : k?.via ?? []))];
    } else if (m && f) {
      const k = g.kinship(m.id, f.id); const spent = g.bred.has(m.id) || g.bred.has(f.id); const odds = g.orders.map((o) => [o, g.odds(o, m.id, f.id)]).filter(([, p]) => p > 0);
      body = [h('h2', {}, `${m.name} and ${f.name}`), risk(k),
        h('div', {}, odds.length ? odds.map(([o, p]) => h('div', {}, `${Math.round(p * 100)} in 100 for ${want(o)}${k.f > o.purity ? ', but too inbred for that buyer' : ''}`)) : 'Their foals would suit none of today’s buyers.'),
        h('button', { class: 'btn main', 'data-act': 'breed', disabled: spent || own.length >= 9 || !!g.over, onclick: () => breed(m, f) }, spent ? 'One of them has bred this season' : own.length >= 9 ? 'The stable is full' : 'Breed them'), k.via.length > 0 && [tree(m.id, g.yours, new Set(k.via)), tree(f.id, g.yours, new Set(k.via))]];
    } else if (m || f) { const d = m ?? f; body = [h('h2', {}, d.name), genes(d), h('p', { class: 'quiet' }, `Own kinship ${pct(d.f)}. Now tap a ${d.sex === 'M' ? 'female' : 'male'}, or a buyer who would take ${d.name}.`), h('button', { class: 'btn', 'data-act': 'release', onclick: () => { g.release(d.id); draw(); } }, 'Let go for 4 coins'), tree(d.id, g.yours, new Set())]; }
    clear(side, head, said && h('p', {}, said), next, body);
  }
  function breed(m, f) {
    const out = g.breed(m.id, f.id); if (!out) return;
    if (out.cold) { said = `${m.name} and ${f.name}: the egg was cold.${out.f > g.kinship(m.id, f.id).f + 0.01 ? ' They were closer kin than your book says. Somebody’s pedigree is false.' : ''}`; ctx.toast('A cold egg.', 'bad'); } else { said = `${out.foal.name} has hatched: ${Object.keys(GENES).filter((k) => rec(out.foal[k])).map((k) => shows(out.foal, k)).join(', ') || 'no rare traits'}.`; ctx.toast(`${out.foal.name} has hatched.`, 'good'); }
    him = her = null; draw();
  }
  function sell(o, d) { if (g.sell(o.id, d.id)) { ctx.toast(`${d.name} sold for ${o.pay} coins.`, 'good'); said = ''; draw(); } }
  async function season() {
    if (g.over) return finish(); const news = g.nextSeason(); said = news.join(' ') || `Season ${g.season}. New buyers have come.`; him = her = null; draw(); if (g.over) finish(); return null;
  }
  async function finish() {
    if (g.renown > (ctx.best() ?? 0)) ctx.best(g.renown); const n = g.yours.counts();
    await ctx.dialog({ title: g.over === 'won' ? 'A house of note' : g.coins < 0 ? 'The feed bill won' : 'A quiet eight seasons', body: h('p', {}, `You earned ${g.renown} renown of ${GOAL}. Your studbook holds ${n.nodes} dragons and ${n.rels} parent links, copied from ${plural(g.w.total.crossings, 'crossing')} between books.`), actions: [{ id: 'again', label: 'New stable', main: true }] });
    if (!dead) deal();
  }
  deal();
  return { destroy() { dead = true; }, get logic() { return g; }, deal, draw };
}
