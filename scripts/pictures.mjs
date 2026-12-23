// Makes the README's banner, posters and moving picture from the running site. Needs Playwright, and ffmpeg for the clip.
// Usage: node scripts/pictures.mjs [stills] [clip]     (both when neither is named)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
import { root } from './paths.mjs';

const pw = createRequire(import.meta.url)('playwright'); const want = process.argv.slice(2); const does = (x) => !want.length || want.includes(x);
const out = (...p) => path.join(root, 'docs', ...p); const server = await serve(0); const base = `http://localhost:${server.address().port}`; const browser = await pw.chromium.launch();
const small = (file) => { const t = `${file}.tmp.png`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none', t]); fs.renameSync(t, file); };

async function stills() {
  fs.mkdirSync(out('posters'), { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(base); await page.waitForFunction(() => globalThis.__arcade?.ready); await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.poster .sheet{border-radius:0;box-shadow:none;width:300px;height:400px;transform:none!important;transition:none}' }); await page.waitForTimeout(200);
  for (const el of await page.locator('.poster').all()) { const file = out('posters', `${await el.getAttribute('data-game')}.png`); await el.locator('.sheet').evaluate((x) => { x.style.cssText = 'position:fixed;left:0;top:0;z-index:9'; }); await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 300, height: 400 } }); await el.locator('.sheet').evaluate((x) => { x.style.cssText = ''; }); small(file); }
  await page.evaluate(() => {
    const order = ['small-talk', 'hollow', 'archipelago', 'night-line', 'both-ways', 'fogline', 'grimoire', 'layer-job', 'studbook', 'star-ledger', 'rulebound', 'paper-trail'];
    const wall = document.createElement('div'); wall.className = 'wallpaper'; for (const g of order) { const a = document.querySelector(`[data-game="${g}"]`); a.querySelector('.cap').remove(); wall.append(a); }
    const h = document.createElement('div'); h.className = 'words'; h.innerHTML = '<h1>Relate Game Cabinet</h1><p>Twelve browser games. Each one runs on several graph databases at once.</p>';
    document.querySelector('#app').replaceChildren(h, wall); document.body.className = 'banner';
  });
  await page.addStyleTag({ content: `.banner{margin:0;background:#0f3d3a;color:#fff7e6;width:1280px;height:440px;overflow:hidden}.banner #app{display:block;position:relative;width:1280px;height:440px;overflow:hidden}
    .banner .words{position:absolute;left:44px;top:0;bottom:0;width:320px;display:grid;align-content:center;gap:20px}.banner h1{font:700 104px/.86 "Big Shoulders Display";margin:0}.banner p{font:400 21px/1.4 "Atkinson Hyperlegible";margin:0;color:#dcebe5}
    .banner .wallpaper{position:absolute;left:968px;top:107px;display:grid;grid-template-columns:repeat(6,300px);gap:34px;zoom:.42}.banner .poster{display:block}` });
  await page.waitForTimeout(200); await page.screenshot({ path: out('img', 'banner.png'), clip: { x: 0, y: 0, width: 1280, height: 440 } }); small(out('img', 'banner.png')); await page.close();
}
// Four phones side by side, each played by script at a human pace.
const CLIPS = [
  ['small-talk', async ({ page, touch, call }) => {
    for (let day = 0; day < 3; day++) {
      const id = await call(() => { const g = globalThis.__arcade.game.logic; const can = g.people.filter((p) => p.trait !== 'loyal' && g.canWhisper(p.id)); return (can.find((p) => p.trait !== 'gossip') ?? can[0])?.id; });
      if (id) { await touch(`[data-id="${id}"]`); await touch('[data-act="whisper"]'); }
      await touch('[data-act="night"]'); await page.waitForTimeout(2600);
    }
  }],
  ['hollow', async ({ page, call }) => {
    await call(async () => {
      globalThis.__arcade.game.deal(2); const { autopilot } = await import('./games/hollow/logic.js');
      const loop = () => { const g = globalThis.__arcade.game?.logic;
        if (g && !g.over && g.you.to == null) { const real = g.steer; let dir; g.steer = (d) => { dir = d; }; autopilot(g); g.steer = real; if (dir) dispatchEvent(new KeyboardEvent('keydown', { key: `Arrow${dir[0].toUpperCase()}${dir.slice(1)}` })); }
        requestAnimationFrame(loop); };
      dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })); loop();
    });
    await page.waitForTimeout(LONG * 1000);
  }],
  ['both-ways', async ({ touch, call }) => {
    const { LEVELS } = await import('../site/games/both-ways/levels.js'); const { compile, solve } = await import('../site/games/both-ways/solver.js');
    await call((n) => globalThis.__arcade.game.deal(n), 7);
    for (const m of solve(compile(LEVELS[7]))) await touch(m.kind === 'walk' || m.kind === 'unlock' ? `[data-id="${m.to}"]` : `[data-act="${m.kind === 'shift' ? `line-${m.line}` : m.kind}"]`, 620);
  }],
  ['night-line', async ({ page, touch, call }) => {
    await call(() => globalThis.__arcade.game.deal(1));
    for (let t = 0; t < 12 && !(await call(() => globalThis.__arcade.game.logic.over)); t++) { const o = await call(() => globalThis.__arcade.game.logic.bot()); await touch(`[data-id="${o.to}"]`); await touch(`[data-act="go-${o.how}"]`); await page.waitForTimeout(500); }
  }],
];
const LONG = 11; const RATE = 10; const PHONE = { width: 390, height: 780 }; const SHOWN = { w: 222, h: 444 };

