import { LEVELS } from '../../site/games/both-ways/levels.js';
import { compile, solve } from '../../site/games/both-ways/solver.js';

export default async function play({ page, tap, shot, call }) {
  for (const l of [0, 3, 7]) {
    await call((n) => globalThis.__arcade.game.deal(n), l);
    const path = solve(compile(LEVELS[l]));
    let k = 0;
    for (const m of path) {
      if (m.kind === 'walk' || m.kind === 'unlock') await page.locator(`[data-id="${m.to}"]`).dispatchEvent('click');
      else await tap(m.kind === 'shift' ? `line-${m.line}` : m.kind);
      if (++k === 10) { await tap('undo'); await tap('hint'); if (m.kind === 'walk' || m.kind === 'unlock') await page.locator(`[data-id="${m.to}"]`).dispatchEvent('click'); else await tap(m.kind === 'shift' ? `line-${m.line}` : m.kind); }
      if (k === 13) await shot(`level${l + 1}`);
    }
    if (!(await call(() => globalThis.__arcade.game.logic.over))) throw new Error(`level ${l + 1} not solved`);
    await page.locator('[data-act="dlg-again"]').click();
  }
  return 'won 3 levels';
}
