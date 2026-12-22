// Pure rules. apply(state, move) returns a new state and never touches the old one.
// Pass an array as the third argument to collect the events the board animates.
import { CARDS, WINDOWS, START, FONT_CLEARS, SPARE, OPEN_CARD, PATTERNS, COLORS } from './data.js';

export const DEFAULTS = {
  colors: ['ruby', 'emerald', 'amber'], refill: [3, 2, 2], bells: 2, favours: 3, clears: 3, target: 4,
  spare: 0, // extra clear panes dealt into the keepers' decks
  bottom: ['open'], top: ['rising'], middle: ['falling'], shuffleBottom: false,
};

export function rngFrom(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h |= 0; h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const shuffle = (a, rng) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function newGame(seed, config = {}) {
  const cfg = { ...DEFAULTS, ...config }, rng = rngFrom(seed), ids = Object.values(WINDOWS);
  const decks = cfg.colors.map((c, i) => shuffle([...START[c], ...(i < cfg.spare ? [SPARE[i]] : [])], rng));
  const rows = [cfg.top, cfg.middle, cfg.bottom].map((rules, f) => ({
    rules: f === 2 && cfg.shuffleBottom ? shuffle(rules, rng) : rules.slice(), laps: 0, closed: false, open: false, cards: [],
    sleep: shuffle(ids.filter(w => w.family === f), rng).slice(0, 3).map(w => ({ id: w.id, deck: shuffle(w.deck, rng) })),
  }));
  return {
    v: 1, seed: String(seed), cfg, turn: 0, turnNo: 1, hands: decks.map((d, i) => d.splice(0, cfg.refill[i])), decks,
    bells: [cfg.bells, cfg.bells, cfg.bells], favours: cfg.favours, rows, awake: [], font: [], clears: FONT_CLEARS.slice(0, cfg.clears),
    discard: [], used: [], candles: [], altar: [], pending: null, status: 'playing', reason: '',
  };
}

export const clone = s => ({
  ...s, hands: s.hands.map(h => h.slice()), decks: s.decks.map(d => d.slice()), bells: s.bells.slice(),
  rows: s.rows.map(r => ({ ...r, rules: r.rules.slice(), cards: r.cards.slice(), sleep: r.sleep.slice() })),
  awake: s.awake.map(a => ({ ...a })), font: s.font.slice(), clears: s.clears.slice(), discard: s.discard.slice(),
  used: s.used.slice(), candles: s.candles.slice(), altar: s.altar.slice(), pending: s.pending && { ...s.pending },
});

export const spaces = r => 7 - r.sleep.length;
export const ruleOf = r => r.open ? 'open' : r.rules[0];
export const shadows = s => s.awake.filter(a => !a.mend).map(a => WINDOWS[a.id]);
const isWild = p => p.w || CARDS[p.c].kind === 'clear';
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const shadowOn = (s, id) => {
  const c = CARDS[id];
  return shadows(s).find(({ shadow: x }) => c.kind === 'clear' ? x.clear : c.kind === 'num' && (x.n?.includes(c.n) || x.c?.some(k => c.c.includes(k))));
};
const allowed = (n, rule) => rule === 'ends' ? n < 5 || n > 7 : rule === 'odd' ? n % 2 === 1 : rule === 'even' ? n % 2 === 0 : true;
const ORDER = ['ruby', 'sapphire', 'emerald', 'amber'];

// Why a card can't be placed, or '' when it can.
export function blocked(s, rowIndex, id, flip = false) {
  const r = s.rows[rowIndex], c = CARDS[id];
  if (r.closed) return 'This row is finished.';
  if (r.cards.length >= spaces(r)) return 'This row is already full.';
  if (c.kind === 'bless') return 'Blessings aren’t glass. Use this one, or drop it in the font.';
  const sh = shadowOn(s, id);
  if (sh) return `The ${sh.name}’s shadow: ${sh.shadowText.toLowerCase()}.`;
  if (c.kind === 'clear') return '';
  const last = r.cards.at(-1), rule = ruleOf(r);
  if (last && !isWild(last) && CARDS[last.c].kind === 'num') {
    const l = CARDS[last.c];
    if (l.n === c.n) return 'Neighbours need different numbers.';
    const right = last.f ? l.c[0] : l.c.at(-1), left = flip ? c.c.at(-1) : c.c[0];
    if (right === left) return c.c.length > 1 ? 'Touching colours must differ. Try turning the card.' : 'Touching colours must differ.';
  }
  if (!allowed(c.n, rule)) return rule === 'odd' ? 'Only odd numbers here.' : rule === 'even' ? 'Only even numbers here.' : 'Only 1, 2, 3, 4, 8 and 9 here.';
  let start = 0; r.cards.forEach((p, i) => { if (CARDS[p.c].kind === 'open') start = i + 1; });
  const seg = r.cards.slice(start);
  if (rule === 'round') {
    const fits = o => seg.every((p, i) => { const k = CARDS[p.c]; return isWild(p) || k.c.includes('amethyst') || k.c.includes(ORDER[(o + i) % 4]); });
    if (![0, 1, 2, 3].some(o => fits(o) && (c.c.includes('amethyst') || c.c.includes(ORDER[(o + seg.length) % 4])))) return 'The order is ruby, sapphire, emerald, amber.';
  }
  // Clear glass takes no fixed number, so check some number could still fit behind it.
  let prev = null;
  const ok = (a, b) => a !== b && (rule === 'rising' ? b > a : rule === 'falling' ? b < a : rule === 'apart' ? Math.abs(a - b) !== 1 : true);
  for (const p of [...seg, { c: id }]) {
    const ns = (isWild(p) ? ALL : [CARDS[p.c].n]).filter(n => allowed(n, rule));
    prev = prev ? ns.filter(b => prev.some(a => ok(a, b))) : ns;
    if (!prev.length) return rule === 'rising' ? 'Numbers must climb.' : rule === 'falling' ? 'Numbers must drop.' : rule === 'apart' ? 'Neighbours can’t be one apart.' : 'That number can’t follow.';
  }
  return '';
}
// The turn to use for a two-colour card: the wanted way if legal, otherwise the other way if that is.
export const bestFlip = (s, row, id, want = false) => !blocked(s, row, id, want) ? want : CARDS[id].c?.length > 1 && !blocked(s, row, id, !want) ? !want : null;

const nums = c => c.kind === 'clear' ? ALL : [c.n], hues = c => c.kind === 'clear' ? COLORS : c.c;
const distinct = (sets, used = []) => !sets.length || sets[0].some(x => !used.includes(x) && distinct(sets.slice(1), [...used, x]));
export function fits(pattern, ids) {
  const p = PATTERNS.find(x => x.id === pattern), cs = ids.map(i => CARDS[i]);
  if (cs.length !== p.count || cs.some(c => c.kind !== 'num' && c.kind !== 'clear')) return false;
  if (pattern === 'edge') return nums(cs[0]).some(n => n === 1 || n === 9);
  if (pattern === 'pair' || pattern === 'triple') return ALL.some(n => cs.every(c => nums(c).includes(n)));
  if (pattern === 'hue') return COLORS.some(k => cs.every(c => hues(c).includes(k)));
  if (pattern === 'hues') return distinct(cs.map(hues));
  return distinct(cs.map(c => nums(c).filter(n => n === 1 || n === 5 || n === 9)));
}
export const openPatterns = (s, ids) => PATTERNS.filter(p => !s.used.includes(p.id) && fits(p.id, ids));

const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const candle = (s, id, ev) => { if (!s.candles.includes(id)) { s.candles.push(id); ev?.push({ t: 'candle', id }); } };

function checkCandles(s, ev) {
  if (s.awake.length >= 3 && s.awake.slice(0, 3).every(a => a.mend)) candle(s, 'early', ev);
  if (s.awake.length >= 6 && s.awake.slice(3, 6).every(a => a.mend)) candle(s, 'later', ev);
  if (s.awake.length === 9) candle(s, 'all', ev);
  if (s.used.includes('trinity')) candle(s, 'trinity', ev);
  if (s.rows[2].closed) candle(s, 'bottom', ev);
  if (s.altar.length >= 3) candle(s, 'altar', ev);
}
function draw(s, who, n, ev, to = who) {
  for (; n > 0 && s.decks[who].length; n--) { const c = s.decks[who].shift(); s.hands[to].push(c); ev?.push({ t: 'draw', c, who, to }); }
}
function end(s, status, reason, ev) { s.status = status; s.reason = reason; s.pending = null; ev?.push({ t: 'end', status, reason }); }
function pour(s, ids, ev) {
  s.font.push(...ids);
  if (s.font.length < 5) return;
  ev?.push({ t: 'overflow', cards: s.font.slice() });
  s.discard.push(...s.font); s.font = [];
  if (s.clears.length) { const c = s.clears.pop(); s.hands[s.turn].push(c); ev?.push({ t: 'clear', c, who: s.turn }); } else s.drowned = true;
}
function settle(s, i, ev) {
  const r = s.rows[i];
  if (r.cards.length < spaces(r)) return;
  if (r.sleep.length) { s.pending = { t: 'wake', row: i }; ev?.push({ t: 'full', row: i }); return; }
  r.laps++; r.closed = true; ev?.push({ t: 'close', row: i });
  if (i === 0 && s.rows.some((x, j) => j && !x.closed)) s.pending = { t: 'open' };
  if (i === 1) { s.favours = s.cfg.favours; ev?.push({ t: 'favours' }); }
}
function finish(s, ev) {
  checkCandles(s, ev);
  if (s.candles.length >= s.cfg.target) return end(s, 'won', 'The nave is full of light.', ev);
  if (s.drowned) return end(s, 'lost', 'The font overflowed with no clear glass left to give.', ev);
  if (s.pending) return;
  draw(s, s.turn, s.cfg.refill[s.turn] - s.hands[s.turn].length, ev);
  s.turn = (s.turn + 1) % 3; s.turnNo++; ev?.push({ t: 'turn', who: s.turn });
  if (!canAct(s)) end(s, 'lost', 'has no cards left to play.', ev);
}
const canAct = s => s.hands[s.turn].length > 0 || (s.bells[s.turn] > 0 && s.decks[s.turn].length > 0);

function mendWith(s, pattern, target, ev) {
  need(!s.used.includes(pattern), 'That pattern is already spent.');
  const a = s.awake.find(x => x.id === target && !x.mend); need(a, 'Choose a window that still casts a shadow.');
  a.mend = pattern; s.used.push(pattern); ev?.push({ t: 'mend', id: target, pattern });
}

export function apply(state, m, ev) {
  need(state.status === 'playing', 'This vigil is over.');
  const s = clone(state), q = s.pending, hand = s.hands[s.turn];
  const take = id => { const i = hand.indexOf(id); need(i >= 0, 'That card isn’t in this keeper’s hand.'); hand.splice(i, 1); return id; };
  if (m.t === 'bell') {
    need(s.bells[m.who] > 0 && s.decks[m.who].length, 'No bell to ring, or no cards to draw.');
    s.bells[m.who]--; ev?.push({ t: 'bell', who: m.who }); draw(s, m.who, 1, ev);
    if (q?.t === 'scarab' && s.decks.every(d => !d.length)) { s.pending = null; finish(s, ev); }
    return s;
  }
  if (q) {
    need(m.t === q.t, 'Finish the choice in front of you first.');
    if (q.t === 'wake') {
      const r = s.rows[q.row], w = r.sleep.find(x => x.id === m.id); need(w, 'That window isn’t in this row.');
      s.decks[s.turn].push(...w.deck); s.awake.push({ id: w.id, mend: null }); r.sleep = r.sleep.filter(x => x !== w);
      ev?.push({ t: 'wake', id: w.id, row: q.row, who: s.turn, cards: r.cards.map(p => p.c) });
      s.discard.push(...r.cards.map(p => p.c).filter(c => c !== OPEN_CARD)); r.cards = []; r.open = false; r.laps++;
      if (r.rules.length > 1) r.rules.shift();
      s.pending = null;
    } else if (q.t === 'open') {
      const r = s.rows[m.row]; need(m.row > 0 && r && !r.closed, 'Choose the middle or bottom row.');
      r.open = true; r.cards.push({ c: OPEN_CARD }); s.pending = null; ev?.push({ t: 'play', c: OPEN_CARD, row: m.row }); settle(s, m.row, ev);
    } else {
      need(s.decks[m.who]?.length, 'That deck is empty.'); draw(s, m.who, 1, ev, s.turn);
      if (!--q.left || s.decks.every(d => !d.length)) s.pending = null;
    }
    finish(s, ev); return s;
  }
  if (m.t === 'play') {
    const why = blocked(s, m.row, m.c, m.flip); need(!why, why); take(m.c);
    s.rows[m.row].cards.push({ c: m.c, f: !!m.flip }); ev?.push({ t: 'play', c: m.c, row: m.row }); settle(s, m.row, ev);
  } else if (m.t === 'font') {
    take(m.c); ev?.push({ t: 'font', cards: [m.c] }); pour(s, [m.c], ev);
  } else if (m.t === 'give') {
    need(s.favours > 0, 'No favours left.'); need(m.to !== s.turn && s.hands[m.to], 'Choose another keeper.');
    take(m.c); s.hands[m.to].push(m.c); s.favours--; ev?.push({ t: 'give', c: m.c, to: m.to });
  } else if (m.t === 'mend') {
    need(new Set(m.cards).size === m.cards.length && fits(m.pattern, m.cards), 'Those cards don’t make that pattern.');
    mendWith(s, m.pattern, m.id, ev); m.cards.forEach(take); ev?.push({ t: 'font', cards: m.cards }); pour(s, m.cards, ev);
  } else if (m.t === 'bless') {
    const c = CARDS[m.c]; need(c?.kind === 'bless', 'That isn’t a blessing.'); take(m.c);
    const id = c.src; ev?.push({ t: 'bless', c: m.c, id });
    if (WINDOWS[id].family === 0) s.altar.push(m.c);
    else if (id === 'ram' && s.rows.some(r => r.cards.some(p => p.c !== OPEN_CARD))) {
      const r = s.rows[m.row], i = r ? r.cards.findIndex(p => p.c === m.target && p.c !== OPEN_CARD) : -1; need(i >= 0, 'Choose a card in a row.');
      hand.push(r.cards[i].c); r.cards[i] = { c: m.c, w: true }; ev?.push({ t: 'swap', c: m.target, row: m.row });
    } else {
      s.discard.push(m.c);
      if (id === 'owl') s.hands.forEach((_, i) => draw(s, i, 1, ev));
      if (id === 'hare') s.favours = Math.min(s.cfg.favours, s.favours + 1);
      if (id === 'fox' && foxCan(s)) { need(m.pattern !== 'trinity', 'The Fox can’t copy 1, 5, 9.'); mendWith(s, m.pattern, m.id, ev); }
      if (id === 'serpent') { const i = s.discard.findIndex(x => CARDS[x].kind === 'clear'); if (i >= 0) s.clears.push(s.discard.splice(i, 1)[0]); }
      if (id === 'crab' && s.font.length) {
        const t = m.targets || []; need(new Set(t).size === t.length && t.length === Math.min(2, s.font.length) && t.every(x => s.font.includes(x)), 'Choose two cards from the font.');
        s.font = s.font.filter(x => !t.includes(x)); hand.push(...t);
      }
      if (id === 'scarab' && s.decks.some(d => d.length)) s.pending = { t: 'scarab', left: 3 };
    }
  } else need(false, 'Unknown move.');
  finish(s, ev); return s;
}
export const foxCan = s => s.awake.some(a => !a.mend) && PATTERNS.some(p => p.id !== 'trinity' && !s.used.includes(p.id));

export function moves(s) {
  if (s.status !== 'playing') return [];
  const q = s.pending, out = [], hand = s.hands[s.turn];
  if (q?.t === 'wake') return s.rows[q.row].sleep.map(w => ({ t: 'wake', id: w.id }));
  if (q?.t === 'open') return [1, 2].filter(i => !s.rows[i].closed).map(row => ({ t: 'open', row }));
  if (q?.t === 'scarab') return [0, 1, 2].filter(i => s.decks[i].length).map(who => ({ t: 'scarab', who }));
  const dark = s.awake.filter(a => !a.mend), placed = s.rows.flatMap((r, row) => r.cards.filter(p => p.c !== OPEN_CARD).map(p => ({ row, target: p.c })));
  for (const c of hand) {
    const k = CARDS[c];
    for (let row = 0; row < 3; row++) for (const flip of k.c?.length > 1 ? [false, true] : [false]) if (!blocked(s, row, c, flip)) out.push({ t: 'play', c, row, flip });
    out.push({ t: 'font', c });
    if (s.favours) for (let to = 0; to < 3; to++) if (to !== s.turn) out.push({ t: 'give', c, to });
    if (k.kind === 'bless') {
      const b = { t: 'bless', c };
      if (k.src === 'fox' && foxCan(s)) { for (const p of PATTERNS) if (p.id !== 'trinity' && !s.used.includes(p.id)) for (const a of dark) out.push({ ...b, pattern: p.id, id: a.id }); }
      else if (k.src === 'ram' && placed.length) for (const p of placed) out.push({ ...b, ...p });
      else if (k.src === 'crab' && s.font.length) { if (s.font.length === 1) out.push({ ...b, targets: s.font.slice() }); else for (let i = 0; i < s.font.length; i++) for (let j = i + 1; j < s.font.length; j++) out.push({ ...b, targets: [s.font[i], s.font[j]] }); }
      else out.push(b);
    }
  }
  if (dark.length) {
    const g = hand.filter(c => CARDS[c].kind !== 'bless'), sets = g.map(c => [c]);
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { sets.push([g[i], g[j]]); for (let k = j + 1; k < g.length; k++) sets.push([g[i], g[j], g[k]]); }
    for (const cards of sets) for (const p of openPatterns(s, cards)) for (const a of dark) out.push({ t: 'mend', cards, pattern: p.id, id: a.id });
  }
  return out;
}
export const bellMoves = s => s.status === 'playing' ? [0, 1, 2].filter(i => s.bells[i] && s.decks[i].length).map(who => ({ t: 'bell', who })) : [];
