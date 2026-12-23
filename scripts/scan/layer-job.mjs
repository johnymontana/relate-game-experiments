// Finds buildings that need both the breakers and the terminals. node scripts/scan/layer-job.mjs <seed> <seconds> '<spec json>' [longest]
import { draft, solve } from '../../site/games/layer-job/model.js';

const seed = Number(process.argv[2]); const end = Date.now() + Number(process.argv[3]) * 1000; const spec = JSON.parse(process.argv[4]); const best = [];
for (let k = seed * 1e6; Date.now() < end; k++) {
  const L = draft(k, spec); if (!L) continue;
  const p = solve(L, undefined, { limit: 40000 }); if (!p) continue;
  const n = (kind) => p.filter((m) => m.kind === kind).length;
  if (!n('cut') || !n('hack') || p.length > (Number(process.argv[5]) || 99)) continue;
  const noCut = solve(L, undefined, { ban: (m) => m.kind === 'cut', limit: 40000 }) === null; const noHack = solve(L, undefined, { ban: (m) => m.kind === 'hack', limit: 40000 }) === null;
  best.push({ seed: k, score: n('cut') * 4 + n('hack') * 3 - n('wait') * 1.5 + p.length * 0.3 + (noCut ? 8 : 0) + (noHack ? 8 : 0), par: p.length, cuts: n('cut'), hacks: n('hack'), waits: n('wait'), noCut, noHack, seen: p.seen });
  best.sort((a, b) => b.score - a.score); best.length = Math.min(best.length, 5);
}
for (const b of best) console.log(JSON.stringify(b));
