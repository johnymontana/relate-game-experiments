export default async function play({ page, tap, shot, call }) {
  await page.waitForFunction(() => globalThis.__arcade.game.logic?.shelf);
  let mixes = 0;
  for (let n = 0; n < 60; n++) {
    if (await call(() => globalThis.__arcade.game.logic.over)) break;
    const x = await call(() => { const g = globalThis.__arcade.game.logic; const o = g.orders()[0]; return { o: o.id, ...g.hint(o.id), books: g.open.length }; });
    if (x.have) { await tap(`give-${x.o}`); if (await page.locator('dialog[open]').count()) { const over = await call(() => globalThis.__arcade.game.logic.over); if (over) break; if (x.books === 1) await shot('book'); await tap('dlg-ok'); } continue; }
    if (n === 0) { await page.locator(`[data-act="order-${x.o}"]`).click(); await shot('order'); }
    for (const id of x.mix) await page.locator(`.gr-jar[data-id="${id}"]`).click();
    if (++mixes === 14) await shot('mid');
    await tap('mix');
    if (mixes === 14) await shot('made');
    if (mixes === 5) { await tap('hint'); await call(() => globalThis.__arcade.game.draw()); const on = page.locator('.gr-jar[aria-pressed=true]'); while (await on.count()) await on.first().click(); }
  }
  await shot('end');
  return call(() => `${globalThis.__arcade.game.logic.over}, ${globalThis.__arcade.game.logic.candles} candles left`);
}
