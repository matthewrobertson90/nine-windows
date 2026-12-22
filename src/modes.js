// Difficulties and the campaign. Deals come from seeds.json, where a solver has already found a win for each one.
const G = { refill: [3, 3, 3], bells: 2, clears: 4, spare: 3, favours: 4 };
export const MODES = {
  gentle: { name: 'Gentle', text: 'Light three candles. Every keeper holds three cards.', cfg: { ...G, target: 3 } },
  steady: { name: 'Steady', text: 'Light four candles. Every keeper holds three cards.', cfg: G },
  true: { name: 'True', text: 'Light four candles. Only the first keeper holds three cards.', cfg: {} },
  black: { name: 'Black', text: 'As True, and the bottom row’s rule changes each time you finish it.', cfg: { bottom: ['apart', 'round', 'ends', 'odd'], shuffleBottom: true } },
};
export const HOURS = [
  { name: 'Dusk', text: 'The water is at the steps and the glass is dark. Light two candles and learn the room.', cfg: { ...G, target: 2, bells: 3, clears: 5 } },
  { name: 'First bell', text: 'Two of six candles were enough to see by. Three will hold the door.', cfg: { ...G, target: 3, bells: 3 } },
  { name: 'Lamplight', text: 'The masons cut the lowest row for odd numbers only. They were odd men.', cfg: { ...G, target: 3, bottom: ['open', 'odd', 'open', 'open'] } },
  { name: 'Low water', text: 'The font is nearly dry. It will give clear glass twice, then drown you.', cfg: { ...G, target: 3, clears: 2 } },
  { name: 'Procession', text: 'Ruby, sapphire, emerald, amber. The bottom row walks in order.', cfg: { ...G, target: 3, bottom: ['round', 'round', 'open', 'open'] } },
  { name: 'Midnight', text: 'Four candles now, and no one to hold the ladder.', cfg: { ...G } },
  { name: 'The silent hour', text: 'Someone has taken the bells. No extra draws tonight.', cfg: { ...G, bells: 0, favours: 5 } },
  { name: 'Mirror', text: 'The top row falls and the middle row climbs. The water shows you why.', cfg: { ...G, top: ['falling'], middle: ['rising'] } },
  { name: 'Cold hands', text: 'Ash holds three cards. Bryn and Clay can manage two.', cfg: { ...G, refill: [3, 2, 2] } },
  { name: 'Apart', text: 'In the lowest row, no number will stand beside its neighbour.', cfg: { ...G, bottom: ['apart', 'apart', 'ends', 'open'], refill: [3, 3, 2] } },
  { name: 'The true vigil', text: 'No spare glass, no spare hands. This is how the masons kept it.', cfg: {} },
  { name: 'Before dawn', text: 'Five candles. Then you can sleep.', cfg: { ...G, target: 5 } },
];
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayNumber = (d = new Date()) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 23)) / 864e5) + 1;
