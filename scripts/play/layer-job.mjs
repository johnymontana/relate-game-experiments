import { solve, draft } from '../../site/games/layer-job/model.js';
import { LEVELS } from '../../site/games/layer-job/logic.js';

export default async function play({ page, tap, shot, call }) {
  for (const l of [0, 4]) {
    await call((n) => globalThis.__arcade.game.deal(n), l);
    const path = solve(draft(LEVELS[l].seed, LEVELS[l].spec)); let k = 0;
    if (l === 4) for (const y of ['power', 'network', 'guards']) { await tap(`layer-${y}`); await shot(y); }
    await tap('layer-building');
    for (const m of path) {
      if (m.kind === 'move') await page.locator(`[data-id="${m.to}"]`).dispatchEvent('click'); else { if (m.kind === 'cut') await shot(`cut${l}`); await tap(m.kind === 'hack' ? `hack-${m.id}` : m.kind); }
      if (++k === 5) await tap('hint');
    }
    const over = await call(() => globalThis.__arcade.game.logic.over); if (over !== 'won') throw new Error(`level ${l + 1}: ${over}`);
    await page.locator('[data-act="dlg-again"]').click();
  }
  return 'won 2 jobs';
}
