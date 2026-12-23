// Drawn characters, shared by the games that have people in them.
import { s } from './ui.js';
import { hash } from './rng.js';

const SKIN = ['#f4cfae', '#e0a77f', '#b97a50', '#8a5636', '#f0bd97', '#6b4029'];
const HAIR = ['#2c2018', '#6b3a1c', '#b5672a', '#d9b25a', '#8d8d8d', '#e9e4da', '#4a2530'];
const CLOTH = ['#c4553b', '#2f7f79', '#d99b2b', '#5a6fb0', '#8c4a7d', '#5d8a3a', '#b86a86', '#3d5a80'];

/** Head and shoulders, centred on 0,0, about 44 units tall. The same name always gets the same face. */
export function face(name, { mood = 'calm', hat } = {}) {
  const k = hash(name);
  const skin = SKIN[k % SKIN.length]; const hair = HAIR[(k >>> 4) % HAIR.length]; const cloth = CLOTH[(k >>> 8) % CLOTH.length];
  const style = (k >>> 12) % 5; const beard = ((k >>> 16) % 4) === 0; const cap = hat ?? ['none', 'none', 'hood', 'cap', 'bun', 'none'][(k >>> 20) % 6];
  const mouth = { calm: 'M-4 7q4 2 8 0', happy: 'M-5 6q5 6 10 0', shock: 'M-2 8a2.4 3 0 1 0 4.8 0a2.4 3 0 1 0-4.8 0', sour: 'M-4 9q4-4 8 0' }[mood];
  return s('g', {},
    s('path', { d: 'M-17 24c0-11 7-14 17-14s17 3 17 14z', fill: cloth }),
    s('path', { d: 'M-5 9h10v6q-5 5-10 0z', fill: skin, style: { filter: 'brightness(.88)' } }),
    cap === 'hood' && s('path', { d: 'M-15 6c-3-20 6-26 15-26s18 6 15 26l-6 6h-18z', fill: cloth, style: { filter: 'brightness(.8)' } }),
    style === 1 && cap !== 'hood' && s('path', { d: 'M-13 12c-4-22 0-28 13-28s17 6 13 28z', fill: hair }),
    s('ellipse', { cx: 0, cy: -1, rx: 11, ry: 12.5, fill: skin }),
    cap !== 'hood' && s('path', { d: ['M-12-2c-1-13 5-14 12-14s13 1 12 14c-3-7-7-8-12-8s-9 1-12 8z', 'M-12-1c0-14 5-15 12-15s12 1 12 15c-4-10-8-9-12-9s-8-1-12 9z', 'M-12-4c1-12 6-12 12-12s13 2 12 12c-6-6-16-7-24 0z', 'M-12 0c-2-16 7-16 13-16s13 4 11 14c-4-4-6-8-10-8-6 0-10 2-14 10z', 'M-11-7c3-9 7-9 11-9s9 1 11 9c-6-3-16-3-22 0z'][style], fill: hair }),
    cap === 'bun' && s('circle', { cx: 0, cy: -17, r: 5, fill: hair }),
    cap === 'cap' && s('path', { d: 'M-13-6q0-11 13-11t13 11q-13-4-26 0z', fill: cloth, style: { filter: 'brightness(1.2)' } }),
    cap === 'wig' && s('path', { d: 'M-14 10c-5-20 2-28 14-28s19 8 14 28l-5-2c1-12 0-16-9-16s-10 4-9 16z', fill: '#f3eee2' }),
    cap === 'helm' && s('path', { d: 'M-14-4c0-14 6-17 14-17s14 3 14 17h5v3h-38v-3z', fill: '#26406e' }),
    s('circle', { cx: -4.2, cy: 0, r: 1.5, fill: '#20150f' }), s('circle', { cx: 4.2, cy: 0, r: 1.5, fill: '#20150f' }),
    beard && s('path', { d: 'M-10 3q10 6 20 0q0 13-10 13t-10-13z', fill: hair }),
    s('path', { d: mouth, fill: mood === 'shock' ? '#5a1f18' : 'none', stroke: '#5a1f18', 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
}
