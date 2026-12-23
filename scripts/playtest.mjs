// Plays every game in a real browser, on a phone and on a desktop, and fails on any page error,
// console error or sideways overflow. Usage: node scripts/playtest.mjs [slug ...] [--shots dir] [--scale 2] [--url address]
// With --url it plays a published copy instead of starting its own server.
// At a scale above 1 the pictures are meant for people, so pop-up messages are left out of them.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
import { root } from './paths.mjs';

let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { console.error('Playwright is needed for playtests: npm i -g playwright'); process.exit(2); }
const args = process.argv.slice(2);
const at = args.indexOf('--shots');
const shots = at >= 0 ? args.splice(at, 2)[1] : null;
const sc = args.indexOf('--scale'); const scale = sc >= 0 ? Number(args.splice(sc, 2)[1]) : 1;
const ur = args.indexOf('--url'); const url = ur >= 0 ? args.splice(ur, 2)[1].replace(/\/$/, '') : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const all = fs.globSync('*.mjs', { cwd: path.join(root, 'scripts/play') }).map((f) => f.slice(0, -4)).sort();
const slugs = args.length ? args : all;

const server = url ? null : await serve(0);
const base = url ?? `http://localhost:${server.address().port}`;
const browser = await pw.chromium.launch();
const SIZES = { phone: { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1280, height: 800 } } };
let failed = 0;

async function one(slug, size) {
  const { default: play } = await import(`./play/${slug}.mjs`);
  const cx = await browser.newContext({ ...SIZES[size], deviceScaleFactor: scale });
  const page = await cx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const shot = async (n) => { if (shots && scale > 1) await page.addStyleTag({ content: '.toasts{visibility:hidden}' }); if (shots) await page.screenshot({ path: path.join(shots, `${slug}-${size}-${n}.png`) }); };
  const t = Date.now();
  try {
    await page.goto(`${base}/?fast&nohelp${play.query ?? ''}#${slug}`);
    await page.waitForFunction(() => globalThis.__arcade?.ready && (globalThis.__arcade.game || globalThis.__arcade.errors.length), null, { timeout: 30000 });
    if (await page.evaluate(() => !globalThis.__arcade.game)) throw new Error(`did not start: ${await page.evaluate(() => globalThis.__arcade.errors.join(' '))}`);
    await page.waitForTimeout(80);
    await shot('start');
    const tap = async (act) => page.locator(`[data-act="${act}"]`).first().click({ timeout: 4000 });
    const out = await play({ page, tap, shot, size, call: (fn, a) => page.evaluate(fn, a) });
    const wide = await page.evaluate(() => { const st = document.querySelector('.stage'); return Math.max(document.documentElement.scrollWidth - innerWidth, st.scrollWidth - st.clientWidth); });
    if (wide > 1) errors.push(`content is ${wide}px too wide`);
    errors.push(...await page.evaluate(() => globalThis.__arcade.errors));
    const sum = await page.evaluate(() => globalThis.__arcade.world?.summary());
    console.log(`${errors.length ? 'FAIL' : 'ok  '} ${slug.padEnd(14)} ${size.padEnd(8)} ${((Date.now() - t) / 1000).toFixed(1)}s  ${out ?? ''}  ${sum ? `${sum.peakOpen} dbs, ${sum.queries} statements, p50 ${sum.p50.toFixed(2)} p95 ${sum.p95.toFixed(2)} ms` : ''}`);
  } catch (err) { errors.push(String(err.message).slice(0, 600)); await shot('failed'); console.log(`FAIL ${slug} ${size}`); }
  if (errors.length) { failed++; console.log(`     ${[...new Set(errors)].join('\n     ')}`); }
  await cx.close();
}
const jobs = slugs.flatMap((x) => Object.keys(SIZES).map((z) => [x, z]));
await Promise.all(Array.from({ length: 3 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await one(...j); }));
await browser.close(); server?.close();
process.exit(failed ? 1 : 0);
