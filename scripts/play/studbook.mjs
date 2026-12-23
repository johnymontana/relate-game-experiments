export default async function play({ page, tap, shot, call }) {
  const L = '() => globalThis.__arcade.game.logic';
  for (let y = 0; y < 8; y++) {
    const pair = await call(() => { const g = globalThis.__arcade.game.logic; const o = g.dragons(); let best = null; for (const a of o) for (const b of o) if (a.sex === 'M' && b.sex === 'F' && o.length < 9) { const v = Math.max(...g.orders.map((q) => g.odds(q, a.id, b.id))) - g.kinship(a.id, b.id).f * 2; if (!best || v > best[2]) best = [a.id, b.id, v]; } return best; });
    if (pair) { for (const id of pair.slice(0, 2)) await page.locator(`.sb-card[data-id="${id}"]`).click(); if (y === 0) await shot('pair'); await page.locator('[data-act="breed"]').click(); }
    const buy = await call(() => { const g = globalThis.__arcade.game.logic; return g.market().find((m) => m.price < g.coins - 5)?.id; });
    if (buy && y < 3) { await page.locator(`.sb-card[data-id="${buy}"]`).click(); await tap('check'); if (y === 0) await shot('market'); await tap('buy'); }
    const sale = await call(() => { const g = globalThis.__arcade.game.logic; for (const o of g.orders) for (const d of g.dragons()) if (g.fits(o, d)) return d.id; return null; });
    if (sale) { await page.locator(`.sb-card[data-id="${sale}"]`).click(); if (y < 3) await shot('sell'); await tap('sell'); }
    await tap('season'); if (await call(() => globalThis.__arcade.game.logic.over)) break;
  }
  await shot('end'); void L;
  return call(() => `renown ${globalThis.__arcade.game.logic.renown}`);
}
