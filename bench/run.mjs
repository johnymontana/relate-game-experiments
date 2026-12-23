// node run.mjs            every store, each in its own process, one after another
// node run.mjs --one js   one store, results as JSON on the last line
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import { worlds, ask, WHAT } from './data.mjs';

const STORES = ['relate', 'sqlite', 'ladybug', 'graphology', 'js'];
const ONCE = ['minds', 'load']; const HEAVY = { fork: 12, minds: 5, load: 7 };
const pct = (t, p) => t[Math.min(t.length - 1, Math.floor(t.length * p))];

async function one(id) {
  const m = await import(`./stores/${id}.mjs`); const w = worlds(); const base = process.memoryUsage().rss; let t = performance.now(); const lib = await m.boot(); const boot = performance.now() - t; const up = process.memoryUsage().rss; const S = m.open(lib, w); const out = { boot, bootMb: (up - base) / 1e6, ops: {}, answers: {} };
  for (const k of ['minds', 'recall', 'load', 'ready', 'read', 'near', 'route', 'safe', 'reach', 'supply', 'kin', 'access', 'plot', 'fork', 'tune', 'routeTuned', 'safeTuned', 'supplyTuned', 'write']) {
    if (k === 'ready' || k === 'tune') { S[k]?.(); continue; } if (!S[k]) continue;
    const max = HEAVY[k] ?? 4000; const times = []; const args = ask[k] ?? (() => []); const key = []; const end = performance.now() + (ONCE.includes(k) ? 5000 : 900);
    if (!ONCE.includes(k)) for (let i = 0; i < 40 && performance.now() < end - 500; i++) S[k](...args(i)); // warm up
    for (let i = 0; i < max && (times.length < 3 || performance.now() < end); i++) { t = performance.now(); const a = S[k](...args(i)); times.push(performance.now() - t); if (i < 12) key.push(a); }
    times.sort((a, b) => a - b); out.ops[k] = { p50: pct(times, 0.5), p95: pct(times, 0.95), n: times.length }; out.answers[k] = key;
  }
  return out;
}
/** Memory of 100 stores: what the engine's own WebAssembly memory grew by, plus what the JavaScript heap grew by.
 * The size of the whole process is no use here. It moves by 100 MB from run to run as V8 compiles the engine. */
async function mem(id) {
  const seen = new Set(); const note = (x) => { for (const v of Object.values(x ?? {})) if (v instanceof WebAssembly.Memory) seen.add(v); };
  const { Instance, instantiate, instantiateStreaming } = WebAssembly;
  WebAssembly.Instance = new Proxy(Instance, { construct(T, a) { const x = new T(...a); note(x.exports); Object.values(a[1] ?? {}).forEach(note); return x; } });
  const watch = (fn) => fn && (async (m, imports) => { const r = await fn.call(WebAssembly, m, imports); note((r.instance ?? r).exports); Object.values(imports ?? {}).forEach(note); return r; });
  WebAssembly.instantiate = watch(instantiate); WebAssembly.instantiateStreaming = watch(instantiateStreaming);
  const m = await import(`./stores/${id}.mjs`); const w = worlds(); w.mind(0); const lib = await m.boot(); const a = m.open(lib, w); a.minds(1); a.recall(0, 40);
  const read = () => { globalThis.gc(); globalThis.gc(); return { wasm: [...seen].reduce((n, x) => n + x.buffer.byteLength, 0), heap: process.memoryUsage().heapUsed }; };
  const x = read(); const b = m.open(lib, w); b.minds(100); const y = read();
  return { mindsMb: (y.wasm - x.wasm + Math.max(0, y.heap - x.heap)) / 1e6, emptyMb: x.wasm / 1e6, wasmMb: (y.wasm - x.wasm) / 1e6, heapMb: (y.heap - x.heap) / 1e6, alive: a.recall(0, 40) + b.recall(3, 40) };
}
const f = (ms) => (ms < 0.001 ? '<0.001' : ms < 0.1 ? ms.toFixed(3) : ms < 10 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : String(Math.round(ms)));

