// Finds deals the solver can win and rates them with a player that can't see hidden cards.
import { writeFileSync } from 'node:fs'; import { newGame, apply, rngFrom } from '../src/engine.js'; import { solve, hint } from '../src/solver.js'; import { MODES, HOURS } from '../src/modes.js';
const fair = (seed, cfg, k) => { let s = newGame(seed, cfg), g = 0; const rng = rngFrom(seed + k); while (s.status === 'playing' && g++ < 400) s = apply(s, hint(s, { worlds: 3, width: 8, depth: 9, rng })); return s; };
const out = { hours: [], modes: {}, daily: [] }, t0 = Date.now(), W = 90;
HOURS.forEach((h, i) => { const c = []; for (let k = 0; c.length < 4 && k < 80; k++) { const s = `h${i}-${k}`; if (!solve(newGame(s, h.cfg), { width: W }).won) continue; let w = 0; for (let j = 0; j < 5; j++) w += fair(s, h.cfg, j).status === 'won'; c.push([s, w]); } c.sort((a, b) => b[1] - a[1]); out.hours.push(c[0][0]); console.log(h.name, JSON.stringify(c)); });
for (const [k, m] of Object.entries(MODES)) { const l = out.modes[k] = []; let n = 0; const want = 60; while (l.length < want && n < 1200) { if (solve(newGame(`${k[0]}${n}`, m.cfg), { width: W }).won) l.push(n); n++; } console.log(k, l.length, 'of', n, (Date.now() - t0) / 1000 | 0); writeFileSync('assets/seeds.json', JSON.stringify(out)); }
for (let n = 0; out.daily.length < 366 && n < 4000; n++) if (solve(newGame(`d${n}`, MODES.steady.cfg), { width: W }).won) out.daily.push(n);
writeFileSync('assets/seeds.json', JSON.stringify(out)); console.log('daily', out.daily.length, (Date.now() - t0) / 1000 | 0);
