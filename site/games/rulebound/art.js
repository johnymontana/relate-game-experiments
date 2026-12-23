import { s } from '../../lib/ui.js';

const K = '#120d0b'; const P = (d, fill, o = {}) => s('path', { d, fill, stroke: K, 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...o });
const C = (cx, cy, r, fill, o = {}) => s('circle', { cx, cy, r, fill, stroke: K, 'stroke-width': 1.6, ...o });
const eyes = (x, y, hunts, d = 5) => [C(x - d, y, 2.6, hunts ? '#ff3b2b' : '#fff', { 'stroke-width': 1 }), C(x + d, y, 2.6, hunts ? '#ff3b2b' : '#fff', { 'stroke-width': 1 })];
export const BEAST = {
  Rat: (h) => [s('path', { d: 'M10 10q10 2 8-8', fill: 'none', stroke: '#c78f8f', 'stroke-width': 3, 'stroke-linecap': 'round' }), P('M-14 10Q-14-6 0-8 12-6 12 10z', '#8c7b70'), C(-8, -7, 4.5, '#c78f8f'), C(6, -8, 4.5, '#c78f8f'), eyes(-2, 1, h, 4), C(-2, 7, 1.8, '#f0b0b0')],
  Slime: (h) => [P('M-15 11Q-15-10 0-11 15-10 15 11 10 7 5 11 0 7-5 11-10 7-15 11z', '#7ab648'), eyes(0, -1, h), s('path', { d: 'M-4 5q4 3 8 0', stroke: K, 'stroke-width': 1.8, fill: 'none' })],
  Bones: (h) => [P('M-11-2Q-11-15 0-15 11-15 11-2 11 3 6 4V11H-6V4Q-11 3-11-2z', '#efe6d2'), eyes(0, -3, h), P('M-1.6 3L0 0 1.6 3z', K), s('path', { d: 'M-3 7v4M0 7v4M3 7v4', stroke: K, 'stroke-width': 1.4 })],
  Ogre: (h) => [P('M-14-6L-19-9-14 0zM14-6L19-9 14 0z', '#a5794e'), P('M-14 2Q-14-15 0-15 14-15 14 2 14 13 0 13-14 13-14 2z', '#b98a5a'), eyes(0, -4, h), P('M-7 5H7L6 9H-6z', K), P('M-6 6l2-6 2 6zM2 6l2-6 2 6z', '#fff', { 'stroke-width': 1 })],
  Wyrm: (h) => [P('M-9-10L-15-19-3-13zM9-10L15-19 3-13z', '#e8c15a'), P('M-13-6Q0-18 13-6L9 8Q0 17-9 8z', '#b3332e'), eyes(0, -4, h), P('M-5 6h10l-5 6z', '#ffb03a'), C(-3, 3, 1, K), C(3, 3, 1, K)],
};
export const ITEM = {
  gold: () => [C(-4, 4, 5.4, '#ffce4a'), C(4, 5, 5.4, '#ffce4a'), C(0, -2, 5.4, '#ffdf80')],
  potion: () => [P('M-3-10h6v5l6 9q2 6-4 6h-10q-6 0-4-6l6-9z', '#f2e6d0'), P('M-7 3h14q3 7-2 7h-10q-5 0-2-7z', '#e2472f', { 'stroke-width': 1 })],
  key: () => [s('g', { fill: 'none', stroke: K, 'stroke-width': 7, 'stroke-linecap': 'round' }, s('circle', { cx: -5, r: 5 }), s('path', { d: 'M0 0H11M8 0v5' })), s('g', { fill: 'none', stroke: '#ffd45c', 'stroke-width': 3.6, 'stroke-linecap': 'round' }, s('circle', { cx: -5, r: 5 }), s('path', { d: 'M0 0H11M8 0v5' }))],
  sword: () => [P('M-2 3L-1-13 0-15 1-13 2 3z', '#dfe7ea'), P('M-6 3h12v3h-12zM-1.5 6h3v7h-3z', '#c48a35')],
  scroll: () => [P('M-8-9h14v17h-14z', '#efe0c0'), P('M-10-11h18v4h-18zM-10 7h18v4h-18z', '#c9a262'), s('path', { d: 'M-5-3h8M-5 0h8M-5 3h5', stroke: '#9a3b1e', 'stroke-width': 1.6 })],
};
export const stairs = () => s('path', { d: 'M-16 14V6h8v-7h8v-7h8v-6h8v28z', fill: '#0e0b0a', stroke: '#ff9d3c', 'stroke-width': 2, 'stroke-linejoin': 'round' });

/** The rule itself, drawn from its own graph: what is matched, what is cut (red), what is added (orange). */
export function ruleArt(rule) {
  const rooms = rule.vars.filter((v) => v.label === 'Room').map((v) => v.name).sort(); const n = rooms.length; const px = Object.fromEntries(rooms.map((v, i) => [v, [(100 * (i + 0.5)) / n, n === 3 && i === 1 ? 50 : 40]])); const out = [];
  for (const e of rule.edges.filter((x) => x.type !== 'IN')) { const [x1, y1] = px[e.a]; const [x2, y2] = px[e.b]; const far = Math.abs(rooms.indexOf(e.a) - rooms.indexOf(e.b)) > 1; const both = rule.edges.some((o) => o !== e && o.a === e.a && o.b === e.b); const dy = both ? (e.side === 'add' ? 6 : -6) : 0;
    out.push(s('path', { d: far ? `M${x1} ${y1}Q50-6 ${x2} ${y2}` : `M${x1} ${y1 + dy}L${x2} ${y2 + dy}`, fill: 'none', stroke: e.side === 'add' ? '#e8730c' : e.side === 'cut' ? '#b3231a' : '#8a7458', 'stroke-width': e.side === 'keep' ? 5 : 6, 'stroke-dasharray': e.side === 'cut' ? '4 4' : null }));
    if (e.side === 'cut') { const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2 + dy; out.push(s('path', { d: `M${mx - 6} ${my - 6}l12 12M${mx + 6} ${my - 6}l-12 12`, stroke: '#b3231a', 'stroke-width': 3.6 })); } }
  for (const r of rooms) out.push(s('rect', { x: px[r][0] - 12, y: px[r][1] - 12, width: 24, height: 24, rx: 3, fill: r === 'a' ? '#ff9d3c' : r === rule.target ? '#fff6e0' : '#cdb88f', stroke: '#2a1a10', 'stroke-width': 2.4 }));
  const ins = rule.edges.filter((e) => e.type === 'IN'); const cut = ins.find((e) => e.side !== 'add'); const add = ins.find((e) => e.side === 'add');
  if (add) { const [x1, y1] = px[cut.b]; const [x2, y2] = px[add.b]; const mx = (x1 + x2) / 2; const dir = Math.sign(x2 - x1); out.push(s('path', { d: `M${x1} ${y1 - 14}Q${mx} ${-4} ${x2 - dir * 2} ${y2 - 16}m${-dir * 9}-3l${dir * 9} 3-2-9`, fill: 'none', stroke: '#e8730c', 'stroke-width': 3.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); for (const e of [cut, add]) out.push(s('circle', { cx: px[e.b][0], cy: px[e.b][1], r: 5.5, fill: e.side === 'cut' ? 'none' : '#2a1a10', stroke: '#2a1a10', 'stroke-width': 2.2, 'stroke-dasharray': e.side === 'cut' ? '3 2.6' : null })); }
  return s('svg', { viewBox: '0 0 100 66', 'aria-hidden': 'true' }, out);
}