async function film(slug, play, dir) {
  const cx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true }); const page = await cx.newPage(); await page.goto(`${base}/?nohelp#${slug}`);
  await page.waitForFunction(() => globalThis.__arcade?.ready && globalThis.__arcade.game, null, { timeout: 30000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  const call = (f, a) => page.evaluate(f, a); const cdp = await cx.newCDPSession(page); const frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { const f = path.join(dir, `${slug}-${String(frames.length).padStart(4, '0')}.png`); fs.writeFileSync(f, Buffer.from(data, 'base64')); frames.push([metadata.timestamp, f]); cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); });
  // A ring shows where the finger lands.
  const touch = async (sel, pause = 700) => { const el = page.locator(sel).first(); const b = await el.boundingBox(); if (b) await call(([x, y]) => { const d = document.createElement('i'); d.style.cssText = `position:fixed;left:${x - 24}px;top:${y - 24}px;width:48px;height:48px;border-radius:50%;background:#fff9;border:3px solid #000a;z-index:99999;pointer-events:none;transition:opacity .3s`; document.body.append(d); setTimeout(() => { d.style.opacity = 0; }, 260); setTimeout(() => d.remove(), 600); }, [b.x + b.width / 2, b.y + b.height / 2]); await page.waitForTimeout(160); await el.dispatchEvent('click'); await page.waitForTimeout(pause); };
  await cdp.send('Page.startScreencast', { format: 'png' }); const run = play({ page, touch, call }).catch((e) => { if (!/closed/.test(e.message)) console.error(slug, e.message.slice(0, 200)); });
  await Promise.race([run, page.waitForTimeout((LONG + 1) * 1000)]); await cdp.send('Page.stopScreencast'); await cx.close();
  const start = frames[0][0] + 0.3; const pick = Array.from({ length: LONG * RATE }, (_, i) => frames.findLast((f) => f[0] <= start + i / RATE)?.[1] ?? frames[0][1]); pick.forEach((f, i) => fs.copyFileSync(f, path.join(dir, `${slug}.${String(i).padStart(4, '0')}.png`))); console.log(slug, frames.length, 'frames');
}
async function clip() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-')); for (let i = 0; i < CLIPS.length; i += 2) await Promise.all(CLIPS.slice(i, i + 2).map(([slug, play]) => film(slug, play, dir)));
  const gap = 22; const W = CLIPS.length * (SHOWN.w + gap) + gap; const H = SHOWN.h + gap * 2; const at = (i) => gap + i * (SHOWN.w + gap);
  // The mask is the ground with a rounded window for each phone.
  const page = await browser.newPage({ viewport: { width: W, height: H } }); await page.setContent(`<body style="margin:0"><svg width="${W}" height="${H}"><defs><mask id="m"><rect width="100%" height="100%" fill="#fff"/>${CLIPS.map((_, i) => `<rect x="${at(i)}" y="${gap}" width="${SHOWN.w}" height="${SHOWN.h}" rx="18"/>`).join('')}</mask></defs><rect width="100%" height="100%" fill="#0f3d3a" mask="url(#m)"/>${CLIPS.map((_, i) => `<rect x="${at(i)}" y="${gap}" width="${SHOWN.w}" height="${SHOWN.h}" rx="18" fill="none" stroke="#fff7e6" stroke-width="3"/>`).join('')}</svg>`); const mask = path.join(dir, 'mask.png'); await page.screenshot({ path: mask, omitBackground: true }); await page.close();
  const chain = CLIPS.map((_, i) => `[${i}]scale=${SHOWN.w}:${SHOWN.h}:flags=lanczos[p${i}]`).join(';'); let last = 'bg'; const lay = CLIPS.map((_, i) => { const s = `[${last}][p${i}]overlay=${at(i)}:${gap}:shortest=1[o${i}]`; last = `o${i}`; return s; }).join(';');
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...CLIPS.flatMap(([slug]) => ['-framerate', String(RATE), '-i', path.join(dir, `${slug}.%04d.png`)]), '-i', mask, '-filter_complex', `color=0x0f3d3a:s=${W}x${H}:r=${RATE}[bg];${chain};${lay};[${last}][${CLIPS.length}]overlay=0:0,split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', out('img', 'play.gif')]);
  fs.rmSync(dir, { recursive: true }); console.log('play.gif', W, H, Math.round(fs.statSync(out('img', 'play.gif')).size / 1024), 'KB');
}
if (does('stills')) await stills();
if (does('clip')) await clip();
await browser.close(); server.close();
