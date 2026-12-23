import { h, s, clear, board, tappable, sleep, calm, plural } from '../../lib/ui.js';
import { face } from '../../lib/art.js';
import { SmallTalk, LEVELS, TRAITS } from './logic.js';

export function start(ctx) {
  let g; let level = ctx.save('level') ?? 0; let turn = ctx.save('turn') ?? 0; let pick = null; let busy = false; let dead = false;
  const map = h('div', { class: 'board' });
  const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, map, side));
  const fx = s('g', {});
  const paint = board(map, draw, { role: 'group', 'aria-label': 'Village map' });

  function deal(l = level, nextSeed = false) {
    level = l; if (nextSeed) turn++;
    ctx.save('level', level); ctx.save('turn', turn);
    const L = LEVELS[level];
    g = new SmallTalk(ctx.world(), { level, seed: ctx.seed ?? L.seeds[turn % L.seeds.length] });
    pick = null; busy = false;
    refresh();
  }
  const refresh = () => { paint(); panel(); };

  let at = () => [0, 0];
  function draw(w, hh) {
    if (!g) return [];
    const wide = w > hh * 1.15;
    const px = 46; const top = 58; const bot = 44;
    at = (p) => { const [x, y] = wide ? [p.x, p.y] : [p.y, p.x]; return [px + x * (w - px * 2), top + y * (hh - top - bot)]; };
    const lead = g.lead();
    const roads = g.village.q('MATCH (a:Villager)-[:FRIEND]->(b:Villager) RETURN a.id AS a, b.id AS b');
    const tonight = g.over ? [] : g.people.flatMap((p) => g.willTell(p.id).map((b) => [p.id, b]));
    const pos = (id) => at(g.byId.get(id));
    const belief = g.belief();
    return [
      s('path', { d: `M0 ${hh * 0.62}C${w * 0.3} ${hh * 0.5} ${w * 0.6} ${hh * 0.74} ${w} ${hh * 0.58}V${hh}H0z`, fill: '#1d483f' }),
      s('path', { d: `M0 ${hh * 0.3}C${w * 0.25} ${hh * 0.38} ${w * 0.7} ${hh * 0.16} ${w} ${hh * 0.32}V0H0z`, fill: '#2c6356' }),
      s('circle', { cx: w - 40, cy: 34, r: 17, fill: '#fbeec2' }), s('circle', { cx: w - 33, cy: 29, r: 15, fill: '#2c6356' }),
      roads.map(({ a, b }) => { const [x1, y1] = pos(a); const [x2, y2] = pos(b); return s('line', { class: 'st-road', x1, y1: y1 + 14, x2, y2: y2 + 14 }); }),
      tonight.map(([a, b]) => { const [x1, y1] = pos(a); const [x2, y2] = pos(b); const dx = x2 - x1; const dy = y2 - y1; const d = Math.hypot(dx, dy); const k = 30 / d; return s('path', { class: 'st-tonight', d: `M${x1 + dx * k} ${y1 + dy * k}L${x2 - dx * k} ${y2 - dy * k}` }); }),
      g.people.map((p) => {
        const [x, y] = at(p); const knows = g.knows(p.id); const mag = p.id === g.magistrate;
        const roof = mag ? '#d9563b' : knows ? '#ffc857' : '#3b2b26';
        return s('g', { transform: `translate(${x} ${y})`, ...tappable(`${p.name}, ${TRAITS[p.trait][0]}${knows ? ', has heard the tale' : ''}`, () => { pick = p.id; refresh(); }, { 'data-id': p.id }) },
          s('circle', { r: 31, fill: 'transparent' }),
          pick === p.id && s('circle', { class: 'st-pick', r: 33, cy: 2 }),
          s('path', { d: 'M-26 20v-24h34v24z', fill: '#e9d3a4' }), s('path', { d: 'M-31-3l22-21 22 21z', fill: roof }),
          s('rect', { x: -21, y: 1, width: 9, height: 9, fill: knows ? '#fff1b8' : '#7b5b3a' }),
          s('g', { transform: 'translate(10 6) scale(.82)' }, face(p.name, { hat: mag ? 'wig' : undefined, mood: knows ? 'happy' : 'calm' })),
          knows && s('g', { transform: 'translate(25 -21)' }, s('path', { d: 'M-12-9h24v16h-13l-7 7v-7h-4z', fill: '#fff' }), [-6, 0, 6].map((cx) => s('circle', { cx, cy: -1, r: 2, fill: '#173a35' }))),
          mag && s('g', { transform: 'translate(-9 -36)' }, Array.from({ length: belief.need }, (_, i) => s('circle', { cx: (i - (belief.need - 1) / 2) * 13, r: 5, fill: i < belief.score ? '#ffc857' : 'none', stroke: '#fdf3da', 'stroke-width': 2 }))),
          lead === p.id && s('g', { transform: 'translate(-24 8) scale(.8)' }, s('circle', { r: 20, cy: 2, fill: '#ffe9a3', opacity: 0.35 }), face('Constable Bram', { hat: 'helm', mood: 'sour' })),
          s('text', { class: 'st-name', y: 38 }, p.name));
      }), fx];
  }

  function chain(names, id) {
    return h('div', { class: 'st-chain' }, names.map((n, i) => [i > 0 && h('span', {}, 'told'), h('b', { class: n === 'You' ? 'you' : i === 0 && id === g.magistrate ? 'root' : '' }, n)]));
  }

  function panel() {
    const p = pick && g.byId.get(pick); const b = g.belief();
    clear(side,
      h('div', { class: 'meters' },
        h('span', {}, 'Day ', h('b', {}, `${Math.min(g.day, g.rules.days)} of ${g.rules.days}`)),
        h('span', {}, 'Favours ', h('b', {}, g.acts)),
        h('span', {}, 'Magistrate ', h('b', {}, `${b.score} of ${b.need}`))),
      p ? person(p) : h('p', {}, 'Tap a villager. Whisper to someone far from the magistrate and let the village carry it to her.'),
      h('div', { class: 'acts' },
        p && p.id !== g.magistrate && h('button', { class: 'btn', 'data-act': 'whisper', disabled: busy || !g.canWhisper(p.id), onclick: () => act('whisper') }, 'Whisper the tale'),
        p && p.id !== g.magistrate && h('button', { class: 'btn', 'data-act': 'muddle', disabled: busy || !g.canMuddle(p.id), onclick: () => act('muddle') }, 'Muddle their memory'),
        h('button', { class: 'btn main', 'data-act': 'night', disabled: busy || !!g.over, onclick: night }, 'Let night fall')));
  }

  function person(p) {
    const [t, what] = TRAITS[p.trait]; const chains = g.chains(p.id); const next = g.willTell(p.id); const mag = p.id === g.magistrate;
    const near = !mag && g.village.val('MATCH (:Villager {id: $m})-[:FRIEND]-(x:Villager {id: $id}) RETURN count(x) AS c', { m: g.magistrate, id: p.id }) > 0;
    const b = g.belief();
    return [
      h('div', { class: 'st-head' }, s('svg', { viewBox: '-22 -26 44 50' }, face(p.name, { hat: mag ? 'wig' : undefined })), h('div', {}, h('h2', {}, p.name), h('p', { class: 'quiet' }, `${t}. ${what}`))),
      mag && h('p', {}, `She has heard it from ${plural(b.doors, 'person', 'people')}, and it traces back to ${plural(b.roots.length, 'first teller')}. She needs ${b.need} of each.`),
      near && h('p', { class: 'quiet' }, 'A friend of the magistrate. They would ask who you are, so you cannot whisper here.'),
      chains.length > 0 && h('div', {}, h('p', { class: 'quiet' }, `In ${p.name}’s head:`), chains.map((c) => chain(c, p.id))),
      !chains.length && g.knows(p.id) && h('p', {}, 'Knows the tale but not who told it. A trail that stops here stops for good.'),
      next.length > 0 && h('p', {}, `Tonight: will tell ${next.map((i) => g.byId.get(i).name).join(', ')}.`)];
  }

  function act(kind) {
    const r = g[kind](pick);
    if (r) ctx.toast(kind === 'whisper' ? `${g.byId.get(pick).name} has it now.` : `${g.byId.get(pick).name} no longer knows who said it.`);
    refresh();
  }

  async function fly(a, b) {
    if (calm()) return;
    const [x1, y1] = at(g.byId.get(a)); const [x2, y2] = at(g.byId.get(b));
    const bub = s('g', {}, s('path', { d: 'M-12-9h24v16h-13l-7 7v-7h-4z', fill: '#fff' }));
    fx.append(bub);
    await bub.animate([{ transform: `translate(${x1}px,${y1 - 20}px) scale(.4)` }, { transform: `translate(${(x1 + x2) / 2}px,${(y1 + y2) / 2 - 40}px) scale(1.1)` }, { transform: `translate(${x2}px,${y2 - 20}px) scale(.6)` }], { duration: 620, easing: 'ease-in-out' }).finished.catch(() => {});
    bub.remove();
  }

  async function night() {
    if (busy || g.over) return;
    busy = true; panel();
    const log = g.night();
    await Promise.all(log.filter((e) => e.kind === 'tell').map((e, i) => sleep(i * 90).then(() => fly(e.a, e.b))));
    if (dead) return;
    busy = false; refresh();
    const n = (id) => g.byId.get(id).name;
    for (const e of log) {
      if (e.kind === 'report') ctx.toast(`${n(e.who)} has gone to the constable.`, 'bad');
      if (e.kind === 'cold') ctx.toast(`The constable questioned ${n(e.who)}. The trail is cold.`, 'good');
      if (e.kind === 'named') ctx.toast(`${n(e.who)} named ${n(e.next)}. The constable is on his way there.`, 'bad');
    }
    if (g.over) finish();
  }

  async function finish() {
    const won = g.over === 'won'; const sc = g.score(); const best = ctx.best() ?? 0;
    if (won && sc > best) ctx.best(sc);
    const roots = g.belief().roots;
    const why = { won: `She heard it from ${roots.join(', ').replace(/, ([^,]*)$/, ' and $1')}, who never heard it from each other. She believes every word. Score ${sc}${sc > best ? ', your best yet' : ''}.`,
      caught: 'The constable followed the tale from head to head until someone said it was you. Longer chains, forgetful friends and muddled memories keep him away.',
      late: 'Market day came and the magistrate still had doubts. Start more than one chain early.' }[g.over];
    const next = won && level < LEVELS.length - 1;
    const a = await ctx.dialog({ title: { won: 'The magistrate is convinced', caught: 'Caught', late: 'Too late' }[g.over], body: h('p', {}, why),
      actions: [next ? { id: 'next', label: `On to ${LEVELS[level + 1].name}`, main: true } : { id: 'again', label: won ? 'Another village' : 'Try again', main: true }, ...(next ? [{ id: 'again', label: 'Same size, new village' }] : [])] });
    if (dead) return;
    if (a === 'next') deal(level + 1); else deal(level, won || a === 'again' && won);
  }

  deal();
  return { destroy() { dead = true; paint.stop(); }, get logic() { return g; }, deal, refresh };
}
