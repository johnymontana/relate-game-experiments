// Draws the README's charts from bench/results.json and bench/games-*.json, so the pictures and the tables cannot disagree.
// scripts/docs.mjs writes them, and its --check compares them.
import fs from 'node:fs';
import path from 'node:path';
import { root } from './paths.mjs';
import { GAMES } from '../site/catalog.js';

const json = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const { res } = json('bench/results.json'); const fast = json('bench/games-1x.json'); const slow = json('bench/games-4x.json');
const C = { ground: '#0f3d3a', card: '#fff6e3', ink: '#12302e', soft: '#4d6a65', line: '#e4dac3', other: '#b9b6a4', relate: '#1a6fb0', slow: '#d1512d', cream: '#fff7e6', mist: '#cfe3dc' };
const font = (family, file, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource', file)).toString('base64')}) format('woff2')}`;
// A README shows an SVG as a picture, which may not fetch anything, so the typefaces travel inside it.
const FONTS = font('Body', 'atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2', 400) + font('Body', 'atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2', 700) + font('Head', 'big-shoulders-display/files/big-shoulders-display-latin-700-normal.woff2', 700);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, o = {}) => `<text x="${x}" y="${y}"${Object.entries(o).map(([k, v]) => ` ${k}="${v}"`).join('')}>${esc(s)}</text>`;
const page = (w, h, title, sub, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><style>${FONTS}text{font:400 17px Body,sans-serif;fill:${C.ink}}.t{font:700 44px Head,sans-serif;fill:${C.cream}}.s{font-size:20px;fill:${C.mist}}.b{font-weight:700}.q{fill:${C.soft}}</style><rect width="${w}" height="${h}" fill="${C.ground}"/>${text(40, 68, title, { class: 't' })}${text(40, 104, sub, { class: 's' })}${body}</svg>\n`;
const bar = (x, y, w, h, fill) => (w < 5 ? `<rect x="${x}" y="${y}" width="${Math.max(w, 2)}" height="${h}" fill="${fill}"/>` : `<path d="M${x} ${y}h${w - 4}a4 4 0 0 1 4 4v${h - 8}a4 4 0 0 1-4 4h${4 - w}z" fill="${fill}"/>`);
const num = (v) => (v < 0.001 ? '<0.001' : v < 0.1 ? v.toFixed(3) : v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'));

const NAMES = { relate: 'Relate', sqlite: 'SQLite', ladybug: 'LadybugDB', graphology: 'graphology', js: 'JavaScript' };
const PANELS = [
  ['Shortest way across the map', (r) => r.ops.route.p50, 'ms'], ['The same, avoiding blocked rooms', (r) => r.ops.safe.p50, 'ms'], ['Memory added by 100 databases', (r) => r.mindsMb, 'MB'],
  ['Rooms still linked to the capital', (r) => r.ops.supply.p50, 'ms'], ['Copy the whole map', (r) => r.ops.fork.p50, 'ms'], ['Common ancestors of two animals', (r) => r.ops.kin.p50, 'ms'],
];
function systems() {
  const W = 334; const H = 238; const X = 118;
  return page(1120, 660, 'The same questions, five systems', 'Shorter is better. Each panel has its own scale. The map has 1,600 rooms and 3,120 doors.', PANELS.map(([title, get, unit], i) => {
    const rows = Object.keys(NAMES).map((k) => [k, get(res[k])]); const max = Math.max(...rows.map((r) => r[1])); const x = 40 + (i % 3) * (W + 19); const y = 136 + Math.floor(i / 3) * (H + 18);
    return `<g transform="translate(${x} ${y})"><rect width="${W}" height="${H}" rx="14" fill="${C.card}"/>${text(20, 36, title, { class: 'b', style: 'font-size:18px' })}<path d="M${X} 56V${H - 18}" stroke="${C.line}"/>${rows.map(([k, v], j) => {
      const yy = 60 + j * 33; const w = (v / max) * 130; return `${text(X - 10, yy + 17, NAMES[k], { 'text-anchor': 'end', class: k === 'relate' ? 'b' : 'q' })}${bar(X, yy + 2, w, 20, k === 'relate' ? C.relate : C.other)}${text(X + Math.max(w, 2) + 8, yy + 18, `${num(v)} ${unit}`, { class: k === 'relate' ? 'b' : 'q' })}`; }).join('')}</g>`; }).join(''));
}
function games() {
  const list = GAMES.map((g) => ({ title: g.title, a: fast[g.slug], b: slow[g.slug] })).sort((p, q) => p.b.p95 - q.b.p95); const X = 210; const R = 1010; const FRAME = 1000 / 60; const at = (v) => X + (v / 18) * (R - X); const row = 38; const top = 118; const H = top + list.length * row + 52;
  const span = (r, y, c) => `<path d="M${at(r.p50)} ${y}H${at(r.p95)}" stroke="${c}" stroke-width="6" stroke-linecap="round" opacity=".45"/>${[r.p50, r.p95].map((v) => `<circle cx="${at(v)}" cy="${y}" r="6" fill="${c}" stroke="${C.card}" stroke-width="2"/>`).join('')}`;
  const key = (x, c, s) => `<path d="M${x} 38h34" stroke="${c}" stroke-width="6" stroke-linecap="round" opacity=".45"/><circle cx="${x}" cy="38" r="6" fill="${c}"/><circle cx="${x + 34}" cy="38" r="6" fill="${c}"/>${text(x + 50, 44, s)}`;
  return page(1120, 136 + H + 40, 'Nineteen statements in twenty fit inside a frame', 'From the typical database statement (left dot) to the slowest one in twenty (right dot), while each game is played.', `<g transform="translate(40 136)"><rect width="1040" height="${H}" rx="14" fill="${C.card}"/>${key(30, C.relate, 'Desktop processor')}${key(260, C.slow, 'The same, slowed four times')}
    ${[0, 5, 10, 15].map((v) => `<path d="M${at(v)} ${top - 22}V${H - 44}" stroke="${C.line}"/>${text(at(v), H - 18, v ? `${v} ms` : '0', { 'text-anchor': 'middle', class: 'q' })}`).join('')}<path d="M${at(FRAME)} ${top - 22}V${H - 44}" stroke="${C.soft}" stroke-width="1.5" stroke-dasharray="6 4"/>${text(at(FRAME), top - 32, 'one frame at 60 a second, 16.7 ms', { 'text-anchor': 'end', class: 'q' })}
    ${list.map((g, i) => { const y = top + i * row; return `${text(X - 24, y + 6, g.title, { 'text-anchor': 'end' })}${span(g.b, y + 7, C.slow)}${span(g.a, y - 6, C.relate)}`; }).join('')}</g>`);
}
export const charts = () => ({ 'docs/charts/five-systems.svg': systems(), 'docs/charts/in-play.svg': games() });
