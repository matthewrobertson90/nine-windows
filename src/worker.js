import { hint } from './solver.js';
onmessage = e => { const t = Date.now(); let m = null; try { m = hint(e.data.s, { worlds: 7, width: 14, depth: 12 }); } catch { /* no hint */ } postMessage({ id: e.data.id, m, ms: Date.now() - t }); };
