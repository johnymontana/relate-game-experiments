// Pictures of the front page. Usage: node scripts/hubshot.mjs outDir [scale]
import path from 'node:path';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const pw = createRequire(import.meta.url)('playwright'); const [dir, scale = '1'] = process.argv.slice(2);
const server = await serve(0); const b = await pw.chromium.launch(); const errors = [];
for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1280, 800]]) {
  const page = await b.newPage({ viewport: { width, height }, deviceScaleFactor: Number(scale) }); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction(() => globalThis.__arcade?.ready); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(dir, `hub-${name}.png`), fullPage: true }); console.log(name, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'px too wide');
}
console.log(errors.length ? errors.join('\n') : 'no errors'); await b.close(); server.close(); process.exit(errors.length ? 1 : 0);
