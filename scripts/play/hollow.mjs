export default async function play({ page, tap, shot, call, size }) {
  await call(() => globalThis.__arcade.game.deal(2));
  await shot('ready');
  // Drive it with the test autopilot through the real keyboard path, and check the frame rate while it runs.
  await call(async () => {
    const { autopilot } = await import('./games/hollow/logic.js');
    globalThis.__frames = [];
    let last = performance.now();
    const loop = (now) => {
      globalThis.__frames.push(now - last); last = now;
      const g = globalThis.__arcade.game?.logic;
      if (g && !g.over && g.you.to == null) {
        const real = g.steer; let dir; g.steer = (d) => { dir = d; }; autopilot(g); g.steer = real;
        if (dir) dispatchEvent(new KeyboardEvent('keydown', { key: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir] }));
      }
      globalThis.__loop = requestAnimationFrame(loop);
    };
    dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    loop(performance.now());
  });
  await page.waitForTimeout(2500);
  if (size === 'phone') { const b = await page.locator('.board').boundingBox(); await page.mouse.move(b.x + 100, b.y + 200); await page.mouse.down(); await page.mouse.move(b.x + 40, b.y + 200, { steps: 4 }); await page.mouse.up(); }
  await tap('bar');
  await page.waitForTimeout(300);
  await shot('mid');
  await page.waitForTimeout(6000);
  const f = await call(() => { cancelAnimationFrame(globalThis.__loop); return globalThis.__frames.sort((a, b) => a - b); });
  return `frame p50 ${f[f.length >> 1].toFixed(1)} p95 ${f[Math.floor(f.length * 0.95)].toFixed(1)} ms`;
}
