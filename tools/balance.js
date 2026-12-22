// How hard is each difficulty? "Solved" sees every card; "fair" plays only from what a person can see.
import { newGame, apply, rngFrom } from '../src/engine.js';
import { solve, hint } from '../src/solver.js';
import { MODES } from '../src/modes.js';
const [N = 16, W = 100, H = 16, only] = process.argv.slice(2).map((x, i) => i < 3 ? +x : x);
for (const [k, { cfg }] of Object.entries(MODES)) {
  if (only && !k.includes(only)) continue;
  let w = 0, tl = 0; const t0 = Date.now();
  for (let i = 0; i < N; i++) { const r = solve(newGame('b' + i, cfg), { width: W }); if (r.won) { w++; tl += r.s.turnNo; } }
  let hw = 0, hc = 0, ht = 0;
  for (let i = 0; i < H; i++) { let s = newGame('b' + i, cfg), g = 0; const rng = rngFrom(i); while (s.status === 'playing' && g++ < 400) s = apply(s, hint(s, { worlds: 3, width: 8, depth: 10, rng })); hw += s.status === 'won'; hc += s.candles.length; ht += s.turnNo; }
  console.log(k.padEnd(10), `solved ${w}/${N} in ~${tl / w | 0} turns`, `fair ${hw}/${H}, ${(hc / H).toFixed(1)} candles, ${ht / H | 0} turns`, `${(Date.now() - t0) / 1000 | 0}s`);
}
