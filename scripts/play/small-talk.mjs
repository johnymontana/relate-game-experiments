export default async function play({ page, tap, shot, call }) {
  for (let day = 0; day < 9; day++) {
    if (await call(() => globalThis.__arcade.game.logic.over)) break;
    for (let k = 0; k < 2; k++) {
      const id = await call(() => { const g = globalThis.__arcade.game.logic; return g.people.find((p) => p.trait !== 'loyal' && g.canWhisper(p.id))?.id; });
      if (!id) break;
      await page.locator(`[data-id="${id}"]`).click({ force: true });
      await tap('whisper');
    }
    if (day === 1) {
      await shot('mid');
      await tap('lens');
      await page.locator('.lens-tabs button').nth(2).click();
      await page.waitForTimeout(500);
      await page.locator('.lens-ask button').click();
      await shot('lens');
      await tap('lens-close');
    }
    await tap('night');
    await page.waitForTimeout(40);
  }
  await shot('end');
  return call(() => globalThis.__arcade.game.logic.over);
}
