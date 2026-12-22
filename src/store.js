// Saves live in this browser only. Everything still works if storage is blocked.
const KEY = 'nine-windows-1';
export const store = { settings: { music: .7, fx: .9, hints: true }, stats: {}, done: {}, daily: {}, seen: {}, met: {}, game: null };
try { Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* start fresh */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { return false; } }
