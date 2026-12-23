import { h, s, clear, plural, dialog } from '../../lib/ui.js';
import { hash } from '../../lib/rng.js';
import { Grimoire, PACKS, TRAIT, TOTAL } from './logic.js';

/** A jar whose contents are coloured by its traits, so the shelf can be read at a glance. */
export function jar(x) {
  const [a, b = a, c] = x.traits.map((t) => TRAIT[t]); const k = hash(x.id) % 4;
  const body = ['M22 24v10L10 58q-3 12 9 12h26q12 0 9-12L42 34V24z', 'M20 24v8q-10 4-10 16v14q0 8 8 8h28q8 0 8-8V48q0-12-10-16v-8z', 'M24 24v12a18 18 0 1 0 16 0V24z', 'M14 28h36v34q0 8-8 8H22q-8 0-8-8z'][k]; const id = `j${hash(x.id)}`; const lip = k === 3 ? [12, 40] : [19, 26];
  const mark = { hot: 'M32 38q8 8 4 14a6 6 0 0 1-9-1q-1-5 5-13z', cold: 'M32 42v16M25 46l14 8M39 46l-14 8', living: 'M32 60V46M32 52q-9 0-9-9 9 0 9 9q0-9 9-9 0 9-9 9', loud: 'M25 46v8M30 42v16M35 45v10M40 48v4', sleepy: 'M37 57a9 9 0 1 1-4-15q-3 9 4 15z', bright: 'M32 42v4M32 56v4M23 51h4M37 51h4M26 45l3 3M35 54l3 3M38 45l-3 3M29 54l-3 3', sharp: 'M26 60l6-18 6 18z', old: 'M25 43h14l-6 8 6 9H25l6-9z' }[x.traits.find((t) => ['hot', 'cold', 'living', 'loud', 'sleepy', 'bright', 'sharp', 'old'].includes(t))];
  return s('svg', { viewBox: '4 8 56 66', 'aria-hidden': 'true' }, s('defs', {}, s('clipPath', { id }, s('path', { d: body }))), s('path', { d: body, fill: '#dff0e6', opacity: 0.35 }),
    s('g', { 'clip-path': `url(#${id})` }, s('rect', { x: 0, y: k === 3 ? 36 : 40, width: 64, height: 40, fill: a }), s('path', { d: 'M0 58q16-8 32 0t32 0v20H0z', fill: b }), c && s('circle', { cx: 24, cy: 50, r: 4, fill: c })),
    mark && s('path', { d: mark, fill: 'none', stroke: '#0d2d24', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), s('path', { d: body, fill: 'none', stroke: '#0a211a', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }), s('rect', { x: lip[0], y: 19, width: lip[1], height: 7, rx: 2, fill: '#c79a4b', stroke: '#0a211a', 'stroke-width': 2 }), s('rect', { x: lip[0] + 4, y: 12, width: lip[1] - 8, height: 8, rx: 2, fill: '#8a5f33', stroke: '#0a211a', 'stroke-width': 2 }));
}
const traits = (list) => list.map((t) => h('span', { class: 'gr-tr', style: { '--c': TRAIT[t] } }, h('i'), t));

export function start(ctx) {
  let g; let a = null; let b = null; let said = null; let bytes; let dead = false; let latest = null; let focus = null;
  const list = h('div', { class: 'gr-list' }); const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, h('div', { class: 'board' }, list), side));
  async function deal() {
    bytes ??= Object.fromEntries(await Promise.all(PACKS.map(async (p) => {
      const r = await fetch(new URL(`./packs/${p}.rl.txt`, import.meta.url)); // the bundle in base64: see scripts/paths.mjs
      if (!r.ok) throw new Error(`The ${p} book did not load (${r.status}).`);
      return [p, Uint8Array.from(atob((await r.text()).trim()), (c) => c.charCodeAt(0))];
    })));
    if (dead) return; g = new Grimoire(ctx.world(), { bytes, seed: ctx.newSeed() }); a = b = null; focus = null; latest = null; said = h('p', {}, 'Every order wants a thing, or a kind of thing. Tap two jars and mix them.'); draw();
  }
  function tap(id) { if (a === id) { a = b; b = null; } else if (b === id) b = null; else if (!a) a = id; else if (!b) b = id; else { a = id; b = null; } if (a) said = null; draw(); }

  function draw() {
    const shelf = g.shelf(); const by = new Map(shelf.map((x) => [x.id, x])); const top = list.scrollTop; const orders = g.orders();
    clear(list, h('div', { class: 'gr-orders' }, orders.map((o) => { const fit = shelf.find((x) => g.fits(o, x.id)); const r = o.thing && !fit && g.riddle(o.thing); return h('button', { class: fit ? 'can' : '', 'data-act': fit ? `give-${o.id}` : `order-${o.id}`, 'aria-pressed': String(focus === o.id), onclick: () => (fit ? give(o, fit) : (focus = o.id, said = h('p', {}, o.thing ? `The book says ${o.name} needs ${r.a.join(' and ')}, with ${r.b.join(' and ')}.` : `Anything ${o.traits.join(' and ')} will do.`), draw())) }, h('b', {}, o.name ?? `Something ${o.traits.join(' and ')}`), fit ? `Hand over the ${fit.name.toLowerCase()}` : r ? [traits(r.a), ' with ', traits(r.b)] : 'anything like that will do'); })),
      g.open.map((p) => h('section', { class: 'gr-shelf', style: { '--c': g.w.get(p).meta.color } }, h('h2', {}, g.w.get(p).meta.label), shelf.filter((x) => x.pack === p).map((x) => h('button', { class: `gr-jar ${latest === x.id ? 'new' : ''}`, 'data-id': x.id, 'aria-pressed': String(x.id === a || x.id === b), 'aria-label': `${x.name}, ${x.traits.join(' and ')}`, onclick: () => tap(x.id) }, jar(x), x.name)))));
    list.scrollTop = top;
    const slot = (id) => { const x = id && by.get(id); return h('button', { class: `gr-slot ${x ? 'on' : ''}`, onclick: () => x && tap(id), 'aria-label': x ? `Take out ${x.name}` : 'Empty' }, x ? [jar(x), x.name] : 'tap a jar'); };
    const one = a && !b ? by.get(a) : null; const from = one && g.origins(a);
    clear(side, h('div', { class: 'meters' }, h('span', {}, 'Orders ', h('b', {}, `${g.done} of ${TOTAL}`)), h('span', { class: 'gr-wicks', 'aria-label': plural(g.candles, 'candle') }, 'Candles ', h('b', { style: { marginRight: '6px' } }, g.candles), Array.from({ length: Math.min(18, g.candles) }, () => h('i')))),
      h('div', { class: 'gr-bench' }, slot(a), h('span', { style: { textAlign: 'center' } }, '+'), slot(b), h('button', { class: 'btn main', 'data-act': 'mix', disabled: !a || !b || !!g.over, onclick: mix }, 'Mix')),
      one ? h('div', {}, traits(one.traits), from.length > 0 && h('div', { class: 'quiet' }, `First made from ${from[0].from.join(' and ')}.`)) : a && b ? h('div', {}, traits(by.get(a).traits), ' + ', traits(by.get(b).traits)) : said, a && said,
      h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-act': 'hint', disabled: g.candles < 2 || !!g.over, onclick: hint }, 'Burn a candle for a hint')));
  }
  function mix() {
    const out = g.combine(a, b); if (!out) return; const names = new Map(g.shelf().map((x) => [x.id, x.name])); const pair = `${names.get(a)} and ${names.get(b)}`; latest = null;
    if (out.nothing) said = h('p', {}, out.again ? `${pair} still do nothing.` : `${pair} do nothing. A candle gutters out.`);
    else { latest = out.fresh ? out.id : null; const x = g.look([out.id]).get(out.id); said = h('div', {}, h('p', {}, out.fresh ? `${pair} make ` : `${pair} make more `, h('b', {}, out.name), '. ', out.borrowed && `The recipe is from ${g.w.get(out.pack).meta.label}, using something that book has never heard of.`), traits(x.traits)); }
    a = b = null; draw(); if (latest) list.querySelector(`[data-id="${latest}"]`)?.scrollIntoView({ block: 'nearest' }); if (g.over) finish();
  }
  async function give(o, x) {
    const out = g.deliver(o.id, x.id); if (!out) return; focus = null; said = h('p', {}, `The ${x.name.toLowerCase()} is on its way. Two fresh candles.`); draw();
    if (g.over) return finish();
    if (out.book) { said = h('p', {}, `${out.book} is open. Its recipes work on everything you already have.`); draw(); await ctx.dialog({ title: `You have earned ${out.book}`, body: h('p', {}, 'It opens as one more database, beside the others. Nothing in it was written with your shelf in mind, but a recipe only asks for traits.') }); }
  }
  function hint() {
    const o = g.orders().find((x) => x.id === focus) ?? g.orders()[0]; const x = g.buyHint(o.id); if (!x) return; const names = new Map(g.shelf().map((q) => [q.id, q.name]));
    if (x.have) said = h('p', {}, 'You already have what they want.'); else { [a, b] = x.mix; said = h('p', {}, `For ${o.name ?? `something ${o.traits.join(' and ')}`}: try ${names.get(a)} with ${names.get(b)}. ${x.left > 1 ? `${plural(x.left - 1, 'more mix', 'more mixes')} after that.` : 'That finishes it.'}`); } draw();
  }
  async function finish() {
    const sc = g.score(); if (sc > (ctx.best() ?? 0)) ctx.best(sc); const n = g.save.val('MATCH (f:Found) RETURN count(f)');
    await dialog(ctx.shell, { title: g.over === 'won' ? 'The last order is filled' : 'The candles are out', body: h('p', {}, `${plural(g.done, 'order')} filled and ${plural(n, 'thing')} on the shelf, for ${sc} points. The four books never changed. Everything you did is in your notes.`), actions: [{ id: 'again', label: 'Start again', main: true }] });
    if (!dead) deal();
  }
  deal().catch((e) => { globalThis.__arcade.errors.push(String(e)); clear(ctx.stage, h('p', { class: 'waking' }, e.message)); });
  return { destroy() { dead = true; }, get logic() { return g; }, deal, draw };
}
