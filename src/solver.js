// Beam search. With known decks it proves a deal can be won; with reshuffled decks it gives fair hints.
import { apply, moves, bellMoves, spaces, ruleOf, clone, shuffle, blocked } from './engine.js';
import { CARDS } from './data.js';

export const W = { poor: 6, slack: 16, doom: 70, rich: 4, wake: 8, candle: 60, mend: 12, shadow: 7, fill: 5 };
export function value(s) {
  if (s.status === 'won') return 1e6 - s.turnNo;
  if (s.status === 'lost') return -1e6;
  let v = s.candles.length * W.candle + s.awake.length * W.wake + s.used.length * W.mend + s.altar.length * 14 + s.clears.length * 8 - s.font.length * 1.2 + s.favours * 7;
  const early = s.awake.slice(0, 3).filter(a => a.mend).length, later = s.awake.slice(3, 6).filter(a => a.mend).length;
  v += early * early * 4 + later * later * 5 - s.awake.filter(a => !a.mend).length * W.shadow;
  // How many cards each row still needs, counting rows that have painted themselves into a corner.
  const lefts = [];
  s.rows.forEach((r, i) => {
    if (r.closed) { v += 25; return; }
    let left = spaces(r) - r.cards.length; const last = r.cards.at(-1), k = last && CARDS[last.c], rule = ruleOf(r);
    v += r.cards.length * W.fill;
    if (k?.n && !last.w) { const room = rule === 'rising' ? 9 - k.n : rule === 'falling' ? k.n - 1 : 9; if (room < left) { v -= (left - room) * 10; left += (left - room) * 1.5; } else v += Math.min(room - left, 3) * 1.5; }
    if (r.sleep.length) lefts.push(left);
  });
  lefts.sort((a, b) => a - b);
  // A keeper running low must finish a row before the cards run out. Match the poorest keepers to the nearest rows.
  const n = [0, 1, 2].map(i => s.hands[i].length + s.decks[i].length + ((i - s.turn + 3) % 3) * 0.34).sort((a, b) => a - b);
  let sum = 0;
  n.forEach((x, i) => {
    v += W.rich * Math.min(x, 14);
    if (x >= W.poor) { v += W.slack * 3; return; }
    if (i >= lefts.length) { v += W.slack * Math.min(x - 2, 3); return; }
    sum += lefts[i]; const slack = x - sum / 3;
    v += W.slack * Math.min(slack, 3) - (slack < 0.8 ? W.doom * (0.8 - slack) : 0);
  });
  s.bells.forEach((b, i) => { v += b * 4; });
  return v;
}
const key = s => s.turn + '|' + s.hands.map(h => h.slice().sort((a, b) => a - b).join()).join('/') + '|' + s.decks.map(d => d.length).join() + '|' + s.rows.map(r => r.cards.map(p => p.c + (p.f ? 'f' : '')).join() + ':' + r.sleep.length).join('/') + '|' + s.font.length + s.used.length + s.favours + s.altar.length + (s.pending ? s.pending.t + (s.pending.left || '') : '') + s.awake.map(a => a.id[1] + (a.mend ? 1 : 0)).join('');

export function solve(start, { width = 60, depth = 260, noise = 0, rng = Math.random } = {}) {
  let beam = [{ s: start, v: 0, path: null }], best = null;
  for (let d = 0; d < depth && beam.length; d++) {
    const next = new Map();
    for (const node of beam) {
      const bells = node.s.pending ? [] : bellMoves(node.s).filter(m => m.who === node.s.turn);
      for (const m of [...moves(node.s), ...bells]) {
        const s = apply(node.s, m); if (s.status === 'lost') continue;
        const child = { s, v: value(s) + (noise ? rng() * noise : 0), path: { m, up: node.path } };
        if (s.status === 'won') return { won: true, path: unroll(child.path), s };
        const k = key(s), old = next.get(k); if (!old || old.v < child.v) next.set(k, child);
      }
    }
    // Keep a spread of board shapes, or the beam crowds onto whichever row is easiest right now.
    const seen = new Map(), cap = Math.max(2, width / 12 | 0);
    beam = [...next.values()].sort((a, b) => b.v - a.v).filter(({ s }) => {
      const k = s.rows.map(r => r.laps * 8 + r.cards.length).join() + s.hands.map((h, i) => h.length + s.decks[i].length > 4 ? 1 : 0).join('');
      const n = seen.get(k) || 0; seen.set(k, n + 1); return n < cap;
    }).slice(0, width);
    if (beam[0]) best = beam[0];
  }
  return { won: false, path: best ? unroll(best.path) : [], s: best?.s, alive: beam.length > 0 };
}
const unroll = p => { const o = []; for (; p; p = p.up) o.push(p.m); return o.reverse(); };

// Reshuffles what the player can't see, so a hint never relies on hidden cards.
export function imagine(s, rng = Math.random) {
  const t = clone(s);
  t.decks = t.decks.map(d => shuffle(d, rng));
  t.rows.forEach(r => { r.sleep = r.sleep.map(w => ({ ...w, deck: shuffle(w.deck, rng) })); });
  return t;
}
export function hint(s, { worlds = 6, width = 14, depth = 14, rng = Math.random } = {}) {
  const tally = new Map();
  for (let i = 0; i < worlds; i++) {
    const r = solve(imagine(s, rng), { width, depth, rng }); if (!r.path.length) continue;
    const k = JSON.stringify(r.path[0]), e = tally.get(k) || { m: r.path[0], n: 0 }; e.n += 1 + (r.won ? 1 : 0); tally.set(k, e);
  }
  const top = [...tally.values()].sort((a, b) => b.n - a.n)[0];
  return top?.m || moves(s).sort((a, b) => value(apply(s, b)) - value(apply(s, a)))[0] || bellMoves(s)[0] || null;
}
export { blocked };
