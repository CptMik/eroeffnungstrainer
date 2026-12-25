// Eine Trainingsrunde: spielt eine Variante ab und prüft die Züge des Spielers.
import { Chess } from '../vendor/chess.js';
import { record, isSeen, de } from './trainer.js';
import { play as sound, soundFor } from './sound.js';

const GREEN = 'rgba(155,199,0,.88)', RED = 'rgba(235,60,45,.85)';
const KLASS = ['alt', 'inacc', 'mistake', 'blunder'];
const KLASS_TEXT = ['', 'Ungenau', 'Fehler', 'Patzer'];

export class Game {
  /**
   * line: Variante. phase: 'show' (mit Pfeilen), 'recall' (ohne Hilfe), 'practice' (Zufall), 'drill' (eine Stellung).
   * ui: { board, say, moves, status, finish }
   */
  constructor({ line, phase, start = 0, end = line.plies.length, state, save, analysis, ui, speed = 1 }) {
    Object.assign(this, { line, phase, start, end, state, save, analysis, ui, speed });
    this.idx = 0; this.view = null; this.dead = false;
    this.asked = 0; this.clean = 0; this.newMoves = 0; this.missed = [];
    this.opp = line.color === 'w' ? 'Schwarz' : 'Weiß';
  }
  wait(ms) { return new Promise((r) => setTimeout(r, ms * this.speed)); }
  stop() { this.dead = true; this.ui.board.enable([]); }
  num(i) { return `${Math.floor(i / 2) + 1}.${i % 2 ? '..' : ''}`; }

