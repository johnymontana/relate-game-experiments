// One poster per game, drawn in a 300 by 360 box. Titles sit on top in each game's own typeface.
import { s } from './lib/ui.js';
import { face } from './lib/art.js';
import { rng } from './lib/rng.js';
import { ART } from './games/archipelago/art.js';
import { drake } from './games/studbook/view.js';
import { BEAST, stairs } from './games/rulebound/art.js';

const p = (d, fill, o = {}) => s('path', { d, fill, ...o });
const c = (cx, cy, r, fill, o = {}) => s('circle', { cx, cy, r, fill, ...o });
const r_ = (x, y, width, height, fill, o = {}) => s('rect', { x, y, width, height, fill, ...o });
const line = (d, stroke, w, o = {}) => s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o });
const at = (x, y, k, ...kids) => s('g', { transform: `translate(${x} ${y}) scale(${k})` }, kids);
const many = (n, seed, f) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => f(r, i)); };

export const POSTERS = {
  'small-talk': () => [
    p('M0 210Q80 168 150 200T300 186V360H0z', '#3f8a63'), p('M0 268Q110 232 190 262T300 250V360H0z', '#2f6f55'),
    [[40, 192, '#d8693f'], [120, 170, '#e8b14a'], [246, 172, '#b9503f']].map(([x, y, f]) => at(x, y, 1, r_(-24, -6, 48, 42, '#fdf3da'), p('M-31-4L0-34 31-4z', f), r_(-7, 12, 14, 24, '#173a35'))),
    [['Ines', 62, 268], ['Tomas', 152, 306], ['Wren', 240, 264]].map(([n, x, y]) => at(x, y, 2, face(n, { mood: 'happy' }))),
    [[86, 118, 1, '#fff'], [176, 92, 0.72, '#ffc857'], [246, 116, 0.5, '#e2603f']].map(([x, y, k, f]) => at(x, y, k, p('M-46-34h92q12 0 12 12v34q0 12-12 12h-58l-20 22 2-22h-16q-12 0-12-12v-34q0-12 12-12z', f), line('M-38-16h72M-38 0h52', '#173a35', 7))),
  ],
  hollow: () => [
    s('g', { fill: '#24302b' }, many(9, 4, (r, i) => { const y = 10 + i * 40; return [r_(20, y, 34 + r.next() * 60, 14), r_(130 + r.next() * 40, y, 60, 14), r_(246, y, 40, 14)]; })),
    r_(0, 236, 300, 44, '#1a231f'), r_(128, 0, 44, 360, '#1a231f'),
    s('g', { fill: '#ffab3d' }, [20, 50, 80, 214, 244, 274].map((x) => r_(x, 252, 10, 10)), [30, 60, 90, 320].map((y) => r_(145, y, 10, 10))),
    c(150, 258, 66, '#ffab3d', { opacity: 0.18 }), c(150, 258, 42, '#ffab3d', { opacity: 0.25 }), r_(134, 240, 32, 36, '#f2ead6'), r_(140, 250, 7, 9, '#0d1210'), r_(154, 250, 7, 9, '#0d1210'), r_(146, 222, 8, 16, '#ffab3d'),
    [[56, 236, '#e4573d'], [236, 236, '#62b6cb'], [128, 130, '#c79bd8']].map(([x, y, f]) => s('g', { fill: f, transform: `translate(${x} ${y})` }, r_(0, 6, 40, 30), r_(6, 0, 28, 8), r_(0, 36, 8, 8), r_(16, 36, 8, 8), r_(32, 36, 8, 8), r_(8, 12, 8, 10, '#fff'), r_(24, 12, 8, 10, '#fff'), r_(11, 16, 5, 6, '#0d1210'), r_(27, 16, 5, 6, '#0d1210'))),
  ],
  fogline: () => [
    [['M-6 96L92 60 150 128 96 214 -6 206z', '#c9584a'], ['M92 60L206 40 246 118 150 128z', '#e9c46a'], ['M206 40L306 60V170L246 118z', '#6f9e6b'], ['M150 128L246 118 306 170V260L206 246 96 214z', '#e9c46a'], ['M-6 206L96 214 206 246 170 366H-6z', '#c9584a'], ['M206 246L306 260V366H170z', '#5a87a0']].map(([d, f]) => p(d, f, { stroke: '#26414a', 'stroke-width': 5, 'stroke-linejoin': 'round' })),
    [[60, 140, '#c9584a'], [176, 90, '#e9c46a'], [222, 182, '#e9c46a'], [80, 280, '#c9584a'], [244, 310, '#5a87a0'], [260, 104, '#6f9e6b']].map(([x, y, f], i) => at(x, y, 1, p('M-15 14V-8h6v5h5v-5h8v5h5v-5h6v22z', '#fbf4df', { stroke: '#26414a', 'stroke-width': 4 }), i % 2 ? null : p('M0-8v-22l18 7-18 7', f, { stroke: '#26414a', 'stroke-width': 4 }))),
    s('g', { fill: '#dfe9ea', opacity: 0.88 }, p('M150 330q-22-36 16-46 6-40 48-30 28-28 58-4 34-2 34 30v90H150q-18-18 0-40z'), p('M306 40q-36-22-60 8-30-2-26 26 4 24 34 20 28 18 52-2z')), at(228, 318, 1.5, s('text', { 'text-anchor': 'middle', fill: '#26414a', style: { font: '700 44px "Big Shoulders Display"' } }, '?')),
  ],
  'night-line': () => [
    s('g', { fill: '#d5dcd9' }, many(26, 7, (r) => r_(r.next() * 290, r.next() * 350, 20 + r.next() * 26, 20 + r.next() * 26))),
    line('M-10 150H90L150 210V370', '#e4002b', 13), line('M-10 260H70L170 160V-10', '#0072ce', 13), line('M310 110H230L110 230V370', '#00965e', 13), line('M310 280H210L150 210', '#ffd500', 13),
    [[90, 150], [150, 210], [110, 230], [170, 160], [170, 70], [230, 110], [210, 280], [70, 260]].map(([x, y]) => c(x, y, 11, '#fff', { stroke: '#161616', 'stroke-width': 5 })),
    at(110, 230, 1, c(0, 0, 20, '#161616'), p('M-14-6Q0-24 14-6L20-2H-20z', '#ffd500'), c(-5, 4, 3, '#fff'), c(5, 4, 3, '#fff')),
    [[230, 110, '#e4002b'], [70, 260, '#0072ce']].map(([x, y, f]) => [c(x, y, 36, f, { opacity: 0.18 }), c(x, y, 19, f), c(x - 2, y - 2, 7, 'none', { stroke: '#fff', 'stroke-width': 3.5 }), line(`M${x + 4} ${y + 4}l6 6`, '#fff', 3.5)]),
  ],
  'both-ways': () => [
    r_(0, 0, 150, 360, '#e6483c'), r_(150, 0, 150, 360, '#3558e8'),
    line('M150 370V262Q150 226 116 206T74 126V70M150 262Q150 226 184 206T226 126V70', '#131313', 34), line('M150 370V262Q150 226 116 206T74 126V70M150 262Q150 226 184 206T226 126V70', '#fff', 20),
    [[74, 92, '#ffd84a'], [226, 92, '#ffd84a']].map(([x, y, f]) => at(x, y, 1, c(0, 0, 25, '#131313'), c(0, 0, 18, f), c(-6, -2, 3, '#131313'), c(6, -2, 3, '#131313'))),
    [[104, 176], [196, 176]].map(([x, y]) => r_(x - 15, y - 15, 30, 30, '#131313', { transform: `rotate(45 ${x} ${y})` })), c(196, 176, 8, '#ffd84a'), c(104, 176, 8, 'none', { stroke: '#ffd84a', 'stroke-width': 3, 'stroke-dasharray': '4 4' }),
  ],
  archipelago: () => [
    s('g', { stroke: '#fff', opacity: 0.45, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }, many(14, 3, (r) => s('path', { d: `M${r.next() * 280} ${r.next() * 350}q7-7 14 0t14 0` }))),
    [[92, 128, 88, 60], [214, 226, 84, 62], [74, 300, 70, 46]].map(([x, y, a, b]) => [s('ellipse', { cx: x, cy: y, rx: a + 9, ry: b + 9, fill: '#8fe3df' }), s('ellipse', { cx: x, cy: y, rx: a, ry: b, fill: '#ffe2a0' }), s('ellipse', { cx: x, cy: y - 3, rx: a - 9, ry: b - 9, fill: '#b9e07a' })]),
    at(62, 122, 1.35, ART.rabbit()), at(122, 118, 1.35, ART.fox()), at(182, 216, 1.3, ART.owl()), at(238, 214, 1.3, ART.berries()), at(210, 254, 0.9, ART.grass()), at(74, 292, 1.25, ART.otter()),
    line('M150 168L172 186', '#fff', 6, { 'stroke-dasharray': '1 11' }), at(168, 316, 1.3, p('M-20 2h40l-7 12h-26z', '#e4483b', { stroke: '#06323b', 'stroke-width': 2.5 }), p('M-8 2v-10h16v10', '#fff', { stroke: '#06323b', 'stroke-width': 2.5 })),
  ],
  'layer-job': () => [
    line(Array.from({ length: 13 }, (_, i) => `M${i * 25} 0V360M0 ${i * 30}H300`).join(''), '#fff', 1, { opacity: 0.16 }),
    [['#ff6b57', 250, 'M-86 0h50v-22h60v30h62'], ['#ffd84a', 196, 'M-90 4L-30-18 22 14 88-14'], ['#8be0ff', 142, 'M-80-6h44l30 22h40l20-24h34'], ['#fff', 88, null]].map(([f, y, d], i) => at(150, y + 24, 1, p('M0-46L128 0 0 46-128 0z', i === 3 ? '#123a96' : '#1d4fc4', { stroke: f, 'stroke-width': 4, opacity: 0.94 }), d ? s('g', { transform: 'scale(.86 .5)' }, line(d, f, 7)) : [s('g', { transform: 'scale(1 .5)' }, line('M-70 0L0-50 70 0M-30 26L36-24M0-50V14', '#fff', 5)), p('M0-16l14-8v-14l-14-7-14 7v14z', '#ffd84a', { stroke: '#123a96', 'stroke-width': 3 })])),
    line('M44 112V262M256 112V262', '#fff', 2.5, { 'stroke-dasharray': '3 8' }),
  ],
  rulebound: () => [
    s('g', { fill: '#1c1917' }, many(30, 9, (r) => r_(r.next() * 290, r.next() * 350, 24 + r.next() * 30, 12, '#1c1917', { rx: 3 }))),
    line('M74 292H150V186H232M150 186V92', '#0e0b0a', 32), line('M74 292H150V186H232M150 186V92', '#6b5b4e', 22),
    [[74, 292, '#d9b27c'], [150, 186, '#a08a70'], [232, 186, '#8a7862'], [150, 92, '#8a7862']].map(([x, y, f]) => p(`M${x - 35} ${y - 33}l34-4 36 5 2 34-4 33-34 3-33-5-3-32z`, f, { stroke: '#0e0b0a', 'stroke-width': 5, 'stroke-linejoin': 'round' })),
    at(150, 94, 1.6, stairs()), at(232, 188, 2, BEAST.Wyrm(true)), at(150, 190, 1.7, BEAST.Bones(false)),
    at(74, 296, 1.35, p('M-12 24Q-14-2 0-4 14-2 12 24z', '#2f6f8f', { stroke: '#120d0b', 'stroke-width': 2.4 }), c(0, -11, 10, '#f0c49a', { stroke: '#120d0b', 'stroke-width': 2.4 }), p('M-11-11Q-10-24 0-24 10-24 11-11 0-17-11-11z', '#2f6f8f', { stroke: '#120d0b', 'stroke-width': 2.4 }), line('M15 20V0', '#6b4524', 4), p('M15 2q-8-7 0-17 8 10 0 17z', '#ffb03a')),
    line('M104 262Q196 250 222 226', '#ff9d3c', 8), line('M206 226l17-2 0 17', '#ff9d3c', 8),
  ],
  'paper-trail': () => [
    s('g', { fill: '#8f6a3f' }, many(90, 11, (r) => c(r.next() * 300, r.next() * 360, 1.8))),
    line('M80 92L214 134 96 214 220 268', '#e23a35', 4),
    [[78, 96, -5, 0], [212, 138, 4, 1], [94, 218, 3, 2], [216, 274, -4, 3]].map(([x, y, a, k]) => s('g', { transform: `translate(${x} ${y}) rotate(${a})` }, r_(-52, -34, 104, 72, '#0003', { transform: 'translate(4 5)' }), r_(-52, -34, 104, 72, ['#fffdf7', '#ffe99a', '#fffdf7', '#2c2622'][k]),
      [() => p('M-34-14q8-8 14 0l3 8-7 5q4 12 14 16l6-7 9 4q6 8-3 13-34-4-36-39z', '#2c2622'), () => [r_(-34, -12, 68, 28, 'none', { stroke: '#2c2622', 'stroke-width': 4, rx: 5 }), line('M-22 2h14M-2 2h22', '#2c2622', 5)], () => [r_(-34, -16, 68, 38, 'none', { stroke: '#2c2622', 'stroke-width': 4, rx: 4 }), line('M-34-4h68', '#2c2622', 8)], () => [c(0, -6, 13, '#f6f3ee'), p('M-25 38q0-26 25-26t25 26z', '#f6f3ee')]][k](), c(0, -32, 6, '#e23a35', { stroke: '#8a1713', 'stroke-width': 2 }))),
  ],
  studbook: () => [
    [[60, 318], [120, 318], [180, 318], [240, 318]].map(([x, y]) => r_(x - 24, y - 14, 48, 28, '#fbeccb', { rx: 5 })), line('M60 304V286H120V304M180 304V286H240V304M90 286V262H210V286M150 262V240', '#e8b93f', 5),
    (() => { const d = drake({ color: '#b3332e', wing: 'W', scale: 's', horn: 'h', fire: 'F' }); for (const [k, v] of Object.entries({ x: 6, y: 40, width: 290, height: 203 })) d.setAttribute(k, v); return d; })(),
  ],
  grimoire: () => [
    r_(0, 300, 300, 16, '#7a5427'), r_(0, 172, 300, 13, '#7a5427'),
    [[50, 172, '#e2542b', '#ffe27a', 0], [116, 172, '#3f86c4', '#cfeee6', 1], [184, 172, '#9a86c9', '#f1e3d3', 2], [250, 172, '#59a35a', '#7f9a3a', 0], [226, 300, '#f08fa8', '#d99a2b', 1]].map(([x, y, a, b, k]) => at(x, y, 1, p(['M-12-76v18L-28-12q-5 12 9 12h38q14 0 9-12L12-58v-18z', 'M-12-76v20a28 28 0 1 0 24 0v-20z', 'M-22-66h44v56q0 10-10 10h-24q-10 0-10-10z'][k], '#dff0e6'), p(['M-20-36L-28-12q-5 12 9 12h38q14 0 9-12L20-36z', 'M-27-32a28 28 0 0 0 54 0z', 'M-22-40h44v30q0 10-10 10h-24q-10 0-10-10z'][k], a), p('M-18-14q9-7 18 0t18 0v8q-4 6-8 6h-20q-6 0-8-6z', b), line(['M-12-76v18L-28-12q-5 12 9 12h38q14 0 9-12L12-58v-18z', 'M-12-76v20a28 28 0 1 0 24 0v-20z', 'M-22-66h44v56q0 10-10 10h-24q-10 0-10-10z'][k], '#0a211a', 5), r_(-13, k === 2 ? -80 : -90, 26, 15, '#c79a4b', { stroke: '#0a211a', 'stroke-width': 4, rx: 3 }))),
    at(112, 272, 1, p('M0 22Q-40-2-88 12V-52Q-40-66 0-42 40-66 88-52V12Q40-2 0 22z', '#f4f1dc', { stroke: '#0a211a', 'stroke-width': 5, 'stroke-linejoin': 'round' }), line('M0-42V22', '#0a211a', 5), line('M-70-34q26-8 52 4M-70-16q26-8 52 4M22-30q24-10 48-4', '#8f7356', 5), c(46, -6, 9, '#e6b84a')),
  ],
  'star-ledger': () => [
    c(206, 110, 108, '#f0bd58'), c(206, 110, 74, '#f7d488'), p('M0 214Q90 176 160 214T300 196V360H0z', '#d47830'), p('M0 276Q110 236 190 272T300 262V360H0z', '#a9492c'),
    at(96, 176, 1, s('ellipse', { rx: 96, ry: 25, fill: 'none', stroke: '#22180a', 'stroke-width': 18, transform: 'rotate(-16)' }), s('ellipse', { rx: 96, ry: 25, fill: 'none', stroke: '#f4e3bb', 'stroke-width': 9, transform: 'rotate(-16)' }), c(0, 0, 58, '#2e8c86', { stroke: '#22180a', 'stroke-width': 5 }), p('M-56-14q56 18 112 0v16q-56 18-112 0zM-46 28q46 14 92 0l-9 14q-37 10-74 0z', '#63b8a6'), s('path', { d: 'M-96 0A96 25 0 0 0 96 0', transform: 'rotate(-16)', fill: 'none', stroke: '#22180a', 'stroke-width': 18 }), s('path', { d: 'M-96 0A96 25 0 0 0 96 0', transform: 'rotate(-16)', fill: 'none', stroke: '#f4e3bb', 'stroke-width': 9 })),
    s('g', { transform: 'translate(212 214) rotate(38) scale(2)' }, p('M0-19Q9-8 7 9H-7Q-9-8 0-19z', '#fbf0d6', { stroke: '#22180a', 'stroke-width': 2.2 }), p('M-7 2L-14 13-7 10zM7 2L14 13 7 10z', '#d8562c', { stroke: '#22180a', 'stroke-width': 2 }), c(0, -5, 3.4, '#2e8c86', { stroke: '#22180a', 'stroke-width': 1.8 }), p('M-4 10L0 26 4 10z', '#fbf0d6')),
    c(256, 300, 19, '#7f3b52', { stroke: '#22180a', 'stroke-width': 4 }), c(60, 318, 12, '#e0c14c', { stroke: '#22180a', 'stroke-width': 4 }), line('M72 316L236 302', '#22180a', 3.5, { 'stroke-dasharray': '1 10' }),
  ],
};
