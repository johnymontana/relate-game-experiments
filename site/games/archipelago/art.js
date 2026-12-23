// Twelve small creatures, drawn around 0,0 in a box about 40 units wide.
import { s } from '../../lib/ui.js';

const P = (d, fill, o = {}) => s('path', { d, fill, stroke: '#06323b', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...o });
const L = (d, stroke = '#06323b', w = 2) => s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const eye = (x, y, r = 1.8) => s('circle', { cx: x, cy: y, r, fill: '#06323b' });
export const ART = {
  grass: () => [P('M-12 14Q-14-4-6-14-4 0-5 14zM-4 14Q-4-10 3-18 5-2 3 14zM4 14Q6-4 14-12 13 4 11 14z', '#5fbf4a')],
  berries: () => [P('M-3-8Q-14-16-16-6-8-2-3-8zM2-8Q10-18 16-8 8-2 2-8z', '#4fa83f'), s('g', { stroke: '#06323b', 'stroke-width': 1.8, fill: '#e0406b' }, s('circle', { cx: -7, cy: 4, r: 6.5 }), s('circle', { cx: 7, cy: 3, r: 6.5 }), s('circle', { cx: 0, cy: 11, r: 6.5 }))],
  kelp: () => [L('M-7 16Q-13 6-7-2T-7-16M6 16Q12 6 6-1T7-14', '#06323b', 9), L('M-7 16Q-13 6-7-2T-7-16M6 16Q12 6 6-1T7-14', '#2f9e7e', 5.6)],
  rabbit: () => [P('M-7-6Q-13-22-7-20-2-16-2-7zM3-7Q3-18 8-20 13-20 8-5z', '#e9d7c3'), P('M-13 6Q-14-8 0-8 14-8 13 6 12 15 0 15-12 15-13 6z', '#f3e6d6'), eye(-5, 1), eye(5, 1), L('M-3 7Q0 9 3 7M0 5V7')],
  goat: () => [L('M-7-8Q-14-18-6-19M7-8Q14-18 6-19', '#06323b', 3.4), P('M-10-6Q0-13 10-6L7 9Q0 17-7 9z', '#d8dde0'), P('M-10-5L-17-3-10 1zM10-5L17-3 10 1z', '#d8dde0'), eye(-4, -1), eye(4, -1), P('M-3 12L0 20 3 12z', '#fff')],
  snail: () => [P('M-17 13Q-17 6-9 7H9Q14 5 13-4L16-8 18-3Q18 13 10 13z', '#f0c98a'), s('circle', { cx: -3, cy: 1, r: 11, fill: '#b56bb0', stroke: '#06323b', 'stroke-width': 1.8 }), L('M-3 1Q1-3 2 2T-4 7-9 0-2-6')],
  duck: () => [P('M-17 2Q-8 6-2 1-4-12 5-14 14-14 12-3 17 14 1 14-14 14-17 2z', '#fff'), P('M12-9L20-7 12-4z', '#ff9d2e'), eye(7, -8), L('M-7 7Q0 10 5 5')],
  beetle: () => [L('M-13-4L-18-7M-13 4H-19M-11 11L-16 15M13-4L18-7M13 4H19M11 11L16 15M-3-12L-6-18M3-12L6-18'), P('M-12 3Q-12-10 0-10 12-10 12 3 12 15 0 15-12 15-12 3z', '#3673d9'), P('M-7-8Q0-17 7-8 0-5-7-8z', '#06323b'), L('M0-7V15')],
  fox: () => [P('M-14-15L-4-8H4L14-15 13 1Q9 13 0 15-9 13-13 1z', '#f0803c'), P('M-12 2Q-5 1 0 14-9 12-12 2zM12 2Q5 1 0 14 9 12 12 2z', '#fff', { 'stroke-width': 1 }), eye(-5, -1), eye(5, -1), s('circle', { cy: 12, r: 2.4, fill: '#06323b' })],
  owl: () => [P('M-13-13Q0-8 13-13 15 16 0 16-15 16-13-13z', '#9a6b43'), s('g', { fill: '#fff', stroke: '#06323b', 'stroke-width': 1.8 }, s('circle', { cx: -5.5, cy: -3, r: 5.6 }), s('circle', { cx: 5.5, cy: -3, r: 5.6 })), eye(-5, -3, 2.4), eye(5, -3, 2.4), P('M-2 1H2L0 6z', '#ffb52e')],
  otter: () => [P('M-13-4Q-13-15 0-15 13-15 13-4 14 15 0 15-14 15-13-4z', '#8a5a3c'), P('M-7 4Q0-2 7 4 6 12 0 12-6 12-7 4z', '#f3dcc0'), eye(-5, -4), eye(5, -4), s('ellipse', { cy: 3, rx: 2.8, ry: 2, fill: '#06323b' }), L('M-8 6L-15 5M-8 9L-14 11M8 6L15 5M8 9L14 11', '#06323b', 1.2)],
  wolf: () => [P('M-13-17L-5-9H5L13-17 14 0Q8 9 4 15H-4Q-8 9-14 0z', '#7b8894'), P('M-5 3L0 0 5 3 3 14H-3z', '#e7edf1', { 'stroke-width': 1 }), L('M-8-3L-3-1M8-3L3-1', '#ffd447', 3), s('ellipse', { cy: 13, rx: 3, ry: 2.2, fill: '#06323b' })],
};
