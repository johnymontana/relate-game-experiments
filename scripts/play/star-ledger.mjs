export default async function play({ page, tap, shot, call }) {
  const say = page.locator('[data-act^="story-"]');
  let told = false;
  for (let n = 0; n < 30; n++) {
    const s = await call(() => { const g = globalThis.__arcade.game.logic; if (g.over) return { over: g.over }; const here = g.goods(); const far = [...g.days()].filter(([, d]) => d && g.day + d <= 24); let best = null;
      const G = { ore: 10, grain: 8, spores: 15, crystal: 20, alloy: 30, rations: 22, medicine: 46, lenses: 58, engines: 88, drones: 124 };
      for (const [port, d] of far) { const a = g.about(port); for (const x of here) if (x.made && a.needs.some((q) => q.id === x.id) && !a.makes.some((q) => q.id === x.id)) { const q = a.seen.find((y) => y.id === x.id); const v = Math.min(g.cash / x.buy, g.room()) * ((q?.sell ?? G[x.id] * 1.35) - x.buy) / d; if (!best || v > best.v) best = { v, port, id: x.id }; } }
      return { sell: g.cargo().filter((c) => here.some((x) => x.id === c.id && x.sell > c.paid / c.n)).map((c) => c.id), best: best ?? (far[0] && { port: far[0][0] }), refit: g.hold < 2 && g.cash > [350, 900][g.hold] * 2 }; });
    if (s.over) break;
    if (n === 0) await shot('market');
    if (s.sell.length) { await tap('q99'); for (const id of s.sell) await tap(`sell-${id}`); }
    if (s.refit) await tap('refit');
    if (!told && n > 1 && await say.count()) { told = true; await say.first().click(); await shot('news'); }
    if (!s.best) { await tap('retire'); break; }
    const id = s.best.id; if (id && !(await page.locator(`[data-act="buy-${id}"]`).isDisabled())) { await tap('q99'); await tap(`buy-${id}`); }
    await page.locator(`[data-id="${s.best.port}"]`).dispatchEvent('click'); if (n === 4) await shot('port'); await tap('sail'); if (n === 6) await shot('mid');
  }
  await shot('end');
  return call(() => { const g = globalThis.__arcade.game.logic; return `${g.over} with ${g.cash}`; });
}
