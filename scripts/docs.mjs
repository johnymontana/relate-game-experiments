// Fills the measured numbers into the READMEs and draws the charts from them, so nobody types them by hand.
// Reads bench/results.json, bench/games-1x.json and bench/games-4x.json. Usage: node scripts/docs.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { root } from './paths.mjs';
import { charts } from './charts.mjs';
import { GAMES, ROOMS } from '../site/catalog.js';

const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'); const json = (f) => JSON.parse(read(f));
const fast = json('bench/games-1x.json'); const slow = json('bench/games-4x.json'); const bench = read('bench/results.md').trim();
const ms = (x) => (x < 0.095 ? x.toFixed(2) : x < 9.95 ? x.toFixed(x < 1 ? 2 : 1) : Math.round(x).toString()); const n = (x) => x.toLocaleString('en-US');
const PLAY = json('package.json').homepage;

const blocks = {
  bench: () => bench.split('\n').slice(2).join('\n'),
  machine: () => bench.split('\n')[0],
  // The front page's wall of posters: groups of four across, a pair of small groups sharing a row.
  games: () => {
    const cell = (slug) => { const g = GAMES.find((x) => x.slug === slug); return `<td width="25%" valign="top"><a href="${PLAY}#${slug}"><img src="docs/posters/${slug}.png" alt="Play ${g.title}"></a><br><b><a href="${PLAY}#${slug}">${g.title}</a></b><br>${g.line}<br><sub>${g.kind}, ${g.count}.<br><a href="site/games/${slug}/README.md">How it works</a></sub></td>`; };
    const rows = []; for (const r of ROOMS) { if (!rows.length || rows.at(-1).reduce((k, x) => k + x.games.length, 0) + r.games.length > 4) rows.push([]); rows.at(-1).push(r); }
    return ['<table>', ...rows.flatMap((rs) => ['<tr>', ...rs.map((r) => `<th colspan="${r.games.length}" align="left" valign="top">${r.title}</th>`), '</tr>', '<tr>', ...rs.flatMap((r) => r.games.map(cell)), '</tr>']), '</table>'].join('\n');
  },
  browser: () => ['| Game | Most open at once | Nodes, relationships | Statements in a scripted session | Crossings | Median, 95th percentile | On a CPU 4× slower | Slowest at 4× | Game opens in (1×, 4×) |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...GAMES.map(({ slug, title }) => { const a = fast[slug]; const b = slow[slug]; return `| ${title} | ${a.peak} | ${n(a.nodes)}, ${n(a.rels)} | ${n(a.statements)} | ${n(a.crossings)} | ${ms(a.p50)}, ${ms(a.p95)} ms | ${ms(b.p50)}, ${ms(b.p95)} ms | ${ms(b.max)} ms | ${Math.round(a.deal)}, ${Math.round(b.deal)} ms |`; })].join('\n'),
};
const measured = (slug) => { const a = fast[slug]; const b = slow[slug]; return ['## Measured', '', `One scripted session in Chromium, ${a.worlds === 1 ? 'one game' : `${a.worlds} games in a row`}. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.`, '', '| | Desktop | CPU 4× slower |', '|---|---:|---:|',
  `| Databases open at once, at most | ${a.peak} | ${b.peak} |`, `| Statements (of which writes) | ${n(a.statements)} (${n(a.writes)}) | ${n(b.statements)} (${n(b.writes)}) |`, `| Crossings between databases | ${n(a.crossings)} | ${n(b.crossings)} |`,
  `| Median statement | ${ms(a.p50)} ms | ${ms(b.p50)} ms |`, `| 95th percentile | ${ms(a.p95)} ms | ${ms(b.p95)} ms |`, `| Slowest statement | ${ms(a.max)} ms | ${ms(b.max)} ms |`, `| From tapping the poster to a playable game | ${Math.round(a.deal)} ms | ${Math.round(b.deal)} ms |`, '', `At its largest the session held ${n(a.nodes)} nodes and ${n(a.rels)} relationships across all its databases. How this was measured: [bench](../../../bench/README.md).`].join('\n'); };

let stale = 0; const check = process.argv.includes('--check');
const fill = (file, get) => { const old = read(file); const now = old.replace(/<!-- (\w+)(?::([\w-]+))? -->(?:[\s\S]*?<!-- \/\1 -->)?/g, (all, name, arg) => { const v = get(name, arg); return v == null ? all : `<!-- ${name}${arg ? `:${arg}` : ''} -->\n${v}\n<!-- /${name} -->`; }); if (now !== old) { stale++; if (!check) fs.writeFileSync(path.join(root, file), now); console.log(`${check ? 'out of date' : 'updated'}: ${file}`); } };
for (const f of ['README.md', 'bench/README.md']) fill(f, (name) => blocks[name]?.());
for (const { slug } of GAMES) fill(`site/games/${slug}/README.md`, (name, arg) => (name === 'measured' ? measured(arg) : null));
for (const [file, now] of Object.entries(charts())) { const f = path.join(root, file); if (fs.existsSync(f) && read(file) === now) continue; stale++; if (!check) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, now); } console.log(`${check ? 'out of date' : 'updated'}: ${file}`); }
if (check && stale) process.exit(1); if (!stale) console.log('all up to date');
