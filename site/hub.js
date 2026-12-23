import { h, clear } from './lib/ui.js';
export function hub(app, games) {
  clear(app, h('main', { style: { padding: '24px' } }, h('h1', {}, 'Relate Game Cabinet'), games.map((g) => h('p', {}, h('a', { href: `#${g.slug}` }, g.title)))));
}
