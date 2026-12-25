import { buildBook } from '../js/book.js';
const { openings, problems } = buildBook();
problems.forEach((p) => console.error('PROBLEM', p));
const out = openings.flatMap((o) => [...o.positions.values()].map(({ key, fen, san, lines }) => ({ key, fen, san, lines })));
console.error(openings.map((o) => `${o.id}: ${o.lines.length} Varianten, ${o.positions.size} Stellungen, Züge ${o.lines.map((l) => l.plies.length).join(' ')}`).join('\n'));
console.log(JSON.stringify(out));
