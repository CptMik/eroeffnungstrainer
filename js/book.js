// Macht aus dem Repertoire-Text eine Datenstruktur, mit der die App arbeitet.
import { Chess } from '../vendor/chess.js';
import { OPENINGS } from '../data/repertoire.js';

/** Stellung ohne Zugzähler und en-passant-Feld: gleiche Stellung = gleicher Schlüssel. */
export const posKey = (fen) => fen.split(' ').slice(0, 3).join(' ');

function tokenize(text) {
  const out = [];
  const re = /([^\s{}]+?)(?:\{([^}]*)\})?(?=\s|$)/g;
  let m;
  while ((m = re.exec(text))) out.push({ san: m[1], text: m[2] || '' });
  return out;
}

export function buildBook(openings = OPENINGS) {
  const problems = [];
  const books = openings.map((op) => {
    const notes = new Map();      // posKey|san -> Erklärung
    const positions = new Map();  // posKey -> Stellung, in der der Spieler am Zug ist
    const lines = op.lines.map((line) => {
      const chess = new Chess();
      const plies = tokenize(line.moves).map((t, i) => {
        const before = chess.fen();
        const key = posKey(before);
        const mine = chess.turn() === op.color;
        let mv;
        try { mv = chess.move(t.san); } catch { throw new Error(`${line.id}: Zug ${i + 1} "${t.san}" ist nicht möglich`); }
        if (mv.san !== t.san) problems.push(`${line.id}: ${t.san} heißt richtig ${mv.san}`);
        const noteKey = `${key}|${mv.san}`;
        if (t.text) {
          if (notes.has(noteKey) && notes.get(noteKey) !== t.text) problems.push(`${line.id}: zweite Erklärung für ${mv.san}`);
          notes.set(noteKey, t.text);
        }
        if (mine) {
          const known = positions.get(key);
          if (known && known.san !== mv.san) problems.push(`${line.id}: ${mv.san}, aber ${known.lines[0]} spielt ${known.san}`);
          if (known) known.lines.push(line.id);
          else positions.set(key, { key, fen: before, san: mv.san, lines: [line.id] });
        }
        return { san: mv.san, from: mv.from, to: mv.to, promotion: mv.promotion, mine, key, before, after: chess.fen(), noteKey };
      });
      return { ...line, opening: op.id, color: op.color, plies, keys: plies.filter((p) => p.mine).map((p) => p.key) };
    });
    for (const line of lines) for (const p of line.plies) {
      p.text = notes.get(p.noteKey) || '';
      if (p.mine && !p.text) problems.push(`${line.id}: Erklärung fehlt für ${p.san}`);
    }
    return { ...op, lines, positions, lineById: new Map(lines.map((l) => [l.id, l])) };
  });
  return { openings: books, problems };
}
