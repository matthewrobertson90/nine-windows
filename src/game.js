// Runs the table: input, turn animation, menus, saves and the guided first game.
import { Stage } from './stage.js';
import { Sound } from './sound.js';
import { layout, handSpots } from './layout.js';
import { CARDS, WINDOWS, BLESSINGS, RULES, PATTERNS, CANDLES, KEEPERS, HEX, OPEN_CARD, cardName } from './data.js';
import { newGame, apply, blocked, bestFlip, openPatterns, foxCan, spaces, ruleOf, moves } from './engine.js';
import { store, save } from './store.js';
import { MODES, HOURS, dayKey, dayNumber } from './modes.js';

const $ = q => document.querySelector(q), esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const stage = new Stage($('#stage')), snd = new Sound(), hinter = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let S = null, meta = null, past = [], L = null, sel = [], flip = false, busy = false, seeds = null, hintMove = null, hintId = 0, drag = null, cursor = -1, lastTips = 0;
const ICON = { menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>', hint: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg>', bell: '<svg viewBox="0 0 24 24"><path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/></svg>', x: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>', goal: '<svg viewBox="0 0 24 24"><path d="M12 3c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8zM9 21h6M10 17h4v4h-4z"/></svg>' };
const say = t => { $('#live').textContent = t; };
let toastT; const toast = (t, ms = 2600) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); };
const at = (e, [x, y, w]) => { e.style.left = x + 'px'; e.style.top = y + 'px'; if (w) e.style.width = w + 'px'; };
const chips = deck => `<span class="deck">${deck.map(c => { const k = CARDS[c]; return k.kind === 'num' ? `<i style="background:${k.c[1] ? `linear-gradient(105deg,${HEX[k.c[0]]} 50%,${HEX[k.c[1]]} 50%)` : HEX[k.c[0]]}" title="${cardName(c)}">${k.n}</i>` : k.kind === 'clear' ? '<i style="background:#dfe9ee;color:#6b4a08;text-shadow:none" title="clear glass">✦</i>' : '<i style="background:#5b431d" title="blessing">❖</i>'; }).join('')}</span>`;
const seat = k => (k - S.turn + 3) % 3;

