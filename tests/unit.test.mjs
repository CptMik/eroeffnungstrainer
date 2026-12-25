import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildBook } from '../js/book.js';
import { Chess } from '../vendor/chess.js';
import ANALYSIS from '../data/analysis.js';
import * as T from '../js/trainer.js';
import { STORIES } from '../data/stories.js';
import { build } from '../tools/build-sw.mjs';

const { openings, problems } = buildBook();
const lines = openings.flatMap((o) => o.lines);
const DAY = 864e5, NOW = Date.UTC(2027, 0, 10, 12);

test('Repertoire: legal, eindeutig, jeder eigene Zug erklärt', () => assert.deepEqual(problems, []));
test('Jede Variante geht bis Zug 10 (nur Fallen enden früher) und endet mit deinem Zug', () => {
  for (const l of lines) {
    assert.ok(l.plies.at(-1).mine, l.id);
    if (!['j3', 'j6'].includes(l.id)) assert.equal(Math.ceil(l.plies.length / 2), 10, l.id);
    assert.ok(l.plan && l.name && l.tier && l.weight, l.id);
  }
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length);
});
test('Kapitel und Varianten passen zusammen', () => {
  for (const o of openings) {
    const ids = o.chapters.map((c) => c.id);
    for (const l of o.lines) assert.ok(ids.includes(l.chapter), l.id);
    for (const id of ids) assert.ok(o.lines.some((l) => l.chapter === id), id);
  }
});
test('Analyse deckt jede Stellung und jeden legalen Zug ab', () => {
  for (const o of openings) for (const p of o.positions.values()) {
    const a = ANALYSIS[p.key]; assert.ok(a, p.key);
    assert.deepEqual(Object.keys(a).sort(), new Chess(p.fen).moves().sort());
    assert.equal(a[p.san][0], 0);
    for (const [san, [k, reply]] of Object.entries(a)) if (reply) { const c = new Chess(p.fen); c.move(san); c.move(reply); assert.ok(k >= 0 && k <= 3); }
  }
});
test('Erklärungen nennen in deutscher Schreibweise nur gültige Felder', () => {
  for (const l of lines) for (const p of l.plies) assert.doesNotMatch(p.text, /\b[NBQR][a-h][1-8]\b/, `${l.id} ${p.text}`);
});
test('Wiederholung: Abstände wachsen, Fehler setzt zurück, Pauken zählt nicht doppelt', () => {
  const s = T.emptyState(); let t = NOW;
  T.record(s, 'x', true, t); assert.equal(s.pos.x.b, 1);
  T.record(s, 'x', true, t + 1000); assert.equal(s.pos.x.b, 1);
  t = s.pos.x.d; T.record(s, 'x', true, t); assert.equal(s.pos.x.b, 2); assert.equal(s.pos.x.d, t + DAY);
  T.record(s, 'x', false, t + 5); assert.equal(s.pos.x.b, 0); assert.ok(T.isDue(s, 'x', t + 5));
});
test('Zufall: nie zweimal dieselbe hintereinander, alle Varianten kommen dran', () => {
  const s = T.emptyState();
  for (const o of openings) {
    const recent = [], count = {};
    for (let i = 0; i < 3000; i++) {
      const l = T.pickLine(s, o.lines, recent, Math.random, NOW);
      assert.notEqual(l.id, recent.at(-1)); recent.push(l.id); count[l.id] = (count[l.id] || 0) + 1;
    }
    assert.equal(Object.keys(count).length, o.lines.length);
    assert.ok(Math.min(...Object.values(count)) > 20);
  }
  assert.equal(T.pickLine(s, [lines[0]], [lines[0].id]).id, lines[0].id);
  assert.ok(T.pickLine(s, lines, [], () => 0.999999999));
});
test('Los geht’s: erst Neues abwechselnd, dann Fälliges, am Ende Zufall', () => {
  const s = T.emptyState(), recent = [];
  const learn = (task, t) => { for (const k of task.line.keys) T.record(s, k, true, t); s.lines[task.line.id] = { learned: true }; s.lastOpening = task.opening.id; recent.push(task.line.id); };
  const a = T.nextTask(s, openings, recent, Math.random, NOW); assert.equal(a.mode, 'learn'); assert.equal(a.line.tier, 1); learn(a, NOW);
  const b = T.nextTask(s, openings, recent, Math.random, NOW + 1000); assert.equal(b.mode, 'learn'); assert.notEqual(b.opening.id, a.opening.id); learn(b, NOW + 1000);
  const c = T.nextTask(s, openings, recent, Math.random, NOW + 11 * 60e3); assert.equal(c.mode, 'practice'); assert.equal(c.line.id, a.line.id);
  for (const l of lines) { s.lines[l.id] = { learned: true }; for (const k of l.keys) s.pos[k] = { b: 6, d: NOW + 40 * DAY, r: 6, w: 0 }; }
  assert.equal(T.nextTask(s, openings, [], Math.random, NOW).why, 'Zufall');
});
test('Serie zählt Tage und übersteht einen noch offenen Tag', () => {
  const s = T.emptyState();
  T.countRound(s, NOW - 2 * DAY); T.countRound(s, NOW - DAY); assert.equal(T.streak(s, NOW), 2);
  T.countRound(s, NOW); assert.equal(T.streak(s, NOW), 3); assert.equal(T.streak(s, NOW + 2 * DAY), 0);
});
test('Geschichten: jedes Kapitel hat ein Bild, Stellungen und Pfeile stimmen', () => {
  for (const o of openings) {
    const s = STORIES[o.id];
    assert.deepEqual(Object.keys(s.chapters), o.chapters.map((c) => c.id));
    for (const x of s.scenes) {
      const P = o.lineById.get(x.line).plies; assert.ok(x.ply <= P.length, x.title);
      const c = new Chess(x.ply ? P[x.ply - 1].after : P[0].before);
      for (const a of x.arrows || []) {
        // Pfeil startet bei einer eigenen Figur oder zeigt den eben gespielten Zug
        const last = x.ply && P[x.ply - 1]; assert.ok(c.get(a.slice(0, 2))?.color === o.color || (last && last.from + last.to === a), `${x.title} ${a}`);
      }
    }
  }
});
test('Plan-Quiz: Spieler ist am Zug, der Plan nennt den Repertoirezug, Antworten eindeutig', () => {
  for (const o of openings) {
    const { quiz, chapters } = STORIES[o.id];
    assert.equal(new Set(quiz.map((q) => q.plan)).size, quiz.length);
    for (const q of quiz) {
      const next = o.lineById.get(q.line).plies[q.ply]; assert.ok(next.mine, q.id);
      assert.ok(q.plan.includes(T.de(next.san).replace(/[+#]/, '')) , `${q.id}: ${T.de(next.san)} fehlt in "${q.plan}"`);
      assert.ok(q.why || chapters[q.chapter], q.id);
    }
    const s = T.emptyState(); s.plans[quiz[9].id] = false;
    for (let i = 0; i < 200; i++) {
      const r = T.quizRound(s, quiz); assert.equal(r.length, 6); assert.ok(r.some((x) => x.q === quiz[9]));
      for (const x of r) { assert.equal(new Set(x.options).size, 3); assert.ok(x.options.includes(x.q)); }
    }
  }
});
test('Deutsche Notation', () => { assert.equal(T.de('Nxc7+'), 'Sxc7+'); assert.equal(T.de('O-O-O'), '0-0-0'); assert.equal(T.de('bxc3'), 'bxc3'); assert.equal(T.de('Bb4+'), 'Lb4+'); });
test('Offline-Datei sw.js ist aktuell (sonst: npm run build)', () => assert.equal(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), build()));
