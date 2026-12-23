export default async function play({ page, tap, shot, call }) {
  await call(() => globalThis.__arcade.game.deal(1));
  for (let t = 0; t < 40; t++) {
    if (await call(() => globalThis.__arcade.game.logic.over)) break;
    if (t === 5) { await tap('jam'); await page.waitForTimeout(30); }
    const o = await call(() => globalThis.__arcade.game.logic.bot());
    await page.locator(`[data-id="${o.to}"]`).dispatchEvent('click');
    if (t === 4) await shot('mid');
    await tap(`go-${o.how}`);
    await page.waitForTimeout(40);
    if (t === 5) { await tap('file-red'); await shot('jammed'); }
  }
  await shot('end');
  return call(() => globalThis.__arcade.game.logic.over);
}
