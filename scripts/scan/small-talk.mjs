// Which seeds make a village that sensible random play wins sometimes, but not always?
import { engine } from '../../test/engine.js';
import { World } from '../../site/lib/relate.js';
import { rng } from '../../site/lib/rng.js';
import { SmallTalk, randomTurn } from '../../site/games/small-talk/logic.js';
engine();
const [level, from, to, n = 12] = process.argv.slice(2).map(Number);
for (let seed = from; seed <= to; seed++) {
  const c = {};
  for (let k = 1; k <= n; k++) {
    const w = new World('t'); const g = new SmallTalk(w, { level, seed }); const r = rng(k);
    while (!g.over) randomTurn(g, r);
    c[g.over] = (c[g.over] ?? 0) + 1; w.destroy();
  }
  console.log(level, seed, JSON.stringify(c));
}