if (process.argv[2] === '--mem') { console.log(JSON.stringify(await mem(process.argv[3]))); process.exit(0); }
if (process.argv[2] === '--one') { console.log(JSON.stringify(await one(process.argv[3]))); process.exit(0); }
const child = (flag, s) => JSON.parse(execFileSync(process.execPath, ['--expose-gc', new URL(import.meta.url).pathname, flag, s], { maxBuffer: 1e8, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim().split('\n').at(-1));
const res = {}; for (const s of STORES) { const t = Date.now(); res[s] = child('--one', s); Object.assign(res[s], (({ mindsMb, emptyMb }) => ({ mindsMb, emptyMb }))(child('--mem', s))); console.error(`${s} done in ${((Date.now() - t) / 1000).toFixed(1)} s`); }
let wrong = 0; for (const s of STORES) for (const [k, a] of Object.entries(res[s].answers)) { const right = res.js.answers[k.replace('Tuned', '')]; const n = Math.min(a.length, right.length); if (JSON.stringify(a.slice(0, n)) !== JSON.stringify(right.slice(0, n))) { wrong++; console.error(`DISAGREES ${s} ${k}: ${JSON.stringify(a)} but the answer key says ${JSON.stringify(right)}`); } }

const here = new URL('.', import.meta.url).pathname; const gz = (p) => { const b = fs.readFileSync(p); return [b.length, zlib.gzipSync(b, { level: 9 }).length]; }; const root = `${here}../node_modules/@relate/relate-wasm/`; const nm = `${here}node_modules/`;
const sizes = { relate: [gz(`${root}relate_bg.wasm`), gz(`${root}relate.js`)], sqlite: [gz(`${nm}@sqlite.org/sqlite-wasm/dist/sqlite3.wasm`), gz(`${nm}@sqlite.org/sqlite-wasm/dist/index.mjs`)], ladybug: [gz(`${nm}@ladybugdb/wasm-core/sync/index.js`)], graphology: [gz(`${nm}graphology/dist/graphology.umd.min.js`)], js: [[0, 0]] };
const names = {}; const lines = {}; for (const s of STORES) names[s] = (await import(`./stores/${s}.mjs`)).name;
const size = (s) => { const [a, b] = sizes[s].reduce((x, y) => [x[0] + y[0], x[1] + y[1]]); return a ? `${(a / 1e6).toFixed(2)} MB, ${(b / 1e6).toFixed(2)} MB gzipped` : 'nothing'; };
const row = (label, cell) => `| ${label} | ${STORES.map(cell).join(' | ')} |`;
const md = [`Median milliseconds, with the 95th percentile in brackets. Node ${process.version}, ${os.cpus()[0].model}, ${new Date().toISOString().slice(0, 10)}.`, '', row('Question', (s) => names[s]), `|---|${STORES.map(() => '---:|').join('')}`, ...Object.keys(WHAT).map((k) => row(WHAT[k], (s) => `${f(res[s].ops[k].p50)} (${f(res[s].ops[k].p95)})`)), ...['route', 'safe', 'supply'].map((k) => row(`${WHAT[k]}, remodelled`, (s) => (res[s].ops[`${k}Tuned`] ? `${f(res[s].ops[`${k}Tuned`].p50)} (${f(res[s].ops[`${k}Tuned`].p95)})` : ''))), row('Start the engine', (s) => f(res[s].boot)), row('Memory of the empty engine', (s) => (res[s].emptyMb ? `${res[s].emptyMb.toFixed(1)} MB` : 'nothing')), row('Memory added by the 100 stores', (s) => `${res[s].mindsMb.toFixed(res[s].mindsMb < 100 ? 1 : 0)} MB`), row('Download', size)].join('\n');
fs.writeFileSync(`${here}results.json`, JSON.stringify({ when: new Date().toISOString(), node: process.version, cpu: os.cpus()[0].model, sizes, res }, null, 1)); fs.writeFileSync(`${here}results.md`, `${md}\n`); console.log(md); console.log(wrong ? `\n${wrong} answers disagree` : '\nEvery store gave the same answers.'); process.exit(wrong ? 1 : 0);
