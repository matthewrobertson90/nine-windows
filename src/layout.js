// Works out where every pane, label and button sits for the current screen.
export function layout(w, h, stage) {
  const G = stage.gallery, gb = Math.max(...G.map(g => g.y + g.h / 2)), port = stage.view === 'portrait', L = { w, h, port, rows: [], hands: [], font: [], safe: 0 };
  const safe = L.safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sbpx')) || 0; h -= safe;
  if (port) {
    const act = 52, lab = 21, gap = 7; let sw = Math.min((w - 26) / 7 - 5, 66), hw = Math.min(w * .205, 104), fw = Math.min(w * .085, 42), ow = Math.min(w * .1, 48);
    const need = () => 3 * (lab + sw * 1.5 + gap) + fw * 1.5 + 14 + ow * 1.5 + 34 + hw * 1.5 + 50 + act, avail = h - gb - 10; let k = 1; while (need() > avail && k > .5) { k *= .985; sw *= .985; hw *= .985; fw *= .985; ow *= .99; }
    const pitch = Math.min(sw + 7, (w - 24) / 7), rw = pitch * 7 + 10; let y = gb + 8 + Math.max(0, Math.min(avail - need(), h * .12));
    for (let i = 0; i < 3; i++) { const cy = y + lab + sw * .75 + 2; L.rows.push({ x: w / 2, y: cy, w: rw, h: sw * 1.5 + 10, label: [w / 2 - rw / 2 + 4, y - 1, rw - 8], slots: Array.from({ length: 7 }, (_, j) => ({ x: w / 2 + (j - 3) * pitch, y: cy, w: sw })) }); y += lab + sw * 1.5 + gap; }
    y += 8; const fx = w - 12 - fw * 5 - 20; L.font = Array.from({ length: 5 }, (_, i) => ({ x: fx + fw / 2 + i * (fw + 5), y: y + fw * .75, w: fw })); L.fontLabel = [14, y + fw * .75 - 18, fx - 24]; L.fontBox = { x: w / 2, y: y + fw * .75, w: w - 14, h: fw * 1.5 + 10 };
    y += fw * 1.5 + 14; for (const s of [1, -1]) L.hands[s > 0 ? 1 : 2] = { x: w / 2 + s * w * .245, y: y + 33 + ow * .75, w: ow, max: w * .44, plate: [s > 0 ? w * .52 : 12, y, w * .46] };
     L.hands[0] = { x: w / 2, y: h - act - 10 - hw * .75, w: hw, max: w - 24, plate: [12, h - act - 12 - hw * 1.5 - 36, w - 24] }; L.act = h - act; L.toast = y + 26;
  } else {
    // Wide screens: labels sit beside the rows so the glass can be as large as possible.
    const hw = Math.min(h * .12, w * .08, 120), lw = Math.min(150, w * .13), ht = h - 12 - hw * 1.5, act = ht - 68, top = gb + 10, pitchY = (act - 4 - top) / 3, sw = Math.min((pitchY - 14) / 1.5, 104, (w - 2 * lw - 60) / 7.8), pitch = sw + 8, rw = pitch * 7 + 12;
    for (let i = 0; i < 3; i++) { const cy = top + pitchY * (i + .5); L.rows.push({ x: w / 2, y: cy, w: rw, h: sw * 1.5 + 10, label: [w / 2 - rw / 2 - lw - 12, cy - 38, lw], slots: Array.from({ length: 7 }, (_, j) => ({ x: w / 2 + (j - 3) * pitch, y: cy, w: sw })) }); }
    const side = (w - rw) / 2, fw = Math.min(sw * .84, (side - 50) / 5.5, 66), fx = w / 2 + rw / 2 + 22, fy = L.rows[2].y + (sw - fw) * .75; L.font = Array.from({ length: 5 }, (_, i) => ({ x: fx + fw / 2 + i * (fw + 5), y: fy, w: fw })); L.fontLabel = [fx, fy - fw * .75 - 44, fw * 5 + 20]; L.fontBox = { x: fx + fw * 2.5 + 10, y: fy, w: fw * 5 + 34, h: fw * 1.5 + 12 };
    const ow = hw * .66, oy = h - 14 - ow * .75; for (const s of [1, -1]) { const cx = w / 2 + s * (w * .5 - Math.min(w * .14, 200)); L.hands[s > 0 ? 1 : 2] = { x: cx, y: oy, w: ow, max: Math.min(w * .24, 350), plate: [cx - 105, oy - ow * .75 - 38, 210] }; }
    L.hands[0] = { x: w / 2, y: ht + hw * .75, w: hw, max: w * .42, plate: [w / 2 - 480 > 8 ? w / 2 - 480 : 8, act + 9, 210], end: true }; L.act = act; L.wide = true; L.toast = 8;
    const lx = side - lw - 40; if (lx > 215) L.side = { l: [14, top, Math.min(lx - 14, 330)], r: [fx - 8, top, Math.min(side - 36, 350)] };
  }
  return L;
}
export function handSpots(H, n, active) {
  const step = Math.min(H.w + (active ? 9 : 5), n > 1 ? (H.max - H.w) / (n - 1) : 0);
  return Array.from({ length: n }, (_, i) => { const o = i - (n - 1) / 2; return { x: H.x + o * step, y: H.y + (active ? Math.abs(o) ** 1.6 * 2 : 0), w: H.w, rz: active ? -o * .028 : 0, order: 200 + i }; });
}