  begin() {
    const b = this.ui.board;
    b.clear(); b.setFlip(this.line.color === 'b');
    this.idx = this.start;
    b.setPosition(this.start < this.line.plies.length ? this.line.plies[this.start].before : this.line.plies.at(-1).after);
    if (this.start > 0) b.lastMove(this.line.plies[this.start - 1]);
    this.ui.moves(this);
    this.advance();
  }
  async advance(feedback = null) {
    if (this.dead) return;
    if (this.idx >= this.end) { await this.wait(feedback ? 900 : 400); if (!this.dead) this.ui.finish(this); return; }
    const ply = this.line.plies[this.idx];
    if (ply.mine) return this.ask(ply, feedback);
    this.ui.status('wait');
    await this.wait(this.idx <= this.start + 1 ? 550 : 480 + Math.random() * 300);
    if (this.dead) return;
    this.put(ply); this.idx++; this.ui.moves(this);
    this.oppPly = ply;
    this.advance(feedback);
  }
  put(ply, instant) {
    const b = this.ui.board;
    b.arrow([]); b.badge(null); b.mark(null);
    b.play(ply, ply.after, instant); b.lastMove(ply); sound(soundFor(ply.san));
  }
  ask(ply, feedback) {
    this.tries = 0; this.hints = 0; this.failed = false; this.ply = ply;
    this.isNew = this.phase === 'practice' && !isSeen(this.state, ply.key);
    this.guided = this.phase === 'show' || this.isNew;
    const opp = this.idx > this.start && this.oppPly ? `${this.opp} spielt <b>${de(this.oppPly.san)}</b>. ${this.oppPly.text}` : '';
    if (this.guided) {
      this.reveal();
      this.ui.say({ feedback, opp, title: `${this.isNew ? 'Neu für dich' : 'Dein Zug'}: ${de(ply.san)}`, text: ply.text, mood: 'teach' });
    } else this.ui.say({ feedback, opp, title: this.line.color === 'w' ? 'Weiß am Zug. Was spielst du?' : 'Schwarz am Zug. Was spielst du?', mood: 'ask' });
    this.arm();
  }
  arm() {
    this.view = null; this.ui.moves(this);
    this.ui.status('play', { hints: this.hints, guided: this.guided });
    this.ui.board.enable(new Chess(this.ply.before).moves({ verbose: true }));
  }
  reveal() { this.ui.board.arrow([{ from: this.ply.from, to: this.ply.to, color: GREEN }]); }
  hint() {
    if (!this.ply || this.guided || this.busy) return;
    if (this.view !== null) this.step(Infinity);
    this.hints++; this.miss();
    if (this.hints === 1) {
      this.ui.board.mark([this.ply.from]);
      this.ui.say({ title: 'Tipp', text: 'Diese Figur zieht. Wohin?', mood: 'teach' });
    } else { this.guided = true; this.reveal(); this.ui.say({ title: `Der Zug ist ${de(this.ply.san)}`, text: this.ply.text, mood: 'teach' }); }
    this.ui.status('play', { hints: this.hints, guided: this.guided });
  }
  /** Stellung als "noch nicht gekonnt" merken – höchstens einmal je Frage. */
  miss() {
    if (this.failed) return;
    this.failed = true; this.missed.push(this.ply);
    if (this.phase !== 'show') { record(this.state, this.ply.key, false); this.save(); }
  }
  async onMove(mv, dragged) {
    if (this.dead || this.busy) return;
    const ply = this.ply, b = this.ui.board;
    if (mv.san === ply.san) {
      this.asked++;
      this.put(ply, dragged); b.badge(ply.to, this.phase === 'show' || this.isNew ? 'book' : 'good');
      let feedback = null;
      if (this.phase !== 'show') {
        if (this.isNew && !this.failed) { record(this.state, ply.key, false); this.state.pos[ply.key].w = 0; this.newMoves++; }
        else if (!this.failed) { record(this.state, ply.key, true); this.clean++; }
        this.save();
        if (!this.guided) feedback = { ok: true, title: `Richtig: ${de(ply.san)}`, text: ply.text };
      } else this.clean++;
      this.idx++; this.ply = null; this.ui.moves(this); this.ui.status('wait');
      if (feedback) this.ui.say({ feedback });
      return this.advance(feedback);
    }
    // Falscher oder anderer Zug
    this.busy = true; this.tries++;
    const [k, reply] = this.analysis[ply.key]?.[mv.san] || [1, ''];
    if (k > 0) this.miss();
    b.arrow([]); b.play(mv, mv.after, dragged);
    b.lastMove(mv, k > 1 ? 'bad' : k ? 'meh' : ''); b.badge(mv.to, KLASS[k]);
    sound(k ? 'wrong' : 'move');
    this.ui.status('wait');
    if (k) {
      if (reply) {
        const r = new Chess(mv.after).move(reply);
        b.arrow([{ from: r.from, to: r.to, color: RED }]);
      }
      this.ui.say({ title: `${KLASS_TEXT[k]}: ${de(mv.san)}`, text: reply ? `${this.opp} antwortet am besten mit ${de(reply)}.` : 'Das ist nicht unser Plan.', mood: 'bad' });
    } else this.ui.say({ title: `${de(mv.san)} ist spielbar`, text: 'Aber unser Plan ist ein anderer. Bleib bei einem Plan, dann lernst du schneller.', mood: 'ask' });
    await this.wait(k ? 1700 : 1500);
    if (this.dead) return;
    b.badge(null); b.arrow([]); b.unplay(mv, ply.before);
    if (this.idx > 0) b.lastMove(this.line.plies[this.idx - 1]); else b.lastMove(null);
    this.busy = false;
    if (this.tries >= 2 || this.guided) {
      this.guided = true; this.miss(); this.reveal();
      this.ui.say({ title: `Der Zug ist ${de(ply.san)}`, text: ply.text, mood: 'teach' });
    } else this.ui.say({ title: 'Versuch es noch einmal', text: k ? 'Tippe auf „Tipp“, wenn du nicht weiterkommst.' : 'Welcher Zug passt zu unserem Plan?', mood: 'ask' });
    this.arm();
  }
  /** Durch schon gespielte Züge blättern. */
  step(d) {
    if (this.busy || !this.ply) return;
    const cur = this.view ?? this.idx, to = Math.max(0, Math.min(this.idx, cur + d));
    if (to === cur) return;
    const b = this.ui.board, P = this.line.plies;
    b.enable([]); b.arrow([]); b.badge(null); b.mark(null);
    if (to === cur - 1) b.unplay(P[to], P[to].before);
    else if (to === cur + 1) { b.play(P[cur], P[cur].after); sound(soundFor(P[cur].san)); }
    else b.setPosition(to < P.length ? P[to].before : P.at(-1).after);
    b.lastMove(to ? P[to - 1] : null);
    if (to === this.idx) { this.arm(); if (this.guided) this.reveal(); else if (this.hints) b.mark([this.ply.from]); } else { this.view = to; this.ui.moves(this); }
  }
}
