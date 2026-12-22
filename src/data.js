// Everything that defines the cards, windows and rules text. No game logic lives here.
export const COLORS = ['ruby', 'sapphire', 'emerald', 'amber', 'amethyst'];
export const HEX = { ruby: '#d2324a', sapphire: '#2b7fd4', emerald: '#2f9d63', amber: '#e2a32b', amethyst: '#9355c9' };
const CODE = { r: 'ruby', b: 'sapphire', g: 'emerald', y: 'amber', p: 'amethyst' };

// Token: colour letters then a number. "*" is clear glass, "!" is the window's blessing.
const RAW = [
  // id, name, family (row), deck, shadow, shadow text, blessing name
  ['heron', 'Heron', 0, 'g2 b3 b5 g6 r7 b8 y9 !', { n: [1] }, 'No 1s', 'She has stood in the shallows since the first stone was laid.'],
  ['salmon', 'Salmon', 0, 'r1 y2 r3 b5 r6 y7 g8 !', { n: [4] }, 'No 4s', 'It swims against the light, and the light gives way.'],
  ['stag', 'Stag', 0, 'g1 y2 g3 y4 r5 g7 b9 !', { n: [6] }, 'No 6s', 'The masons carved his antlers last, and never agreed on the count.'],
  ['moth', 'Moth', 0, 'y1 b2 r3 y4 g5 y6 b7 !', { n: [9] }, 'No 9s', 'Every candle in the nave was lit for her.'],
  ['owl', 'Owl', 1, 'b1 p2 y3 p4 b6 p8 * !', { n: [5, 7] }, 'No 5s or 7s', 'She keeps the hours when the bells are asleep.'],
  ['hare', 'Hare', 1, 'g1 p3 g4 y5 p6 g9 * !', { n: [2, 8] }, 'No 2s or 8s', 'Three hares, three ears between them. This one kept two.'],
  ['fox', 'Fox', 1, 'p1 r2 r4 p5 r6 y8 p9 !', { clear: true }, 'No clear glass', 'He stole a pane from the south transept. It was this one.'],
  ['raven', 'Raven', 1, 'b1 r3 g4 b5 y7 r9 * *', { c: ['amethyst'] }, 'No amethyst', 'He left no blessing, only two clear panes and a feather.'],
  ['serpent', 'Serpent', 2, 'gy1 gy3 g4 gy5 gy6 g8 gy9 !', { c: ['ruby'] }, 'No ruby', 'Follow the scales long enough and you come back to the door.'],
  ['ram', 'Ram', 2, 'y1 gy2 y4 gy5 gy7 r8 gy9 !', { c: ['sapphire'] }, 'No sapphire', 'His horns turn the way the staircase turns.'],
  ['crab', 'Crab', 2, 'rb1 b2 rb4 rb5 b7 rb8 r9 !', { c: ['emerald'] }, 'No emerald', 'Brought inland by the flood, and too stubborn to leave.'],
  ['scarab', 'Scarab', 2, 'r1 rb2 rb3 b5 rb6 rb7 r8 !', { c: ['amber'] }, 'No amber', 'It rolls the sun up from under the floor each morning.'],
];

export const CARDS = []; // index = card id
const add = c => { c.id = CARDS.length; CARDS.push(c); return c.id; };
const parse = (tok, src) => tok === '*' ? add({ kind: 'clear', src }) : tok === '!' ? add({ kind: 'bless', src })
  : add({ kind: 'num', n: +tok.at(-1), c: [...tok.slice(0, -1)].map(k => CODE[k]), src });

export const START = Object.fromEntries(['r', 'b', 'g', 'y'].map(k => [CODE[k], [1, 2, 3, 4, 5].map(n => parse(k + n, 'keeper'))]));
export const WINDOWS = Object.fromEntries(RAW.map(([id, name, family, deck, shadow, shadowText, lore]) =>
  [id, { id, name, family, shadow, shadowText, lore, deck: deck.split(' ').map(t => parse(t, id)) }]));
export const FONT_CLEARS = [0, 1, 2, 3, 4].map(() => add({ kind: 'clear', src: 'font' }));
export const SPARE = [0, 1, 2].map(() => add({ kind: 'clear', src: 'keeper' }));
export const OPEN_CARD = add({ kind: 'open', src: 'open' });

export const BLESSINGS = {
  heron: 'Set it on the altar. Three altar blessings light a candle.',
  salmon: 'Set it on the altar. Three altar blessings light a candle.',
  stag: 'Set it on the altar. Three altar blessings light a candle.',
  moth: 'Set it on the altar. Three altar blessings light a candle.',
  owl: 'Every keeper draws one card.',
  hare: 'Win back one spent favour.',
  fox: 'Mend a window for free, using any unspent pattern except 1, 5, 9.',
  serpent: 'Return one discarded clear pane to the font.',
  ram: 'Swap it with any card in a row. It stays there as clear glass.',
  crab: 'Take two cards out of the font.',
  scarab: 'Draw three cards, choosing whose deck each comes from.',
};

export const RULES = {
  rising: { name: 'Rising', text: 'Numbers climb from left to right.' },
  falling: { name: 'Falling', text: 'Numbers drop from left to right.' },
  open: { name: 'Open', text: 'Any number, as long as neighbours differ.' },
  apart: { name: 'Apart', text: 'Neighbours can’t be one number apart.' },
  round: { name: 'Procession', text: 'Colours repeat: ruby, sapphire, emerald, amber. Amethyst stands in for any.' },
  ends: { name: 'Low and high', text: 'Only 1, 2, 3, 4, 8 and 9.' },
  odd: { name: 'Odd', text: 'Only odd numbers.' },
  even: { name: 'Even', text: 'Only even numbers.' },
};

export const PATTERNS = [
  { id: 'edge', name: 'A 1 or a 9', short: '1 or 9', count: 1 },
  { id: 'pair', name: 'Two of a number', short: 'Pair', count: 2 },
  { id: 'triple', name: 'Three of a number', short: 'Triple', count: 3 },
  { id: 'hue', name: 'Three of a colour', short: 'One colour', count: 3 },
  { id: 'hues', name: 'Three different colours', short: 'Three colours', count: 3 },
  { id: 'trinity', name: 'A 1, a 5 and a 9', short: '1, 5, 9', count: 3, candle: true },
];

export const CANDLES = [
  { id: 'early', text: 'Mend the first three windows you wake' },
  { id: 'later', text: 'Mend the fourth, fifth and sixth windows' },
  { id: 'all', text: 'Wake all nine windows' },
  { id: 'trinity', text: 'Mend a window with a 1, a 5 and a 9' },
  { id: 'bottom', text: 'Finish the bottom row four times' },
  { id: 'altar', text: 'Set three blessings on the altar' },
];

export const KEEPERS = [{ name: 'Ash' }, { name: 'Bryn' }, { name: 'Clay' }];

export const cardName = (id, wild) => {
  const c = CARDS[id];
  if (wild || c.kind === 'clear') return 'clear glass';
  if (c.kind === 'open') return 'the open pane';
  if (c.kind === 'bless') return `${WINDOWS[c.src].name}’s blessing`;
  return `${c.c.join(' and ')} ${c.n}`;
};
