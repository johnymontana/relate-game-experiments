export default async function play({ page, tap, shot, call }) {
  let cards = 0;
  for (let n = 0; n < 160; n++) {
    const s = await call(() => { const g = globalThis.__arcade.game.logic; if (g.over) return { over: g.over };
      const c = g.hand.findIndex((x) => ['fold', 'beckon', 'mirror', 'banish'].includes(x) && g.targets(x).length); const map = g.map(); const at = g.at(); const hurt = (r) => r.things.filter((t) => t.kind === 'monster').reduce((a, t) => a + Math.max(0, t.n - g.blade), 0);
      const opts = map.filter((r) => r.id !== at && (!r.walked || r.things.length)).map((r) => { const p = g.path(r.id); const nx = g.next().find((x) => x.id === r.id); return p ? { to: p[1], v: hurt(r) * 1.3 + p.length * 0.4 - (r.things.some((t) => t.kind !== 'monster') ? 3 : 0) + (r.stairs ? 1.5 : 0) } : nx?.y === 'GATE' && g.keys ? { to: r.id, v: 0 } : null; }).filter(Boolean).sort((a, b) => a.v - b.v);
      const gate = g.ways().find((w) => w.y === 'GATE' && [w.a, w.b].some((q) => g.path(q))); const alt = gate && [gate.a, gate.b].map((q) => g.path(q)).find(Boolean)?.[1];
      return { card: c, target: c >= 0 ? g.targets(g.hand[c])[0] : null, to: opts[0]?.to ?? alt ?? g.next().find((x) => x.y === 'EXIT')?.id, floor: g.floor }; });
    if (s.over) break;
    if (s.card >= 0 && n > 2 && cards < 5) { await tap(`card-${s.card}`); if (cards === 1) await shot('card'); await page.locator(`[data-id="${s.target}"]`).dispatchEvent('click'); cards++; await shot(`played${cards}`); continue; }
    await page.locator(`[data-id="${s.to}"]`).dispatchEvent('click'); if (n === 9 || n === 20) await shot(`t${n}`);
  }
  await shot('end');
  return call(() => { const g = globalThis.__arcade.game.logic; return `${g.over} on floor ${g.floor}, ${g.score()} points`; });
}
