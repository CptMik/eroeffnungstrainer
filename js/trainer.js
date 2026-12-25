// Lernlogik ohne Oberfläche: Wiederholungsplan, Auswahl der Varianten, Fortschritt.
const MIN = 60e3, DAY = 864e5;
/** Lernstufen mit wachsendem Abstand (Spaced Repetition). */
export const INTERVALS = [0, 10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY];
export const SOLID = 4; // ab dieser Stufe "sitzt" ein Zug
export const DAILY_GOAL = 5;

export const emptyState = () => ({ v: 1, pos: {}, lines: {}, days: {}, lastOpening: '', story: {}, met: {}, plans: {}, settings: { sound: true, tone: 'hell', vol: 'mittel', pool: {} } });

/** Ergebnis eines Zuges merken. ok = ohne Hilfe im ersten Versuch richtig. */
export function record(state, key, ok, now = Date.now()) {
  const p = state.pos[key] || (state.pos[key] = { b: 0, d: 0, r: 0, w: 0 });
  if (ok) {
    p.r++;
    // Nur befördern, wenn die Wiederholung fällig war. Sonst zählt Pauken doppelt.
    if (p.d <= now) { p.b = Math.min(p.b + 1, INTERVALS.length - 1); p.d = now + INTERVALS[p.b]; }
  } else { p.w++; p.b = 0; p.d = now; }
  return p;
}
export const isSeen = (state, key) => !!state.pos[key];
export const isDue = (state, key, now = Date.now()) => !!state.pos[key] && state.pos[key].d <= now;
export const dueKeys = (state, line, now) => line.keys.filter((k) => isDue(state, k, now));
export const isLearned = (state, line) => !!state.lines[line.id]?.learned;

/** 0..1: wie fest die Variante sitzt. */
export function mastery(state, line) {
  if (!isLearned(state, line)) return 0;
  return line.keys.reduce((s, k) => s + Math.min(state.pos[k]?.b || 0, SOLID) / SOLID, 0) / line.keys.length;
}
export function openingProgress(state, op) {
  const all = [...op.positions.keys()];
  return {
    learned: op.lines.filter((l) => isLearned(state, l)).length,
    total: op.lines.length,
    solid: all.reduce((s, k) => s + Math.min(state.pos[k]?.b || 0, SOLID) / SOLID, 0) / all.length,
  };
}

export function nextNewLine(state, op) {
  return op.lines
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => !isLearned(state, l))
    .sort((a, b) => a.l.tier - b.l.tier || b.l.weight - a.l.weight || a.i - b.i)[0]?.l || null;
}

/** Zufällige Variante. Häufige und wackelige kommen öfter, die letzten kaum. */
export function pickLine(state, lines, recent = [], rng = Math.random, now = Date.now()) {
  if (!lines.length) return null;
  const w = lines.map((l) => {
    const age = recent.lastIndexOf(l.id);
    const back = age < 0 ? Infinity : recent.length - age;
    if (back === 1 && lines.length > 1) return 0;
    const due = dueKeys(state, l, now).length / l.keys.length;
    const shaky = l.keys.some((k) => state.pos[k] && state.pos[k].b === 0) ? 1.5 : 0;
    return l.weight * (1 + 2 * due + shaky) * (back <= Math.min(4, lines.length - 1) ? 0.15 : 1);
  });
  let x = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length; i++) if ((x -= w[i]) < 0) return lines[i];
  return lines[w.findLastIndex((v) => v > 0)];
}

/** Der "Los geht's"-Knopf: erst Fälliges auffrischen, dann Neues lernen, sonst Zufall. */
export function nextTask(state, openings, recent = [], rng = Math.random, now = Date.now()) {
  // Eröffnungen abwechseln, das hält wach und trennt die Muster im Kopf.
  const ops = [...openings].sort((a, b) => (a.id === state.lastOpening) - (b.id === state.lastOpening));
  for (const op of ops) {
    const due = op.lines.filter((l) => isLearned(state, l) && dueKeys(state, l, now).length && l.id !== recent.at(-1));
    if (due.length) return { mode: 'practice', opening: op, line: pickLine(state, due, recent, rng, now), why: 'Auffrischen' };
  }
  for (const op of ops) {
    const line = nextNewLine(state, op);
    if (line) return { mode: 'learn', opening: op, line, why: 'Neu lernen' };
  }
  return { mode: 'practice', opening: ops[0], line: pickLine(state, ops[0].lines, recent, rng, now), why: 'Zufall' };
}

/** Schwächste Stellungen für den Schwachstellen-Trainer. */
export function weakPositions(state, openings, limit = 12) {
  return openings.flatMap((op) => [...op.positions.values()].map((p) => ({ ...p, opening: op, stat: state.pos[p.key] })))
    .filter((p) => p.stat && p.stat.w > 0 && p.stat.b < 3)
    .sort((a, b) => a.stat.b - b.stat.b || b.stat.w / (b.stat.r + 1) - a.stat.w / (a.stat.r + 1))
    .slice(0, limit);
}

/** Fragen fürs Plan-Quiz: zuletzt falsche zuerst, dann neue, Rest zufällig. Antworten gemischt. */
export function quizRound(state, items, count = 6, rng = Math.random) {
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rank = (q) => (state.plans[q.id] === false ? 0 : state.plans[q.id] === undefined ? 1 : 2);
  const picked = shuffle(items).sort((a, b) => rank(a) - rank(b)).slice(0, count);
  return shuffle(picked).map((q) => ({ q, options: shuffle([q, ...shuffle(items.filter((x) => x !== q)).slice(0, 2)]) }));
}

export const dayId = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function countRound(state, now = Date.now()) { const d = dayId(now); state.days[d] = (state.days[d] || 0) + 1; }
export const roundsToday = (state, now = Date.now()) => state.days[dayId(now)] || 0;
export function streak(state, now = Date.now()) {
  const d = new Date(now); d.setHours(12, 0, 0, 0);
  if (!state.days[dayId(d)]) d.setDate(d.getDate() - 1); // heute noch offen: Serie lebt weiter
  let n = 0;
  while (state.days[dayId(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

const LETTERS = { N: 'S', B: 'L', R: 'T', Q: 'D' };
export const de = (san) => san.replace(/O-O-O/, '0-0-0').replace(/O-O/, '0-0').replace(/[NBRQ]/g, (c) => LETTERS[c]);
