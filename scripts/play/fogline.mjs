export default async function play({ page, tap, shot, call }) {
  await call(() => globalThis.__arcade.game.deal(1));
  await page.waitForTimeout(50);
  for (let t = 0; t < 30; t++) {
    if (await call(() => globalThis.__arcade.game.logic.over)) break;
    if (t === 4) { // spend an order on a bluff at the capital
      const seat = await call(() => globalThis.__arcade.game.logic.map('you').find((r) => r.seat === 'you' && r.owner === 'you').id);
      if (!(await page.locator('.fl-seat').count())) await page.locator(`[data-id="${seat}"]`).dispatchEvent('click');
      await tap('strong'); await shot('bluff');
    }
    for (let k = 0; k < 3; k++) {
      const o = await call(() => { const g = globalThis.__arcade.game.logic; return g.over ? null : g.plan('you'); });
      if (!o) break;
      if (await page.locator('dialog[open]').count()) break;
      const on = await page.locator('.fl-seat').count(); // clear any selection first
      if (on) await call(() => globalThis.__arcade.game.refresh());
      await page.locator(`[data-id="${o.from}"]`).dispatchEvent('click');
      if (!(await page.locator('.fl-goal').count())) await page.locator(`[data-id="${o.from}"]`).dispatchEvent('click');
      await page.locator(`[data-id="${o.to}"]`).dispatchEvent('click');
      if (t === 2 && k === 0) { await tap('spy'); await shot('spy'); }
    }
    if (await page.locator('dialog[open]').count()) break;
    await tap('end');
    if (t === 5) await shot('mid');
  }
  await shot('end');
  return call(() => globalThis.__arcade.game.logic.over);
}
