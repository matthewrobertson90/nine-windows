import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { newGame, apply, moves, bellMoves, blocked, bestFlip, fits, clone, rngFrom } from '../src/engine.js';
import { CARDS, WINDOWS, START, FONT_CLEARS, OPEN_CARD } from '../src/data.js'; import { MODES, HOURS } from '../src/modes.js'; import { solve } from '../src/solver.js';
const count = s => [...s.hands.flat(), ...s.decks.flat(), ...s.rows.flatMap(r => [...r.cards.map(p => p.c), ...r.sleep.flatMap(w => w.deck)]), ...s.font, ...s.clears, ...s.discard, ...s.altar].filter(c => c !== OPEN_CARD);
const num = (n, ...c) => CARDS.find(k => k.kind === 'num' && k.n === n && k.c.join() === c.join()).id;
const table = (hand, o = {}) => { const s = newGame('t', { ...MODES.steady.cfg, ...o }); s.hands[0] = hand; return s; };
const rich = path => path.reduce((s, m) => apply(s, m), null);

test('no card is ever lost or copied, in any mode', () => {
  for (const [k, { cfg }] of [...Object.entries(MODES), ...HOURS.entries()]) for (let g = 0; g < 25; g++) {
    let s = newGame(k + '-' + g, cfg); const rng = rngFrom(k + g), total = count(s).length; assert.equal(new Set(count(s)).size, total);
    for (let i = 0; s.status === 'playing' && i < 500; i++) { const m = [...moves(s), ...(rng() < .1 ? bellMoves(s) : [])], pool = m.length ? m : bellMoves(s); assert.ok(pool.length, 'a live game always has a move'); const f = pool.filter(x => x.t === 'play' || x.t === 'mend' || x.t === 'bless'); const before = JSON.stringify(s), n = apply(s, (f.length && rng() < .8 ? f : pool)[Math.floor(rng() * (f.length && 0 || (f.length && rng() < .8 ? f : pool).length))] || pool[0]); assert.equal(JSON.stringify(s), before, 'apply must not change the old state'); s = n; const c = count(s); assert.equal(c.length, total); assert.equal(new Set(c).size, total); }
  }
});
test('every campaign hour and a sample of each pool can be won, and the win replays', () => {
  const seeds = JSON.parse(readFileSync(new URL('../assets/seeds.json', import.meta.url))); assert.equal(seeds.hours.length, 12); assert.equal(seeds.daily.length, 366);
  const check = (seed, cfg) => { const r = solve(newGame(seed, cfg), { width: 90 }); assert.ok(r.won, seed); let s = newGame(seed, cfg); for (const m of r.path) s = apply(s, m); assert.equal(s.status, 'won'); assert.ok(s.candles.length >= s.cfg.target); };
  HOURS.forEach((h, i) => check(seeds.hours[i], h.cfg)); for (const [k, m] of Object.entries(MODES)) for (const n of seeds.modes[k].slice(0, 4)) check(k[0] + n, m.cfg); for (const n of seeds.daily.slice(0, 6)) check('d' + n, MODES.steady.cfg);
});
test('rows enforce order, neighbours and colours', () => {
  const s = table([num(3, 'ruby'), num(2, 'ruby'), num(3, 'emerald'), num(5, 'amber')]); let n = clone(s); n.rows[0].cards = [{ c: num(3, 'ruby') }]; n.rows[1].cards = [{ c: num(3, 'ruby') }]; n.rows[2].cards = [{ c: num(3, 'ruby') }];
  assert.match(blocked(n, 0, num(2, 'emerald')), /climb/); assert.equal(blocked(n, 1, num(2, 'emerald')), ''); assert.match(blocked(n, 1, num(5, 'amber')), /drop/); assert.match(blocked(n, 2, num(3, 'emerald')), /different numbers/); assert.match(blocked(n, 2, num(5, 'ruby')), /colours/);
});
test('clear glass leaves room for a real number', () => {
  const s = table([]); s.rows[0].cards = [{ c: num(3, 'ruby') }, { c: FONT_CLEARS[0] }]; assert.match(blocked(s, 0, num(4, 'emerald')), /climb/); assert.equal(blocked(s, 0, num(5, 'emerald')), '');
});
test('a two-colour card turns itself only when it has to', () => {
  const s = table([]), rb = num(2, 'ruby', 'sapphire'); s.rows[2].cards = [{ c: num(5, 'ruby') }]; assert.equal(bestFlip(s, 2, rb, false), true); s.rows[2].cards = [{ c: num(5, 'amber') }]; assert.equal(bestFlip(s, 2, rb, false), false); assert.equal(bestFlip(s, 2, rb, true), true);
});
test('shadows ban cards from rows until mended, but not from the font', () => {
  const c = num(1, 'ruby'); let s = table([c, num(2, 'ruby')]); s.awake = [{ id: 'heron', mend: null }]; assert.match(blocked(s, 0, c), /Heron/); assert.equal(apply(s, { t: 'font', c }).font.length, 1); s = apply(s, { t: 'mend', cards: [c], pattern: 'edge', id: 'heron' }); assert.equal(s.awake[0].mend, 'edge'); assert.equal(blocked(s, 0, num(1, 'emerald')), '');
});
test('patterns', () => {
  const clr = FONT_CLEARS[0]; assert.ok(fits('edge', [num(9, 'amber')])); assert.ok(!fits('edge', [num(5, 'ruby')])); assert.ok(fits('pair', [num(3, 'ruby'), num(3, 'emerald')])); assert.ok(fits('triple', [num(3, 'ruby'), clr, num(3, 'emerald')]));
  assert.ok(fits('hue', [num(2, 'ruby', 'sapphire'), num(1, 'ruby'), num(5, 'ruby')])); assert.ok(!fits('hues', [num(1, 'ruby'), num(2, 'ruby'), clr])); assert.ok(fits('trinity', [num(1, 'ruby'), num(5, 'ruby'), clr])); assert.ok(!fits('trinity', [num(1, 'ruby'), num(1, 'emerald'), clr]));
});
test('the font pays out clear glass, then drowns you; a winning move beats drowning', () => {
  const c = num(1, 'ruby'), f = [2, 3, 4, 5].map(n => num(n, 'emerald')); let s = table([c, num(2, 'ruby')]); s.font = f; const k = s.clears.length; let n = apply(s, { t: 'font', c }); assert.equal(n.clears.length, k - 1); assert.equal(n.font.length, 0); assert.ok(n.hands[0].some(x => CARDS[x].src === 'font'));
  s.clears = []; n = apply(s, { t: 'font', c }); assert.equal(n.status, 'lost'); s.candles = ['all', 'bottom', 'altar']; s.awake = ['heron', 'stag', 'owl'].map((id, i) => ({ id, mend: i ? 'x' + i : null })); n = apply(s, { t: 'mend', cards: [c], pattern: 'edge', id: 'heron' }); assert.equal(n.status, 'won');
});
test('waking a window deals its cards to the finisher and opens a space', () => {
  let s = table([num(5, 'ruby')]); s.rows[0].cards = [1, 2, 3].map((n, i) => ({ c: num(n, ['emerald', 'ruby', 'amber'][i]) })); s = apply(s, { t: 'play', c: num(5, 'ruby'), row: 0 }); assert.equal(s.pending.t, 'wake'); const id = s.rows[0].sleep[0].id, d = s.decks[0].length; s = apply(s, { t: 'wake', id }); assert.equal(s.rows[0].cards.length, 0); assert.equal(s.rows[0].sleep.length, 2); assert.equal(s.decks[0].length + s.hands[0].length, d + 8); assert.equal(s.turn, 1);
});
test('an empty keeper loses unless a bell can save them', () => {
  let s = table([num(1, 'ruby'), num(2, 'ruby')]); s.hands[1] = []; assert.equal(apply(s, { t: 'font', c: num(1, 'ruby') }).status, 'playing'); s.bells[1] = 0; assert.equal(apply(s, { t: 'font', c: num(1, 'ruby') }).status, 'lost');
});