const favs = () => `${S.favours} ${S.favours === 1 ? 'favour' : 'favours'}`;
/* ---------- Dialogs ---------- */
const D = $('#dialog');
function open(title, html, { x = true, cls = '' } = {}) { D.className = cls; D.innerHTML = `${x ? `<button class="ib x" data-a="close" aria-label="Close">${ICON.x}</button>` : ''}<h2 id="dt">${title}</h2>${html}`; D.dataset.lock = x ? '' : '1'; if (!D.open) D.showModal(); D.scrollTop = 0; }
const close = () => { if (D.open) D.close(); };
D.addEventListener('cancel', e => { if (D.dataset.lock) e.preventDefault(); });
D.addEventListener('click', e => { if (e.target === D && !D.dataset.lock) { const r = D.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });

/* ---------- Drawing the table ---------- */
function buildTable() {
  $('#table').innerHTML = `<div class="top"><button class="ib" data-a="menu" aria-label="Menu">${ICON.menu}</button><button class="pips" data-a="goals" id="pips"></button><i></i><button class="ib" data-a="undo" aria-label="Undo">${ICON.undo}</button><button class="ib" data-a="hint" aria-label="Hint">${ICON.hint}</button></div>
  ${[0, 1, 2].map(i => `<div class="rl" id="rl${i}"></div>`).join('')}<div class="fl" id="fl"></div>${[0, 1, 2].map(i => `<div class="kp" id="kp${i}"></div>`).join('')}<div class="act" id="act"></div><section class="side" id="sl" hidden></section><section class="side" id="sr" hidden></section>`;
}
function relayout() {
  if (!seeds) return;
  stage.resize(innerWidth, innerHeight); if (!S) { if (idle) idleScene(true); return; }
  L = layout(innerWidth, innerHeight, stage); drawRoom(true); settle({ dur: 1 }); hud();
}
// Where every card belongs right now.
function homes(s) {
  const H = new Map(); s.hands.forEach((h, k) => { const st = (k - s.turn + 3) % 3; handSpots(L.hands[st], h.length, st === 0).forEach((p, i) => { const c = h[i]; H.set(c, { ...p, up: st === 0 && sel.includes(c), active: st === 0, flip: st === 0 && sel[0] === c && sel.length === 1 ? flip : false }); }); });
  s.rows.forEach((r, i) => r.cards.forEach((p, j) => H.set(p.c, { ...L.rows[i].slots[j], order: 50 + j, flip: !!p.f, row: i })));
  s.font.forEach((c, i) => H.set(c, { ...(L.font[i] || L.font[4]), order: 60 + i, font: true })); return H;
}
function settle({ dur = 420, stagger = 0, only } = {}) {
  const H = homes(S), jobs = []; let n = 0;
  const one = S.hands[S.turn].length && sel.length === 1 ? sel[0] : null;
  for (const [c, p] of H) {
    if (only && !only(c, p)) continue; const o = stage.pane(c); o.litWant = p.active ? (p.up ? 1.05 : .86) : p.row != null ? .92 : p.font ? .5 : .6; o.dimWant = p.font ? .25 : 0;
    if (drag?.live && drag.c === c) continue;
    jobs.push(stage.move(c, { ...p, y: p.y - (p.up ? p.w * .22 : 0), rz: p.up ? 0 : p.rz, fromX: o.fromX, fromY: o.fromY }, { dur, delay: stagger ? stagger * n++ : 0, lift: 26 }));
  }
  for (const [c, o] of stage.panes) if (!H.has(c) && o.op > .01 && !o.tw && !o.burn) stage.move(c, { x: o.x, y: o.y, w: o.w, op: 0 }, { dur: 250 });
  boxes(one); return Promise.all(jobs);
}
function boxes(one) {
  let n = 0; const B = o => stage.boxAt(n++, o), can = one != null && S.status === 'playing' && !S.pending && !busy, gold = [1, .78, .36];
  S.rows.forEach((r, i) => {
    const R = L.rows[i], f = can ? bestFlip(S, i, one, flip) : null, ok = f != null, hm = hintMove?.t === 'play' && hintMove.row === i; B({ ...R, rad: 9, fill: .58, line: ok ? .8 : .16, col: ok ? gold : [.55, .6, .75], pulse: hm ? .5 : ok ? .14 : 0 });
    R.slots.forEach((s, j) => { const cap = spaces(r), used = j < r.cards.length, slp = j >= cap; if (slp && !r.closed) return B({ x: s.x, y: s.y, w: s.w + 2, h: s.w * 1.5 + 2, fill: .3, line: .1 }); const next = j === r.cards.length && !r.closed; B({ x: s.x, y: s.y, w: s.w + 2, h: s.w * 1.5 + 2, fill: used ? 0 : .35, line: used ? 0 : next ? (ok ? 1 : .55) : .22, col: next ? gold : [.55, .62, .8], pulse: next && ok ? .9 : 0 }); });
  });
  const fh = hintMove?.t === 'font'; B({ ...L.fontBox, rad: 9, fill: .5, line: can ? .55 : .16, col: can ? [.45, .65, 1] : [.5, .6, .8], pulse: fh ? .8 : 0 }); L.font.forEach((s, i) => B({ x: s.x, y: s.y, w: s.w + 2, h: s.w * 1.5 + 2, fill: .3, line: .3, col: [.4, .56, .85], pulse: i === 4 && S.font.length === 4 ? .5 : 0 }));
  const giving = can && S.favours > 0; for (const k of [1, 2]) { const H = L.hands[k], hm = hintMove?.t === 'give' && seat(hintMove.to) === k; B({ x: H.x, y: H.y, w: H.max + 8, h: H.w * 1.5 + 10, rad: 8, fill: .4, line: giving ? .4 : .12, col: giving ? [1, .55, .62] : [.5, .55, .7], pulse: hm ? .8 : 0 }); }
  while (n < stage.boxes.length) stage.boxAt(n++, null);
}
// Place windows: asleep in their rows, awake in the wall.
function drawRoom(instant) {
  const seen = new Set();
  S.rows.forEach((r, i) => r.sleep.forEach((w, j) => { const s = L.rows[i].slots[7 - r.sleep.length + j]; seen.add(w.id); stage.setWindow(w.id, { x: s.x, y: s.y, w: s.w * .75, op: 1, order: 5 }, { instant, dur: 500, wake: 0, shade: 0 }); }));
  S.awake.forEach((a, i) => { const g = stage.gallery[i]; seen.add(a.id); stage.setWindow(a.id, { x: g.x, y: g.y, w: g.w, op: 1, order: 2 }, { instant, dur: 700, wake: 1, shade: a.mend ? 0 : 1 }); });
  for (const o of stage.wins.values()) if (!seen.has(o.id)) stage.setWindow(o.id, { op: 0 }, { instant, dur: 400 });
  stage.lightRoom(S.awake, S.candles.length); snd.choir(S.awake); $('#toast').style.top = L.toast + 'px';
}
const progress = s => { const m = (a, b) => s.awake.slice(a, b).filter(x => x.mend).length; return { early: [m(0, 3), 3], later: [m(3, 6), 3], all: [s.awake.length, 9], trinity: [+s.used.includes('trinity'), 1], bottom: [s.rows[2].laps, 4], altar: [Math.min(3, s.altar.length), 3] }; };
const goalList = () => { const p = progress(S); return `<ul class="goals">${CANDLES.map(c => `<li class="${S.candles.includes(c.id) ? 'on' : ''}"><span>${c.text}</span><b>${S.candles.includes(c.id) ? 'Lit' : `${p[c.id][0]} of ${p[c.id][1]}`}</b></li>`).join('')}</ul>`; };
const patList = () => { const can = sel.length ? openPatterns(S, sel).map(p => p.id) : []; return `<div class="pats">${PATTERNS.map(p => `<span class="${S.used.includes(p.id) ? 'off' : can.includes(p.id) ? 'can' : ''}">${p.short}</span>`).join('')}</div>`; };
function hud() {
  if (!S || !L) return; const T = $('#table'); T.classList.toggle('busy', busy); const live = S.status === 'playing' && !busy && !S.pending, one = sel.length === 1 ? sel[0] : null, dark = S.awake.some(a => !a.mend);
  $('#pips').innerHTML = `${Array.from({ length: S.cfg.target }, (_, i) => `<span class="pip ${i < S.candles.length ? 'on' : ''}"></span>`).join('')}<span class="sr">${S.candles.length} of ${S.cfg.target} candles lit. Show goals.</span>`;
  T.querySelector('[data-a=undo]').disabled = !past.length || busy; T.querySelector('[data-a=hint]').disabled = !live; T.querySelector('[data-a=hint]').hidden = !store.settings.hints;
  S.rows.forEach((r, i) => { const e = $('#rl' + i), ru = RULES[ruleOf(r)]; at(e, L.rows[i].label); const why = one != null && live ? (bestFlip(S, i, one, flip) == null ? blocked(S, i, one, flip) : '') : null; e.className = (L.wide ? 'rl v ' : 'rl ') + (why ? 'no' : why === '' ? 'ok' : ''); e.innerHTML = `<b>${ru.name}</b><span>${r.closed ? 'Finished' : why || (why === '' ? 'Tap to place it here' : ru.text)}</span><div class="laps" title="${r.laps} of 4 times filled">${[0, 1, 2, 3].map(n => `<i class="${n < r.laps ? 'on' : ''}"></i>`).join('')}</div>`; });
  const f = $('#fl'); at(f, L.fontLabel); f.className = 'fl' + (S.clears.length ? '' : ' low'); f.innerHTML = `<b>The font</b>${S.clears.length ? `Five cards buy clear glass. ${S.clears.length} left` : 'Empty. Five cards will drown you'}`;
  for (let k = 0; k < 3; k++) { const st = seat(k), e = $('#kp' + k), n = S.decks[k].length; at(e, L.hands[st].plate); e.style.justifyContent = L.hands[st].end ? 'flex-end' : st === 0 || L.wide ? 'center' : 'flex-start'; e.className = 'kp' + (n + S.hands[k].length < 3 ? ' low' : ''); e.innerHTML = `<b>${KEEPERS[k].name}</b><em>${n ? `${n} in deck` : 'deck empty'}</em>${S.bells[k] ? `<button class="b quiet" data-a="bell" data-k="${k}" ${n && S.status === 'playing' && !busy ? '' : 'disabled'} aria-label="Ring a bell: ${KEEPERS[k].name} draws one card. ${S.bells[k]} left">${ICON.bell}${S.bells[k]}</button>` : ''}`; }
  const A = $('#act'); A.style.top = L.act + 'px'; A.style.height = '48px'; const pats = sel.length && dark ? openPatterns(S, sel) : []; let b = '';
  if (!live) b = S.status !== 'playing' ? '' : S.pending?.t === 'wake' ? '<button class="b gold" data-a="pending">Choose a window to wake</button>' : S.pending && !busy ? '<button class="b gold" data-a="pending">Make your choice</button>' : '';
  else if (!sel.length) b = `<p>${S.hands[S.turn].length ? `${KEEPERS[S.turn].name}’s turn. Choose a card.` : `${KEEPERS[S.turn].name} has no cards. Ring the bell to draw.`}</p>`;
  else {
    if (one != null && CARDS[one].kind === 'bless') b += '<button class="b gold" data-a="bless">Use blessing</button>';
    if (pats.length) b += `<button class="b gold" data-a="mend">Mend a window</button>`; if (one != null && CARDS[one].c?.length > 1) b += '<button class="b" data-a="turn">Turn</button>';
    if (one != null) b += `<button class="b" data-a="font">Font</button><button class="b" data-a="give" ${S.favours ? '' : 'disabled'} aria-label="Give to another keeper. ${S.favours} favours left">Give (${S.favours})</button>`; else if (!pats.length) b += `<p>${dark ? 'These don’t make an unspent pattern.' : 'No window needs mending yet.'}</p>`; b += `<button class="ib" data-a="clear" aria-label="Put the cards down">${ICON.x}</button>`;
  }
  A.innerHTML = b; const sl = $('#sl'), sr = $('#sr'); sl.hidden = sr.hidden = !L.side; if (L.side) { at(sl, L.side.l); at(sr, L.side.r); sl.innerHTML = `<h3>Light ${S.cfg.target} candles</h3>${goalList()}`; sr.innerHTML = `<h3>Mending patterns</h3>${patList()}`; }
  for (const a of S.awake) { const o = stage.wins.get(a.id); o.hotWant = !a.mend && ((live && pats.length) || (hintMove?.id === a.id)) ? 1 : 0; }
}

/* ---------- Playing a move ---------- */
async function commit(m) {
  if (busy || !S) return; const ev = []; let n; try { n = apply(S, m, ev); } catch (e) { snd.play('no'); toast(e.message); return settle(); }
  if (n.status === 'lost' && !m.sure) { sel = []; settle(); hud(); open('This ends the vigil', `<p>${n.reason.startsWith('has') ? `${KEEPERS[n.turn].name} ${n.reason}` : n.reason}</p><div class="row"><button class="b" data-a="sure">Play it anyway</button><button class="b gold" data-a="close">Choose another move</button></div>`); D.move = { ...m, sure: true }; return; }
  close(); const before = S; past.push(S); if (past.length > 120) past.shift(); if (m.t !== 'bell') { sel = []; flip = false; } hintMove = null; hintId++; hideTip();
  busy = true; S = n; meta.moves = (meta.moves || 0) + 1; persist(); hud(); await perform(ev, before); busy = false; stage.rush = 1; hud(); boxes(sel.length === 1 ? sel[0] : null);
  if (S.status !== 'playing') finish(); else if (S.pending) pending(); else { say(`${KEEPERS[S.turn].name}’s turn. ${S.hands[S.turn].map(c => cardName(c)).join(', ')}.`); tips(); }
}
async function perform(ev, was) {
  let fontN = was.font.length; const drawn = [];
  for (const e of ev) {
    if (e.t === 'play') { const R = L.rows[e.row], j = S.pending?.t === 'wake' && S.pending.row === e.row ? S.rows[e.row].cards.length - 1 : S.rows[e.row].cards.findIndex(p => p.c === e.c), s = R.slots[Math.max(0, j)], p = S.rows[e.row].cards[j]; if (e.c === OPEN_CARD) Object.assign(stage.pane(e.c), { x: innerWidth / 2, y: innerHeight * .3, w: 90 }); boxes(null); stage.pane(e.c).litWant = .95; await stage.move(e.c, { ...s, order: 50 + j, flip: !!p?.f }, { dur: 340, lift: 70 }); const c = CARDS[e.c]; snd.play(c.kind === 'num' ? 'place' : 'wild', c.n); stage.spark(s.x, s.y, stage.colorOf(e.c), 12, { spread: s.w }); stage.pane(e.c).lit = 1.6; }
    else if (e.t === 'font') { snd.play('font'); await Promise.all(e.cards.map((c, i) => { const s = L.font[Math.min(4, fontN + i)]; stage.pane(c).litWant = .5; return stage.move(c, { ...s, order: 60 + fontN + i }, { dur: 380, delay: i * 80, lift: 50 }).then(() => stage.spark(s.x, s.y, [.4, .62, 1], 8, { up: 60 })); })); fontN += e.cards.length; }
    else if (e.t === 'overflow') { snd.play('flood'); stage.nave.material.uniforms.flood.value = 4; stage.anim(2600, k => { stage.nave.material.uniforms.flood.value = 4 * (1 - k); }); e.cards.forEach((c, i) => { const s = L.font[Math.min(4, i)]; stage.spark(s.x, s.y, [.5, .75, 1], 16, { up: 120, spread: s.w }); }); await Promise.all(e.cards.map((c, i) => stage.burn(c, i * 60))); fontN = 0; }
    else if (e.t === 'clear') { const s = L.font[2], o = stage.pane(e.c); Object.assign(o, { fromX: s.x, fromY: s.y, x: s.x, y: s.y, w: s.w }); const h = L.hands[0]; toast('The font gives up a pane of clear glass'); snd.play('wild'); await stage.move(e.c, { x: h.x, y: h.y - h.w * .4, w: h.w * 1.25, order: 400 }, { dur: 620, lift: 120 }); await stage.wait(200); }
    else if (e.t === 'full') { snd.play('full'); const R = L.rows[e.row]; S.rows[e.row].cards.forEach((p, i) => { const o = stage.pane(p.c); stage.anim(420, k => { o.lit = .9 + Math.sin(k * Math.PI) * .9; }, i * 70); }); stage.spark(R.x, R.y, [1, .8, .4], 40, { spread: R.w * .8, speed: 60, up: 40 }); await stage.wait(620); }
    else if (e.t === 'wake') await wakeScene(e);
    else if (e.t === 'mend') { const i = S.awake.findIndex(a => a.id === e.id), g = stage.gallery[i]; snd.play('mend'); stage.spark(g.x, g.y, [1, .85, .5], 60, { spread: g.w * 1.5, speed: 90, size: 9 }); stage.setWindow(e.id, { x: g.x, y: g.y, w: g.w, op: 1, order: 2 }, { shade: 0, dur: 900 }); stage.lightRoom(S.awake, was.candles.length); snd.choir(S.awake); toast(`The ${WINDOWS[e.id].name}’s shadow lifts`); await stage.wait(700); }
    else if (e.t === 'candle') { const i = S.candles.indexOf(e.id); snd.play('candle'); stage.lightRoom(S.awake, i + 1); const [x, y] = stage.candleAt[i]; stage.spark(x, y, [1, .7, .3], 46, { speed: 80, up: 50 }); toast(`Candle ${i + 1} of ${S.cfg.target}: ${CANDLES.find(c => c.id === e.id).text.toLowerCase()}`, 3600); await stage.wait(900); }
    else if (e.t === 'close') { snd.play('full'); const R = L.rows[e.row]; stage.spark(R.x, R.y, [1, .85, .5], 70, { spread: R.w * .8, up: 40 }); toast(['Top row finished: place the open pane in another row', 'Middle row finished: all favours return', 'Bottom row finished'][e.row], 3000); await stage.wait(700); }
    else if (e.t === 'bless') { snd.play('bless'); const o = stage.pane(e.c), h = L.hands[0]; await stage.move(e.c, { x: innerWidth / 2, y: h.y - h.w * 1.6, w: h.w * 1.5, order: 500 }, { dur: 380, lift: 100 }); o.litWant = 1.3; stage.spark(o.x, o.y, [1, .85, .5], 40, { spread: 60 }); await stage.wait(380); if (id0(e.id) || e.id !== 'ram' || !S.rows.some(r => r.cards.some(p => p.c === e.c))) stage.burn(e.c, 0, 500); }
    else if (e.t === 'swap') { snd.play('wild'); await settle(); }
    else if (e.t === 'bell') { snd.play('bell'); stage.shake = 2; }
    else if (e.t === 'give') { snd.play('give'); }
    else if (e.t === 'favours') toast('Every favour returns');
    else if (e.t === 'draw') { drawn.push(e.c); const P = L.hands[(e.who - was.turn + 3) % 3], o = stage.pane(e.c); Object.assign(o, { x: P.plate[0] + 40, y: P.plate[1] + 14, w: 22, ry: Math.PI, op: 0 }); snd.play('deal'); }
    else if (e.t === 'turn') { hud(); }
  }
  settle({ dur: 520 }); hud(); await stage.wait(drawn.length ? 260 : 160);
}
const id0 = id => WINDOWS[id].family === 0;
async function wakeScene(e) {
  const W = WINDOWS[e.id], o = stage.wins.get(e.id), first = !store.met[e.id]; store.met[e.id] = 1; save(); const i = S.awake.length - 1, g = stage.gallery[i], big = Math.min(innerWidth * .46, innerHeight * .29, 330), cx = innerWidth / 2, cy = innerHeight * .4;
  $('#table').style.opacity = .12; $('#table').style.transition = 'opacity .5s'; const lights = [];
  e.cards.forEach((c, j) => { const p = stage.pane(c); lights.push(stage.anim(1, () => stage.spark(p.x, p.y, stage.colorOf(c), 34, { spread: p.w, speed: 90, to: { x: cx, y: cy }, life: 1.5, size: 9 }), j * 60)); stage.burn(c, j * 60, 520); });
  o.order = 600; stage.setWindow(e.id, { x: cx, y: cy, w: big, order: 600, op: 1 }, { dur: 850 }); await stage.wait(700); snd.play('wake', i % 2); await stage.setWindow(e.id, { x: cx, y: cy, w: big, order: 600 }, { wake: 1, dur: 1250 }); stage.shake = 5; stage.spark(cx, cy, stage.light[e.id], 90, { spread: big, speed: 170, size: 10 });
  $('#caption').innerHTML = `<h2>${W.name}</h2><p>${W.lore}</p><p class="sh">Casts a shadow: ${W.shadowText.toLowerCase()}</p>`; $('#caption').classList.add('on'); say(`${W.name} wakes. Shadow: ${W.shadowText}.`); await stage.wait(first ? 2300 : 1500); $('#caption').classList.remove('on');
  stage.lightRoom(S.awake, S.candles.length); snd.choir(S.awake); $('#table').style.opacity = 1; await stage.setWindow(e.id, { x: g.x, y: g.y, w: g.w, order: 2 }, { shade: 1, dur: 850 });
  S.rows[e.row].sleep.forEach((w, j) => { const r = S.rows[e.row], s = L.rows[e.row].slots[7 - r.sleep.length + j]; stage.setWindow(w.id, { x: s.x, y: s.y, w: s.w * .75, op: 1, order: 5 }, { dur: 450 }); });
}
function pending() {
  const q = S.pending; if (!q || busy) return;
  if (q.t === 'wake') { open('Wake a window', `<p>${KEEPERS[S.turn].name} takes the eight cards behind it. Its shadow falls on every row until you mend it.</p><div class="picks">${S.rows[q.row].sleep.map(w => { const W = WINDOWS[w.id]; return `<button class="b" data-a="wake" data-id="${w.id}"><img src="assets/windows/${w.id}.webp" alt=""><strong>${W.name}</strong><span class="sh">${W.shadowText}</span>${chips(W.deck)}<span>${BLESSINGS[w.id] || 'No blessing, but two clear panes.'}</span></button>`; }).join('')}</div><div class="row"><button class="b quiet" data-a="close">Look at the table first</button></div>`); tip('wake'); }
  else if (q.t === 'open') open('Place the open pane', `<p>It fills one space and lifts that row’s number rule until the row clears.</p><div class="row">${[1, 2].filter(i => !S.rows[i].closed).map(i => `<button class="b gold" data-a="openrow" data-r="${i}">${i === 1 ? 'Middle' : 'Bottom'} row</button>`).join('')}</div>`);
  else open('The Scarab rolls', `<p>Draw ${q.left} more ${q.left === 1 ? 'card' : 'cards'} into ${KEEPERS[S.turn].name}’s hand. Whose deck?</p><div class="row">${KEEPERS.map((k, i) => `<button class="b gold" data-a="scarab" data-k="${i}" ${S.decks[i].length ? '' : 'disabled'}>${k.name} (${S.decks[i].length})</button>`).join('')}</div>`);
}
function playTo(row, c = sel[0]) { const f = bestFlip(S, row, c, sel[0] === c ? flip : false); if (f == null) { snd.play('no'); toast(blocked(S, row, c, flip)); settle(); return; } commit({ t: 'play', c, row, flip: f }); }
let mendPat = null;
function mend(target) {
  const ps = openPatterns(S, sel), dark = S.awake.filter(a => !a.mend); if (!ps.length || !dark.length) { snd.play('no'); toast(dark.length ? 'Those cards don’t make an unspent pattern' : 'No window needs mending yet'); return; }
  if (target && ps.length === 1) return commit({ t: 'mend', cards: sel.slice(), pattern: ps[0].id, id: target }); if (dark.length === 1 && ps.length === 1) return commit({ t: 'mend', cards: sel.slice(), pattern: ps[0].id, id: dark[0].id });
  mendPat = ps.find(p => p.candle)?.id || ps[0].id; pickMend(ps, target ? dark.filter(a => a.id === target) : dark);
}
function pickMend(ps, dark, fox) { D.pick = { ps, dark, fox }; open(fox ? 'The Fox’s gift' : 'Mend a window', `${ps.length > 1 ? `<p>Which pattern should this spend?</p><div class="seg">${ps.map(p => `<button class="b" data-a="pat" data-p="${p.id}" aria-pressed="${p.id === mendPat}">${p.name}</button>`).join('')}</div>` : `<p>This spends “${ps[0].name}”.</p>`}<div class="picks">${dark.map(a => `<button class="b" data-a="mendto" data-id="${a.id}"><img src="assets/windows/${a.id}.webp" alt=""><strong>${WINDOWS[a.id].name}</strong><span class="sh">Lifts: ${WINDOWS[a.id].shadowText.toLowerCase()}</span></button>`).join('')}</div>`); }
function bless() {
  const c = sel[0], id = CARDS[c]?.src; if (CARDS[c]?.kind !== 'bless') return; const go = `<div class="row"><button class="b quiet" data-a="close">Not now</button><button class="b gold" data-a="blessgo">Use it</button></div>`, name = `The ${WINDOWS[id].name}’s blessing`;
  if (id === 'fox' && foxCan(S)) { const ps = PATTERNS.filter(p => p.id !== 'trinity' && !S.used.includes(p.id)); mendPat = ps[0].id; return pickMend(ps, S.awake.filter(a => !a.mend), true); }
  if (id === 'ram') { const l = S.rows.flatMap((r, row) => r.cards.filter(p => p.c !== OPEN_CARD).map(p => ({ row, c: p.c, w: p.w }))); if (l.length) return open(name, `<p>${BLESSINGS.ram} Which card comes back to your hand?</p><div class="row">${l.map(p => `<button class="b" data-a="ram" data-c="${p.c}" data-r="${p.row}">${cardName(p.c)}</button>`).join('')}</div>`); }
  if (id === 'crab' && S.font.length) { D.crab = []; return crab(); }
  open(name, `<p>${BLESSINGS[id]}</p>${go}`);
}
function crab() { const need = Math.min(2, S.font.length); if (D.crab.length === need) return commit({ t: 'bless', c: sel[0], targets: D.crab }); open('The Crab’s blessing', `<p>Take ${need - D.crab.length} more from the font.</p><div class="row">${S.font.filter(c => !D.crab.includes(c)).map(c => `<button class="b" data-a="crabpick" data-c="${c}">${cardName(c)}</button>`).join('')}</div>`); }
function undo() { if (!past.length || busy) return; close(); S = past.pop(); meta.undos = (meta.undos || 0) + 1; sel = []; flip = false; hintMove = null; hintId++; hideTip(); $('#table').hidden = false; $('#table').style.opacity = 1; drawRoom(); for (const o of stage.panes.values()) o.burn = 0; settle(); hud(); persist(); snd.play('deal'); if (S.pending) pending(); }
function askHint() { if (busy || S.pending || S.status !== 'playing') return; toast('Listening to the glass…', 1500); const id = ++hintId; hinter.postMessage({ id, s: S }); }
hinter.onmessage = ({ data }) => { if (data.id !== hintId || !data.m || !S || busy) return; showHint(data.m); meta.hints = (meta.hints || 0) + 1; };
function showHint(m) {
  hintMove = m; sel = m.cards ? m.cards.slice() : m.c != null ? [m.c] : []; flip = !!m.flip; settle(); hud(); const n = m.c != null ? cardName(m.c) : '';
  const t = m.t === 'play' ? `Try ${n} in the ${['top', 'middle', 'bottom'][m.row]} row.` : m.t === 'font' ? `Try dropping ${n} in the font.` : m.t === 'give' ? `Try giving ${n} to ${KEEPERS[m.to].name}.` : m.t === 'mend' ? `Try mending the ${WINDOWS[m.id].name} with these.` : m.t === 'bless' ? `Try using ${n}.` : `Try ringing ${KEEPERS[m.who].name}’s bell.`; toast(t, 4200); say(t);
}

/* ---------- Input on the glass ---------- */
const inBox = (x, y, b, pad = 0) => b && Math.abs(x - b.x) <= b.w / 2 + pad && Math.abs(y - b.y) <= b.h / 2 + pad;
function hit(x, y) {
  let best = null; for (const [c, p] of homes(S)) { const o = stage.pane(c); if (Math.abs(x - o.x) < o.w / 2 + (p.active ? 4 : 1) && Math.abs(y - o.y) < o.w * .75 + (p.active ? 8 : 1) && (!best || p.order > best.p.order)) best = { c, p }; } return best;
}
function zone(x, y) {
  const i = L.rows.findIndex(r => inBox(x, y, { ...r, h: r.h + 26, y: r.y - 8 })); if (i >= 0) return { t: 'row', i }; if (inBox(x, y, L.fontBox, 5)) return { t: 'font' };
  const g = S.awake.findIndex((a, k) => inBox(x, y, stage.gallery[k], 5)); if (g >= 0) return { t: 'win', id: S.awake[g].id }; for (const k of [1, 2]) { const H = L.hands[k]; if (inBox(x, y, { x: H.x, y: H.y - 16, w: H.max, h: H.w * 1.5 + 44 })) return { t: 'keeper', k: (S.turn + k) % 3 }; } return null;
}
const cv = $('#stage');
cv.addEventListener('pointerdown', e => {
  snd.start(); if (!S || $('#table').hidden) return; if (busy) { stage.rush = 5; return; } const h = hit(e.clientX, e.clientY); drag = { x: e.clientX, y: e.clientY, h, c: h?.p.active ? h.c : null, live: false };
  if (h && h.p.active) { try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } }
});
cv.addEventListener('pointermove', e => {
  if (!drag || drag.c == null || busy || S.pending || S.status !== 'playing') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.live && Math.hypot(dx, dy) > 9) { drag.live = true; if (!(sel.length > 1 && sel.includes(drag.c))) { if (sel[0] !== drag.c) flip = false; sel = [drag.c]; } snd.play('pick', CARDS[drag.c].n); const o = stage.pane(drag.c); o.tw?.(); o.tw = null; o.held = true; settle(); hud(); tip('drag'); }
  if (drag.live) { const o = stage.pane(drag.c), px = o.x; o.x = e.clientX; o.y = e.clientY - (e.pointerType === 'touch' ? o.w * .55 : 0); o.w += ((L.rows[0].slots[0].w * 1.15) - o.w) * .12; o.rz = 0; o.op = 1; o.ry = 0; o.ty = Math.max(-.6, Math.min(.6, (o.x - px) * .05)); o.litWant = 1.1; }
});
const drop = e => {
  const d = drag; drag = null; if (!d || !S || busy) return; if (d.c != null) { const o = stage.pane(d.c); o.held = false; o.ty = 0; }
  if (d.live && e.type === 'pointercancel') { sel = []; settle(); hud(); return; }
  if (d.live) { const o = stage.pane(d.c), z = zone(o.x, o.y) || zone(e.clientX, e.clientY); if (!z) { settle(); hud(); return; } return act(z, d.c); }
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return; const z = zone(e.clientX, e.clientY);
  if (S.pending) return pending(); if (d.c != null) return toggle(d.c);
  if (sel.length && S.status === 'playing' && z && !(z.t === 'win' && !openPatterns(S, sel).length)) return act(z, sel[0]); if (z?.t === 'win') return showWindow(z.id);
  if (z?.t === 'row') { const r = S.rows[z.i], j = L.rows[z.i].slots.findIndex(s => Math.abs(s.x - e.clientX) < s.w / 2 + 3), k = j - (7 - r.sleep.length); if (r.sleep[k]) return showWindow(r.sleep[k].id); } if (d.h) { toast(d.h.p.font ? `${cardName(d.h.c)}, in the font` : cardName(d.h.c)); return; } if (sel.length) { sel = []; settle(); hud(); }
};
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
function act(z, c) {
  if (z.t === 'win') { if (sel.length === 1 && CARDS[c].kind === 'bless') return bless(); return S.awake.find(a => a.id === z.id).mend ? (toast('That window is already mended'), settle()) : openPatterns(S, sel).length ? mend(z.id) : (snd.play('no'), toast('Those cards don’t make an unspent pattern'), settle()); }
  if (sel.length > 1) { settle(); toast('Only one card at a time here. Use “Mend a window” for several.'); return; } if (z.t === 'row') return playTo(z.i, c); if (z.t === 'font') return commit({ t: 'font', c }); if (!S.favours) { toast('No favours left to give cards'); return settle(); } commit({ t: 'give', c, to: z.k });
}
function toggle(c) {
  if (S.status !== 'playing') return; hintMove = null; if (sel.includes(c)) sel = sel.filter(x => x !== c); else if (sel.length === 1 && (CARDS[c].kind === 'bless' || CARDS[sel[0]].kind === 'bless' || !S.awake.some(a => !a.mend))) sel = [c]; else if (sel.length < 3) sel.push(c); else { toast('Three cards at most'); return; }
  flip = false; snd.play('pick', CARDS[c].n); settle({ dur: 200 }); hud(); if (sel.length === 1) { say(cardName(c)); tip('place'); } if (sel.length && S.awake.some(a => !a.mend) && openPatterns(S, sel).length) tip('mend');
}
addEventListener('keydown', e => {
  if (e.target.matches('input') || !S || $('#table').hidden || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (busy) { stage.rush = 5; return; } if (D.open) return; const hand = S.hands[S.turn];
  if (k === 'arrowright' || k === 'arrowleft') { if (!hand.length) return; cursor = (cursor + (k === 'arrowright' ? 1 : -1) + hand.length) % hand.length; const c = hand[cursor]; if (!e.shiftKey) { sel = [c]; flip = false; } else if (!sel.includes(c) && sel.length < 3) sel.push(c); settle({ dur: 160 }); hud(); say(cardName(c)); e.preventDefault(); }
  else if ('123'.includes(k) && sel.length === 1) playTo(+k - 1); else if (k === 'f' && sel.length === 1) commit({ t: 'font', c: sel[0] }); else if (k === 'm') mend(); else if (k === 't') A.turn(); else if (k === 'b') bless(); else if (k === 'g' && sel.length === 1) A.give(); else if (k === 'u') undo(); else if (k === 'h') askHint(); else if (k === 'escape') A.clear();
});

/* ---------- Guided play ---------- */
const TIPS = {
  start: ['Ash plays first. Choose a card by tapping it, or drag it straight to a row.'], place: ['Gold spaces are where this card can go. The top row climbs, the middle row falls. Tap a space to place it.'], drag: null,
  fill: ['Each keeper plays one card, then refills. When a row’s open spaces are full, one of its sleeping windows wakes.'], wake: null,
  shadow: ['A new window brings eight cards and a shadow. Those cards can’t go in any row until you mend the window. The font and mending still accept them.'],
  mend: ['These cards make a mending pattern. Press “Mend a window” to lift a shadow. Each pattern works once in a game.'], font: ['Four cards in the font. The fifth pours it out and gives you clear glass, which fits anywhere. When the clear glass runs out, a full font ends the game.'],
  low: ['One keeper is running low. A keeper with no cards on their turn ends the vigil. Let them finish a row, or give them a card.'], goals: ['Candles win the game. Tap the candles at the top to see all six ways to light one.'], blessing: ['That card shows a creature: it’s a blessing. Select it and press “Use blessing”.'], colour: ['Touching colours must differ. A two-colour card can be turned, and turns itself when only one way fits.'],
};
let tipNow = null;
function tip(id) { if (!TIPS[id] || store.seen[id] || tipNow === id || !S) return false; if (tipNow) { store.seen[tipNow] = 1; } tipNow = id; const c = $('#coach'); c.hidden = false; c.innerHTML = `<p>${TIPS[id][0]}</p><div>${id === 'start' ? '<button class="b" data-a="notips">Skip the tips</button>' : ''}<button class="b gold" data-a="gottip">Got it</button></div>`; c.style.top = Math.max(50, L.rows[id === 'place' ? 0 : 1].y - (id === 'place' ? 190 : 30)) + 'px'; if (id === 'place') c.style.top = Math.max(50, L.fontBox.y + 30) + 'px'; if (id === 'start') c.style.top = L.rows[1].y - 40 + 'px'; return true; }
function hideTip() { if (tipNow) { store.seen[tipNow] = 1; tipNow = null; save(); } $('#coach').hidden = true; }
function tips() {
  if (tip('start')) return; if (S.turnNo === 2 && tip('fill')) return; if (S.awake.length === 1 && tip('shadow')) return; if (S.awake.length === 1 && S.turnNo > lastTips + 1 && tip('goals')) return; lastTips = S.turnNo;
  if (S.font.length === 4 && tip('font')) return; if (S.hands[S.turn].some(c => CARDS[c].kind === 'bless') && tip('blessing')) return; if (S.hands[S.turn].some(c => CARDS[c].c?.length > 1) && tip('colour')) return; if (S.turnNo > 6 && S.hands.some((h, i) => h.length + S.decks[i].length < 3)) tip('low');
}

/* ---------- Starting, saving, finishing ---------- */
function persist() { store.game = S && S.status === 'playing' ? { S, meta, past: past.slice(-40) } : null; save(); }
function begin(seed, cfg, m) { S = newGame(seed, cfg); meta = { ...m, seed, start: Date.now() }; past = []; enter(true); }
function enter(fresh) {
  idle = false; sel = []; flip = false; hintMove = null; hintId++; busy = false; close(); $('#screen').innerHTML = ''; $('#caption').classList.remove('on'); $('#table').hidden = false; $('#table').style.opacity = 1; for (const o of stage.panes.values()) { o.tw?.(); o.op = 0; o.burn = 0; } L = layout(innerWidth, innerHeight, stage); drawRoom(true);
  if (fresh) S.hands.flat().forEach(c => Object.assign(stage.pane(c), { x: innerWidth / 2, y: innerHeight + 60, w: 30, ry: Math.PI, op: 0 })); settle({ dur: 560, stagger: 60 }); snd.play('deal'); hud(); persist(); if (S.pending) pending(); else setTimeout(tips, 900);
}
function pool(mode) { const l = seeds.modes[mode], k = 'n_' + mode, n = store.stats[k] = (store.stats[k] ?? Math.floor(Math.random() * l.length)) + 1; return `${mode[0]}${l[n % l.length]}`; }
function startMode(mode) { begin(pool(mode), MODES[mode].cfg, { kind: 'free', mode }); }
function startHour(i) { begin(seeds.hours[i], HOURS[i].cfg, { kind: 'hour', i }); toast(HOURS[i].text, 5200); }
function startDaily() { begin('d' + seeds.daily[((dayNumber() % seeds.daily.length) + seeds.daily.length) % seeds.daily.length], MODES.steady.cfg, { kind: 'daily', day: dayKey(), no: dayNumber() }); }
const streak = () => { let n = 0; const d = new Date(); if (!store.daily[dayKey(d)]?.won) d.setDate(d.getDate() - 1); while (store.daily[dayKey(d)]?.won) { n++; d.setDate(d.getDate() - 1); } return n; };
function shareText() { const w = S.status === 'won'; return `Nine Windows${meta.kind === 'daily' ? `, day ${meta.no}` : meta.kind === 'hour' ? `, ${HOURS[meta.i].name}` : `, ${MODES[meta.mode].name}`}\n${'🕯️'.repeat(S.candles.length) || 'No candles'}\n${Array.from({ length: 9 }, (_, i) => S.awake[i] ? (S.awake[i].mend ? '🟨' : '🟪') : '⬛').join('')}\n${w ? `Won in ${S.turnNo} turns` : `Lost on turn ${S.turnNo}`}`; }
async function finish() {
  const won = S.status === 'won', st = store.stats; if (meta.counted !== 'won' && !(meta.counted && !won)) { if (!meta.counted) st.played = (st.played || 0) + 1; meta.counted = won ? 'won' : 'lost'; if (won) { st.won = (st.won || 0) + 1; if (!st.best || S.turnNo < st.best) st.best = S.turnNo; if (meta.kind === 'hour') store.done[meta.i] = Math.min(store.done[meta.i] || 999, S.turnNo); } if (meta.kind === 'daily') { const o = store.daily[meta.day]; store.daily[meta.day] = { won: won || !!o?.won, turns: won ? Math.min(o?.turns || 999, S.turnNo) : o?.turns || null }; } store.game = null; save(); }
  hideTip(); $('#table').style.transition = 'opacity 1s'; $('#table').style.opacity = 0; snd.play(won ? 'win' : 'lose'); for (const [c, o] of stage.panes) if (o.op > .1) { if (won) { stage.spark(o.x, o.y, stage.colorOf(c), 10, { spread: 40, to: { x: innerWidth / 2, y: stage.gallery[4].y }, life: 1.8 }); } stage.burn(c, Math.random() * 500, 900); } stage.boxes.forEach(b => { b.visible = false; });
  if (won) { stage.lightRoom(S.awake.map(a => ({ ...a, mend: 1 })), 6); S.awake.forEach((a, i) => { const g = stage.gallery[i]; stage.setWindow(a.id, { x: g.x, y: g.y, w: g.w }, { shade: 0, delay: i * 90 }); }); } else { stage.lightRoom([], 0); S.awake.forEach((a, i) => { const g = stage.gallery[i]; stage.setWindow(a.id, { x: g.x, y: g.y, w: g.w }, { wake: 0, delay: i * 120, dur: 1400 }); }); }
  S.rows.forEach(r => r.sleep.forEach(w => stage.setWindow(w.id, { op: 0 }, { dur: 600 }))); await stage.wait(won ? 3600 : 1900); if (!S || S.status === 'playing') return;
  const next = meta.kind === 'hour' && won && meta.i < HOURS.length - 1; const why = S.reason.startsWith('has') ? `${KEEPERS[S.turn].name} ${S.reason}` : S.reason;
  open(won ? (meta.kind === 'hour' && meta.i === 11 ? 'Dawn' : 'The nave is lit') : 'The light goes out', `<p>${won ? (meta.kind === 'hour' && meta.i === 11 ? 'The sun comes up behind all nine windows. You can go home now.' : 'Every pane you set is still burning.') : why}</p><div class="stats"><div><b>${S.candles.length}</b><span>${S.candles.length === 1 ? 'candle' : 'candles'}</span></div><div><b>${S.awake.length}</b><span>windows woken</span></div><div><b>${S.turnNo}</b><span>turns</span></div><div><b>${meta.undos || 0}</b><span>undos</span></div></div><div class="row">${won ? '' : `<button class="b" data-a="undo">Take back the last move</button>`}<button class="b" data-a="again">Same deal again</button><button class="b" data-a="copy">Copy result</button></div><div class="row"><button class="b" data-a="home">Home</button>${next ? '<button class="b gold" data-a="nexthour">Next hour</button>' : meta.kind === 'free' ? '<button class="b gold" data-a="newdeal">New deal</button>' : ''}</div>`, { x: false, cls: won ? 'win' : '' });
}

/* ---------- Screens ---------- */
let idle = false, idleT = 0;
function idleScene(instant) { const ids = Object.keys(WINDOWS), pick = Array.from({ length: 9 }, (_, i) => ids[(i * 5 + idleT) % 12]); const awake = pick.map(id => ({ id, mend: 1 })); for (const o of stage.wins.values()) if (!pick.includes(o.id)) stage.setWindow(o.id, { op: 0 }, { instant, dur: 300 }); pick.forEach((id, i) => { const g = stage.gallery[i]; stage.setWindow(id, { x: g.x, y: g.y, w: g.w, op: 1, order: 2 }, { instant: true }); const o = stage.wins.get(id); o.shade = 0; if (!instant || !o.wake) { o.wake = 0; stage.setWindow(id, {}, { wake: 1, dur: 1800, delay: 500 + Math.abs(i - 4) * 380 }); } }); stage.lightRoom(awake, 6); snd.choir(awake.slice(0, 4)); }
function home() {
  S = null; idle = true; idleT = Math.floor(Math.random() * 12); close(); hideTip(); $('#table').hidden = true; for (const o of stage.panes.values()) { o.tw?.(); if (o.op > 0) stage.move(o.id, { x: o.x, y: o.y, w: o.w, op: 0 }, { dur: 300 }); } stage.boxes.forEach(b => { b.visible = false; }); for (const o of stage.wins.values()) { o.op = 0; o.wake = 0; } idleScene(false);
  const g = store.game, done = Object.keys(store.done).length, today = store.daily[dayKey()], n = streak(), first = !store.stats.played && !g;
  $('#screen').innerHTML = `<section class="title"><h1>Nine Windows</h1><p>Wake the glass. Light the candles. Keep all three keepers standing.</p>${g ? `<button class="b gold" data-a="resume"><span>Continue</span><small>${g.meta.kind === 'hour' ? HOURS[g.meta.i].name : g.meta.kind === 'daily' ? 'Today’s vigil' : MODES[g.meta.mode].name}, turn ${g.S.turnNo}</small></button>` : first ? '<button class="b gold" data-a="hour" data-i="0"><span>Begin</span><small>Learn as you play</small></button>' : ''}<button class="b" data-a="hours"><span>The long night</span><small>${done} of 12 hours lit</small></button><button class="b" data-a="daily"><span>Today’s vigil</span><small>${today?.won ? `Won in ${today.turns}` : n ? `${n}-day streak` : 'Same deal for everyone'}</small></button><button class="b" data-a="modes"><span>New vigil</span><small>Pick a difficulty</small></button><div class="two"><button class="b quiet" data-a="coll">Windows</button><button class="b quiet" data-a="rules">Rules</button><button class="b quiet" data-a="settings">Settings</button></div></section>`;
}
const sheet = (t, p, body) => { $('#screen').innerHTML = `<section class="sheet"><header><button class="ib" data-a="home" aria-label="Back">${ICON.undo}</button><h2>${t}</h2></header>${p ? `<p>${p}</p>` : ''}${body}</section>`; $('#screen').scrollTop = 0; };
function hours() { const top = Math.max(-1, ...Object.keys(store.done).map(Number)); sheet('The long night', 'Twelve hours, each with its own trouble. Win one to open the next.', `<ol class="hours">${HOURS.map((h, i) => `<li><button class="b ${store.done[i] ? 'won' : ''}" data-a="hour" data-i="${i}" ${i <= top + 1 ? '' : 'disabled'}><h3>${h.name}</h3><span>${i <= top + 1 ? h.text : 'Still dark.'}</span>${store.done[i] ? `<span>Best: ${store.done[i]} turns</span>` : ''}</button></li>`).join('')}</ol>`); }
function coll() { const n = Object.keys(store.met).length; sheet('Windows', n === 12 ? 'All twelve have woken for you.' : `${n} of 12 have woken for you. Nine appear in each vigil.`, `<div class="coll">${Object.values(WINDOWS).map(w => `<button class="${store.met[w.id] ? '' : 'dark'}" data-a="win" data-id="${w.id}"><img src="assets/windows/${w.id}.webp" alt="" loading="lazy">${store.met[w.id] ? w.name : 'Asleep'}</button>`).join('')}</div>`); }
function showWindow(id) { const w = WINDOWS[id], a = S?.awake.find(x => x.id === id); open(w.name, `<div class="one"><img src="assets/windows/${id}.webp" alt="Stained glass ${w.name.toLowerCase()}"><div><p><em>${w.lore}</em></p><p><b>Shadow:</b> ${w.shadowText}${a ? (a.mend ? ' (mended)' : ' (falling on every row now)') : ''}.</p><p><b>Blessing:</b> ${BLESSINGS[id] || 'none, but two clear panes.'}</p><p><b>Its cards</b></p>${chips(w.deck).replace('class="deck"', 'class="deck" style="justify-content:flex-start"')}</div></div>`); }
const SETTINGS = () => { const s = store.settings; return `<div class="set"><label>Music <input type="range" id="s-music" min="0" max="1" step=".05" value="${s.music}"></label><label>Effects <input type="range" id="s-fx" min="0" max="1" step=".05" value="${s.fx}"></label><label>Show the hint button <input type="checkbox" id="s-hints" ${s.hints ? 'checked' : ''}></label></div><div class="row"><button class="b" data-a="replaytips">Show the tips again</button></div>`; };
D.addEventListener('input', e => { const s = store.settings; if (e.target.id === 's-music') s.music = +e.target.value; if (e.target.id === 's-fx') { s.fx = +e.target.value; } if (e.target.id === 's-hints') s.hints = e.target.checked; snd.start(); snd.setLevels(s.music, s.fx); save(); hud(); });
D.addEventListener('change', e => { if (e.target.id === 's-fx') snd.play('place', 5); });
function rules() {
  open('How a vigil works', `<p>You guide three keepers: Ash, Bryn and Clay. They take turns in that order, one action each, and you can see every hand. <b>Light enough candles to win.</b> You lose if a keeper starts a turn with nothing to play, or if the font fills when its clear glass is gone.</p>
  <h3>On your turn, do one thing</h3><p><b>Place a card in a row.</b> Rows fill from the left. Neighbours need different numbers, and touching colours must differ. Each row adds its own rule.</p><p><b>Drop a card in the font.</b> Anything goes. The fifth card empties it and gives you a pane of clear glass.</p><p><b>Mend a window.</b> Spend cards that make a pattern. They go into the font.</p><p><b>Give a card</b> to another keeper. This costs a favour.</p><p><b>Use a blessing.</b></p><p>Then the keeper refills their hand. You can also ring a keeper’s bell at any time to draw one of their cards. It’s free, but each bell rings once.</p>
  <h3>Waking windows</h3><p>A row starts with four open spaces. Fill them and you choose one of its windows to wake. The keeper who finished the row gets its eight cards, and the row clears with one more space than before. After its third window, fill the row once more to finish it: the top row gives an open pane, the middle returns your favours, and the bottom lights a candle.</p>
  <h3>Shadows and mending</h3><p>An awake window casts a shadow that bans some cards from every row. Mend it to lift the shadow. You have six patterns, and each works once:</p><div style="margin-top:8px">${S ? patList() : `<div class="pats">${PATTERNS.map(p => `<span>${p.short}</span>`).join('')}</div>`}</div>
  <h3>Clear glass</h3><p>It fits in any row and stands for any number or colour in a pattern. Only the Fox’s shadow stops it.</p><h3>Six ways to light a candle</h3>${S ? goalList() : `<ul class="goals">${CANDLES.map(c => `<li>${c.text}</li>`).join('')}</ul>`}<p>Altar blessings are the Heron, Salmon, Stag and Moth.</p>
  <h3>Row rules</h3>${Object.values(RULES).map(r => `<p><b>${r.name}.</b> ${r.text}</p>`).join('')}<h3>Keyboard</h3><p>Arrow keys choose a card and Shift adds more. 1, 2, 3 place it in a row. F font, G give, M mend, B blessing, T turn, U undo, H hint.</p>
  <h3>Credits</h3><p>Nine Windows is a fan-made homage to <a style="color:var(--flame)" href="https://boardgamegeek.com/boardgame/424981" target="_blank" rel="noopener">Eternal Decks</a>, designed by Hiroken. Its rules are adapted from that game, with its own art, music, words and cards. It isn’t affiliated with or endorsed by the designer or publisher.</p>`);
}
const A = {
  close, home, hours, coll, rules, undo, bless, hint: askHint, pending, daily: startDaily, hour: d => startHour(+d.i), win: d => showWindow(d.id), mend: () => mend(), clear: () => { sel = []; hintMove = null; settle({ dur: 200 }); hud(); }, turn: () => { if (CARDS[sel[0]]?.c?.length > 1) { flip = !flip; snd.play('deal'); settle({ dur: 200 }); hud(); } },
  modes: () => open('New vigil', `<div class="row" style="flex-direction:column">${Object.entries(MODES).map(([k, m]) => `<button class="b" style="text-align:left" data-a="mode" data-m="${k}"><b style="font:500 26px/1.1 'Grenze Gotisch'">${m.name}</b><br><span style="font-weight:500">${m.text}</span></button>`).join('')}</div>`), mode: d => startMode(d.m),
  settings: () => open('Settings', SETTINGS()), goals: () => open(`Light ${S.cfg.target} candles`, `${goalList()}<h3>Mending patterns</h3>${patList()}<p>Each pattern works once. ${S.favours} ${S.favours === 1 ? 'favour' : 'favours'} left for giving cards.</p>`),
  menu: () => open('Paused', `<p>${meta.kind === 'hour' ? HOURS[meta.i].name : meta.kind === 'daily' ? `Today’s vigil, day ${meta.no}` : MODES[meta.mode].name}, turn ${S.turnNo}. Your game is saved.</p>${SETTINGS()}<div class="row"><button class="b" data-a="rules">Rules</button><button class="b" data-a="again">Restart this deal</button><button class="b" data-a="home">Home</button></div>`),
  resume: () => { ({ S, meta, past } = structuredClone(store.game)); enter(false); }, again: () => { const c = S.cfg, m = { ...meta }; delete m.undos; delete m.hints; delete m.counted; delete m.moves; begin(meta.seed, c, m); }, newdeal: () => startMode(meta.mode), nexthour: () => startHour(meta.i + 1), sure: () => commit(D.move),
  font: () => sel.length === 1 && commit({ t: 'font', c: sel[0] }), bell: d => commit({ t: 'bell', who: +d.k }), give: () => { if (!S.favours) return toast('No favours left to give cards'); open('Give a card', `<p>${cardName(sel[0])} goes to another keeper. This uses the turn and one of ${S.favours} favours.</p><div class="row">${[1, 2].map(k => { const i = (S.turn + k) % 3; return `<button class="b gold" data-a="giveto" data-k="${i}">${KEEPERS[i].name} (${S.hands[i].length + S.decks[i].length} cards)</button>`; }).join('')}</div>`); }, giveto: d => commit({ t: 'give', c: sel[0], to: +d.k }),
  wake: d => commit({ t: 'wake', id: d.id }), openrow: d => commit({ t: 'open', row: +d.r }), scarab: d => commit({ t: 'scarab', who: +d.k }), pat: d => { mendPat = d.p; pickMend(D.pick.ps, D.pick.dark, D.pick.fox); }, mendto: d => commit(D.pick.fox ? { t: 'bless', c: sel[0], pattern: mendPat, id: d.id } : { t: 'mend', cards: sel.slice(), pattern: mendPat, id: d.id }),
  blessgo: () => commit({ t: 'bless', c: sel[0] }), ram: d => commit({ t: 'bless', c: sel[0], row: +d.r, target: +d.c }), crabpick: d => { D.crab.push(+d.c); crab(); }, gottip: hideTip, notips: () => { for (const k in TIPS) store.seen[k] = 1; hideTip(); save(); }, replaytips: () => { store.seen = {}; save(); toast('Tips will show again'); },
  copy: async () => { try { await navigator.clipboard.writeText(shareText()); toast('Result copied'); } catch { open('Your result', `<p style="white-space:pre-line;user-select:text;-webkit-user-select:text">${esc(shareText())}</p><div class="row"><button class="b" data-a="home">Home</button></div>`); } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; snd.start(); snd.play('tap'); A[b.dataset.a]?.(b.dataset); });

/* ---------- Boot ---------- */
const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;height:env(safe-area-inset-bottom,0px)'; document.body.append(probe);
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { document.documentElement.style.setProperty('--sbpx', probe.offsetHeight); relayout(); }, 80); });
document.addEventListener('visibilitychange', () => { if (document.hidden) snd.c?.suspend(); else snd.c?.resume(); });
(async () => {
  try {
    snd.music = store.settings.music; snd.fx = store.settings.fx; document.documentElement.style.setProperty('--sbpx', probe.offsetHeight);
    const [sd] = await Promise.all([fetch('assets/seeds.json').then(r => r.json()), document.fonts.load('700 100px "Grenze Gotisch"'), stage.load('assets/', p => { $('#bar').style.width = p * 100 + '%'; })]); seeds = sd; buildTable(); stage.resize(innerWidth, innerHeight);
    // Resuming a save from an older card list would mix up card numbers, so check it still replays.
    if (store.game) try { moves(store.game.S); if (store.game.S.v !== 1) throw 0; } catch { store.game = null; }
    stage.warm(); home(); let prev = 0; const loop = now => { requestAnimationFrame(loop); if (document.hidden) return; const r = stage.rush || 1; stage.frame(now); if (r > 1) for (let i = 1; i < r; i++) { stage.time += .016; for (const j of [...stage.jobs]) if (j()) stage.jobs.delete(j); } prev = now; }; requestAnimationFrame(loop);
  } catch (e) { console.error(e); $('#loading').textContent = /WebGL|context/i.test(e.message) ? 'This browser can’t show 3D graphics. Try turning on hardware acceleration, or use another browser.' : 'The nave didn’t load. Check your connection and reload the page.'; }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
// Handles for automated play-testing.
window.__nw = { stage, get S() { return S; }, get busy() { return busy; }, commit, begin, showHint, set S(v) { S = v; relayout(); }, home, layout: () => L, store };
