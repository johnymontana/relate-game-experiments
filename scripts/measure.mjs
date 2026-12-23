// What each game costs in a real browser. Plays every game by script, one at a time, and reads the counters the
// games keep on every statement. Usage: node scripts/measure.mjs [--slow 4] [slug ...]
// --slow 4 makes Chromium run its processor four times slower, which is the usual stand-in for a mid-range phone.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
import { root } from './paths.mjs';
import { GAMES } from '../site/catalog.js';

const pw = createRequire(import.meta.url)('playwright'); const args = process.argv.slice(2); const i = args.indexOf('--slow'); const slow = i >= 0 ? Number(args.splice(i, 2)[1]) : 1;
const server = await serve(0, { isolate: true }); const browser = await pw.chromium.launch(); const out = {};
for (const slug of args.length ? args : GAMES.map((g) => g.slug)) {
  const { default: play } = await import(`./play/${slug}.mjs`); const page = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  if (slow > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  // The play scripts may deal several games in one page. Keep every world's counters, and what it held when it closed.
  await page.addInitScript(() => { globalThis.__worlds = []; let cur = null; const keep = () => { if (cur && cur.dbs.size) { const n = [...cur.dbs.values()].reduce((a, d) => { try { const c = d.counts(); return [a[0] + c.nodes, a[1] + c.rels]; } catch { return a; } }, [0, 0]); const e = globalThis.__worlds.find((x) => x.w === cur); if (e) Object.assign(e, { n }); else globalThis.__worlds.push({ w: cur, n }); } }; globalThis.__keep = () => { cur = globalThis.__arcade?.world; keep(); }; setInterval(globalThis.__keep, 250); });
  await page.goto(`http://localhost:${server.address().port}/?fast&nohelp${play.query ?? '&seed=11'}`); await page.waitForFunction(() => globalThis.__arcade?.ready && globalThis.__arcade.warm, null, { timeout: 60000 }); // through the menu, like a player
  const deal = await page.evaluate(async (s) => { const t = performance.now(); location.hash = s; while (!globalThis.__arcade.game) await new Promise((r) => setTimeout(r, 1)); return performance.now() - t; }, slug); await page.waitForTimeout(80);
  const tap = async (act) => page.locator(`[data-act="${act}"]`).first().click({ timeout: 20000 });
  try { await play({ page, tap, shot: async () => {}, size: 'phone', call: (fn, a) => page.evaluate(fn, a) }); } catch (err) { console.error(slug, String(err.message).split('\n')[0]); }
  out[slug] = await page.evaluate(() => { globalThis.__keep(); const all = globalThis.__worlds; const t = all.flatMap((x) => x.w.times).sort((a, b) => a - b); const at = (p) => t[Math.min(t.length - 1, Math.floor(t.length * p))]; const sum = (f) => all.reduce((n, x) => n + f(x), 0); return { boot: globalThis.__arcade.loadMs, worlds: all.length, peak: Math.max(...all.map((x) => x.w.total.peakOpen)), opened: sum((x) => x.w.total.opened), statements: sum((x) => x.w.total.queries), writes: sum((x) => x.w.total.writes), crossings: sum((x) => x.w.total.crossings), dbMs: sum((x) => x.w.total.ms), p50: at(0.5), p95: at(0.95), p99: at(0.99), max: t.at(-1), nodes: Math.max(...all.map((x) => x.n[0])), rels: Math.max(...all.map((x) => x.n[1])) }; });
  out[slug].deal = deal; await page.close(); const o = out[slug]; console.log(`${slug.padEnd(12)} peak ${o.peak} dbs, ${o.statements} statements, ${o.crossings} crossings, p50 ${o.p50.toFixed(2)} p95 ${o.p95.toFixed(2)} max ${o.max.toFixed(1)} ms, engine ${Math.round(o.boot)} ms, game open in ${Math.round(o.deal)} ms`);
}
await browser.close(); server.close();
const file = path.join(root, `bench/games-${slow}x.json`); const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; fs.writeFileSync(file, `${JSON.stringify({ ...old, ...out }, null, 1)}\n`);
