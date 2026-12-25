import { emptyState } from './trainer.js';
const KEY = 'eroeffnungstrainer.v1';
export function load() {
  const base = emptyState();
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) return { ...base, ...s, settings: { ...base.settings, ...s.settings } };
  } catch { /* defekter oder gesperrter Speicher: neu anfangen */ }
  return base;
}
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* voll oder gesperrt */ } }
