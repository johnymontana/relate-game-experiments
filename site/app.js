// Router, hub and per-game harness. One page, one engine: moving between games never reloads the WASM.
import { loadInBrowser, warmUp, World } from './lib/relate.js';
import { h, s, clear, dialog, toaster, store } from './lib/ui.js';
import { newSeed } from './lib/rng.js';
import { Lens } from './lib/lens.js';
import { GAMES } from './catalog.js';
import { hub } from './hub.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
if (params.has('fast')) globalThis.__fast = true;
const arcade = (globalThis.__arcade = { ready: false, world: null, game: null, loadMs: 0, errors: [] });
addEventListener('error', (e) => arcade.errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => arcade.errors.push(String(e.reason?.stack ?? e.reason)));

const boot = document.getElementById('boot');
const bar = document.getElementById('boot-bar');
boot.classList.add('mini'); // the page is usable at once; the engine keeps loading in the corner
const engine = loadInBrowser(new URL('./vendor/relate/', import.meta.url).href, (p) => { bar.value = p; });

let current = null;

async function route() {
  const slug = location.hash.slice(1);
  const game = GAMES.find((g) => g.slug === slug);
  current?.leave();
  current = null;
  document.documentElement.scrollTop = 0;
  if (!game) { document.title = 'Relate Game Cabinet'; hub(app, GAMES, arcade.ready); return; }
  current = await play(game);
}

async function play(game) {
  document.title = `${game.title} · Relate Game Cabinet`;
  let left = false;
  let running = null;
  let world = null;
  const count = h('span', { class: 'count' }, '0');
  const lens = new Lens({ onToggle: (on) => { shell.classList.toggle('lensed', on); dbBtn.setAttribute('aria-pressed', String(on)); } });
  const stage = h('main', { class: 'stage' });
  const dbBtn = h('button', { class: 'btn', 'data-act': 'lens', 'aria-pressed': 'false', 'aria-label': 'Look inside the databases', onclick: () => lens.toggle() }, h('span', { class: 'wide' }, 'Databases'),
    s('svg', { class: 'tiny', viewBox: '0 0 20 20' }, s('path', { d: 'M3 5v10c0 3 14 3 14 0V5M3 10c0 3 14 3 14 0', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }), s('ellipse', { cx: 10, cy: 5, rx: 7, ry: 2.6, fill: 'currentColor' })), count);
  const shell = h('div', { class: 'play', 'data-game': game.slug },
    h('nav', { class: 'bar', 'aria-label': 'Game' },
      h('button', { class: 'btn', 'data-act': 'home', 'aria-label': 'All games', onclick: () => { location.hash = ''; } }, h('span', { class: 'wide' }, 'All games'), h('span', { class: 'tiny' }, '\u2039')),
      h('h1', {}, game.title),
      h('button', { class: 'btn', 'data-act': 'help', 'aria-label': 'How to play', onclick: () => help() }, h('span', { class: 'wide' }, 'How to play'), h('span', { class: 'tiny' }, '?')),
      dbBtn),
    stage, lens.el);
  clear(app, shell);
  const css = h('link', { rel: 'stylesheet', href: `games/${game.slug}/style.css` });
  const styled = new Promise((r) => { css.onload = r; css.onerror = r; });
  document.head.append(css);

  const help = () => dialog(shell, {
    title: `How to play ${game.title}`,
    body: [h('p', {}, game.goal), h('ol', {}, game.how.map((x) => h('li', {}, x))),
      h('p', {}, h('b', {}, 'The databases underneath')), h('ul', { class: 'dbs' }, game.dbs.map(([name, color, what]) => h('li', { style: { '--c': color } }, h('i'), h('span', {}, h('b', {}, name), `: ${what}`))))],
    actions: [{ id: 'ok', label: 'Play', main: true }],
  });

  const ctx = {
    stage, shell, game,
    toast: toaster(shell),
    seed: params.has('seed') ? Number(params.get('seed')) : null,
    newSeed: () => (params.has('seed') ? Number(params.get('seed')) : newSeed()),
    dialog: (o) => dialog(shell, o),
    best: (v) => (v === undefined ? store.get(`best.${game.slug}`, null) : store.set(`best.${game.slug}`, v)),
    save: (k, v) => (v === undefined ? store.get(`${game.slug}.${k}`, null) : store.set(`${game.slug}.${k}`, v)),
    /** A fresh set of databases. The previous set is closed first. */
    world: () => {
      world?.destroy();
      world = new World(game.slug);
      arcade.world = world;
      world.onTrap = () => dialog(shell, { title: 'The engine stopped', body: h('p', {}, 'Reload the page to start it again.'), actions: [{ id: 'r', label: 'Reload', main: true }] }).then(() => location.reload());
      lens.attach(world);
      return world;
    },
  };
  const tick = setInterval(() => { if (world) count.textContent = world.dbs.size; }, 300);

  const leave = () => {
    left = true;
    clearInterval(tick);
    running?.destroy?.();
    world?.destroy();
    lens.toggle(false);
    arcade.world = null; arcade.game = null;
    css.remove();
  };
  const handle = { leave };
  if (!arcade.ready) stage.append(h('p', { class: 'waking' }, 'Waking the databases\u2026'));
  try {
    const [mod] = await Promise.all([import(`./games/${game.slug}/view.js`), engine, styled]);
    if (left) return handle;
    clear(stage);
    running = mod.start(ctx);
    arcade.game = running;
    if (!store.get(`seen.${game.slug}`, false) && !params.has('nohelp')) { store.set(`seen.${game.slug}`, true); help(); }
  } catch (err) {
    arcade.errors.push(String(err?.stack ?? err));
    clear(stage, h('div', { style: { padding: '24px' } }, h('h2', {}, 'This game did not start'), h('p', {}, String(err?.message ?? err))));
  }
  return handle;
}

addEventListener('hashchange', route);
engine.then((ms) => {
  arcade.ready = true; arcade.loadMs = ms;
  boot.remove();
  // While somebody reads the menu, use each kind of statement once so that the first turn of a game is not the slow one.
  if (params.has('cold')) return;
  const steps = warmUp(); const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(fn, 60));
  const next = () => { if (arcade.world || steps.next().done) { steps.return(); arcade.warm = true; } else idle(next); };
  idle(next);
}).catch((err) => {
  arcade.errors.push(String(err));
  document.getElementById('boot-text').textContent = `The database engine could not start: ${err.message}. A current version of Chrome, Edge, Firefox or Safari is needed.`;
  bar.remove();
});
route();
