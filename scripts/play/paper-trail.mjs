export default async function play({ page, tap, shot, call }) {
  await call(() => globalThis.__arcade.game.deal(1));
  const steps = await call(() => globalThis.__arcade.game.logic.oracle());
  for (const [i, [agency, id]] of steps.entries()) {
    await page.locator(`[data-id="${id}"]`).dispatchEvent('click');
    await tap(`ask-${agency}`);
    if (i === 3 || i === 7) await shot(`step${i}`);
  }
  await tap('suspects'); await shot('suspects');
  const who = await call(() => globalThis.__arcade.game.logic.boss.name);
  await page.locator(`[data-id="${who}"]`).dispatchEvent('click');
  await shot('charge');
  await tap('accuse'); await tap('dlg-yes'); await page.waitForTimeout(60); await shot('end');
  return call(() => `${globalThis.__arcade.game.logic.over}, ${globalThis.__arcade.game.logic.stars} stars`);
}
