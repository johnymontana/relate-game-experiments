export default async function play({ page, tap, shot, call }) {
  await call(() => globalThis.__arcade.game.deal(2)); await page.waitForTimeout(40);
  const g = await call(() => { const L = globalThis.__arcade.game.logic; return { plan: L.d.plan, names: L.names, years: L.rules.years, trips: L.rules.trips }; });
  for (let y = 0; y < g.years; y++) {
    for (const m of g.plan.slice(y * g.trips, (y + 1) * g.trips)) if (m) {
      await page.locator(`[data-id="${g.names[m.a]}.${m.k}"]`).dispatchEvent('click'); if (y === 0) await shot('pick');
      await page.locator(`[data-isle="${g.names[m.b]}"]`).dispatchEvent('click'); if (y === 1) await shot('forecast'); await tap('send');
    }
    await tap('year'); if (y === 4) await shot('mid');
  }
  await shot('end');
  return call(() => `${globalThis.__arcade.game.logic.over}, ${globalThis.__arcade.game.logic.alive()} alive`);
}
