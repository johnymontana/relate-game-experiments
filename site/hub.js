// The front page: a wall of posters, hung by what the databases are doing in each game.
import { h, s, clear, store } from './lib/ui.js';
import { POSTERS } from './posters.js';
import { ROOMS } from './catalog.js';

const INK = { 'small-talk': '#173a35', 'night-line': '#161616', 'star-ledger': '#22180a', archipelago: '#06323b', 'paper-trail': '#201812' };

export function hub(app, games) {
  const by = Object.fromEntries(games.map((g) => [g.slug, g]));
  const poster = (slug) => {
    const g = by[slug]; if (!g) return null; const best = store.get(`best.${slug}`, null);
    return h('a', { class: 'poster', href: `#${slug}`, 'data-game': slug, style: { '--ink': INK[slug] ?? '#fff' } },
      h('span', { class: 'sheet' }, s('svg', { viewBox: '0 0 300 360', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, POSTERS[slug]?.()), h('b', {}, g.title)),
      h('span', { class: 'cap' }, h('span', {}, g.line), h('span', { class: 'meta' }, `${g.kind}. ${g.count}. ${g.time}.${best != null ? ` Your best: ${Number(best).toLocaleString('en-US')}.` : ''}`)));
  };
  clear(app, h('main', { class: 'hub' },
    h('header', {}, h('h1', {}, 'Relate Game Cabinet'), h('p', {}, `${games.length} games, and not one of them keeps its world in a single place. Each runs on several separate Relate graph databases, all in this page. Press Databases while you play to watch them.`)),
    ROOMS.map((r) => h('section', { class: `room n${r.games.length}` }, h('h2', {}, r.title), h('p', {}, r.text), h('div', { class: 'wall' }, r.games.map(poster)))),
    h('footer', {}, h('p', {}, 'Nothing is sent anywhere. The databases live in this tab and vanish when you close it, apart from your best scores.'))));
}
