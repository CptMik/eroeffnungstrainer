// Schachbrett: Figuren, Ziehen und Tippen, Markierungen, Pfeile.
import { pieceSVG } from './pieces.js';
const FILES = 'abcdefgh';
export const BADGES = {
  book: ['#a88764', '<path d="M5 6.500c2.600-1 4.600-.6 7 1 2.400-1.600 4.400-2 7-1v10.500c-2.600-1-4.600-.6-7 1-2.400-1.600-4.400-2-7-1z" fill="#fff"/><path d="M12 8v10" stroke="#a88764" stroke-width="1.300"/>'],
  good: ['#81b64c', '<path d="M6.500 12.500l3.700 3.700 7.300-8" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>'],
  alt: ['#5c8bb0', '<text x="12" y="17" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">=</text>'],
  inacc: ['#f0a63a', '<text x="12" y="16.800" text-anchor="middle" font-size="12.500" font-weight="800" fill="#fff">?!</text>'],
  mistake: ['#e58f2a', '<text x="12" y="17.200" text-anchor="middle" font-size="14.500" font-weight="800" fill="#fff">?</text>'],
  blunder: ['#fa412d', '<text x="12" y="16.800" text-anchor="middle" font-size="12.500" font-weight="800" fill="#fff">??</text>'],
};
export const badgeSVG = (kind) => `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${BADGES[kind][0]}"/>${BADGES[kind][1]}</svg>`;

export function parseFen(fen) {
  const map = {};
  fen.split(' ')[0].split('/').forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += +ch;
      else map[FILES[f++] + (8 - r)] = { type: ch.toLowerCase(), color: ch === ch.toLowerCase() ? 'b' : 'w' };
    }
  });
  return map;
}

/** Kleines, starres Brett für Karten. */
export function miniBoard(fen, flip) {
  const cells = Object.entries(parseFen(fen)).map(([sq, p]) => {
    let x = FILES.indexOf(sq[0]), y = 8 - +sq[1];
    if (flip) { x = 7 - x; y = 7 - y; }
    return `<i style="left:${x * 12.5}%;top:${y * 12.5}%">${pieceSVG(p.type, p.color)}</i>`;
  }).join('');
  return `<div class="mini" aria-hidden="true">${cells}</div>`;
}

export class Board {
  constructor(el, { onMove }) {
    this.el = el; this.onMove = onMove;
    this.pieces = new Map(); this.moves = []; this.selected = null; this.flip = false;
    el.classList.add('board');
    el.innerHTML = '<div class="coords"></div><div class="marks"></div><div class="pieces"></div><svg class="arrows" viewBox="0 0 8 8"></svg><div class="badges"></div>';
    [this.coords, this.marks, this.layer, this.arrows, this.badges] = el.children;
    el.addEventListener('pointerdown', (e) => this.#down(e));
    el.addEventListener('pointermove', (e) => this.#drag(e));
    el.addEventListener('pointerup', (e) => this.#up(e));
    el.addEventListener('pointercancel', () => this.#cancel());
  }
  setFlip(flip) {
    this.flip = flip;
    const files = flip ? [...FILES].reverse() : [...FILES], ranks = flip ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    this.coords.innerHTML = ranks.map((r, i) => `<b class="${i % 2 ? 'on-dark' : 'on-light'}" style="left:.6%;top:${i * 12.5 + 0.3}%">${r}</b>`).join('')
      + files.map((f, i) => `<b class="${i % 2 ? 'on-light' : 'on-dark'}" style="right:${(7 - i) * 12.5 + 0.7}%;bottom:.2%">${f}</b>`).join('');
  }
  xy(sq) { const x = FILES.indexOf(sq[0]), y = 8 - +sq[1]; return this.flip ? [7 - x, 7 - y] : [x, y]; }
  #place(node, sq) { const [x, y] = this.xy(sq); node.style.transform = `translate(${x * 100}%,${y * 100}%)`; }
  #add(sq, p) {
    const n = document.createElement('div');
    n.className = 'piece'; n.innerHTML = pieceSVG(p.type, p.color); n.dataset.p = p.color + p.type;
    this.#place(n, sq); this.layer.append(n); this.pieces.set(sq, n);
  }
  setPosition(fen) {
    this.#cancel(); this.select(null);
    this.layer.textContent = ''; this.pieces.clear();
    for (const [sq, p] of Object.entries(parseFen(fen))) this.#add(sq, p);
  }
  /** Zug sichtbar ausführen; danach stimmt das Brett mit `after` überein. */
  play(mv, after, instant = false) {
    const target = parseFen(after), n = this.pieces.get(mv.from);
    if (!n) return this.setPosition(after);
    this.select(null);
    this.pieces.delete(mv.from);
    this.pieces.get(mv.to)?.remove();
    n.classList.toggle('instant', instant); n.style.zIndex = 3;
    this.pieces.set(mv.to, n); this.#place(n, mv.to);
    if (instant) { void n.offsetWidth; n.classList.remove('instant'); }
    setTimeout(() => { n.style.zIndex = ''; }, 220);
    // Rochade, en passant und Umwandlung aus der Zielstellung ableiten
    const same = (sq) => target[sq] && this.pieces.get(sq)?.dataset.p === target[sq].color + target[sq].type;
    const stray = [...this.pieces.keys()].filter((sq) => !same(sq)), missing = Object.keys(target).filter((sq) => !same(sq));
    for (const sq of stray) {
      const node = this.pieces.get(sq); this.pieces.delete(sq);
      const to = missing.find((m) => target[m].color + target[m].type === node.dataset.p && !this.pieces.has(m));
      if (to) { this.pieces.set(to, node); this.#place(node, to); missing.splice(missing.indexOf(to), 1); } else node.remove();
    }
    for (const sq of missing) if (!this.pieces.has(sq)) this.#add(sq, target[sq]);
  }
  /** Zug sichtbar zurücknehmen: Stellung `before` zeigen, Figur gleitet heim. */
  unplay(mv, before) {
    this.setPosition(before);
    const n = this.pieces.get(mv.from); if (!n) return;
    n.classList.add('instant'); this.#place(n, mv.to); void n.offsetWidth;
    n.classList.remove('instant'); this.#place(n, mv.from);
  }
  enable(moves) { this.moves = moves; this.el.classList.toggle('active', moves.length > 0); if (!moves.length) { this.#cancel(); this.select(null); } }
  lastMove(mv, kind = '') { this.last = mv; this.lastKind = kind; this.#drawMarks(); }
  mark(squares) { this.extra = squares; this.#drawMarks(); }
  select(sq) { this.selected = sq; this.#drawMarks(); }
  #drawMarks() {
    const box = (sq, cls) => { const [x, y] = this.xy(sq); return `<i class="${cls}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`; };
    let h = '';
    if (this.last) h += box(this.last.from, `hl ${this.lastKind}`) + box(this.last.to, `hl ${this.lastKind}`);
    for (const sq of this.extra || []) h += box(sq, 'hl hint');
    if (this.selected) {
      h += box(this.selected, 'hl');
      const seen = new Set();
      for (const m of this.moves) if (m.from === this.selected && !seen.has(m.to)) { seen.add(m.to); h += box(m.to, this.pieces.has(m.to) ? 'ring' : 'dot'); }
    }
    this.marks.innerHTML = h;
  }
  arrow(list) { // [{from,to,color}]
    this.arrows.innerHTML = list.map(({ from, to, color }) => {
      const [x1, y1] = this.xy(from), [x2, y2] = this.xy(to);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
      return `<path transform="translate(${x1 + 0.5} ${y1 + 0.5}) rotate(${a})" fill="${color}" d="M.32-.11H${len - 0.36}V-.27L${len + 0.02} 0L${len - 0.36} .27V.11H.32Z"/>`;
    }).join('');
  }
  badge(sq, kind) {
    if (!sq) { this.badges.textContent = ''; return; }
    const [x, y] = this.xy(sq);
    const top = y === 0 ? 0 : y * 12.5 - 2.6, left = Math.min(x * 12.5 + 8.6, 94.2);
    this.badges.innerHTML = `<i style="left:${left}%;top:${top}%">${badgeSVG(kind)}</i>`;
  }
  clear() { this.last = null; this.extra = null; this.arrow([]); this.badge(null); this.#drawMarks(); }

  #sq(e) {
    const r = this.el.getBoundingClientRect();
    let x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    if (this.flip) { x = 7 - x; y = 7 - y; }
    return FILES[x] + (8 - y);
  }
  #try(from, to, dragged) {
    const mv = this.moves.find((m) => m.from === from && m.to === to && (!m.promotion || m.promotion === 'q'));
    if (!mv) return false;
    this.enable([]); this.onMove(mv, dragged); return true;
  }
  #down(e) {
    if (!this.moves.length || this.grab) return;
    e.preventDefault();
    const sq = this.#sq(e); if (!sq) return;
    if (this.selected && sq !== this.selected && this.#try(this.selected, sq, false)) return;
    if (!this.moves.some((m) => m.from === sq)) { this.select(null); return; }
    const again = this.selected === sq;
    this.select(sq);
    try { this.el.setPointerCapture(e.pointerId); } catch { /* egal */ }
    this.grab = { sq, id: e.pointerId, x: e.clientX, y: e.clientY, again, moved: false, node: this.pieces.get(sq) };
  }
  #drag(e) {
    const g = this.grab; if (!g || e.pointerId !== g.id) return;
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    if (!g.moved) { g.moved = true; g.node.classList.add('drag'); }
    const r = this.el.getBoundingClientRect(), s = r.width / 8;
    // Mit dem Finger sitzt die Figur etwas höher, damit man sie sieht.
    const lift = e.pointerType === 'touch' ? 0.45 : 0;
    g.node.style.transform = `translate(${(e.clientX - r.left) / s * 100 - 50}%,${((e.clientY - r.top) / s - lift) * 100 - 50}%) scale(${lift ? 1.55 : 1.12})`;
    const over = this.#sq(e);
    if (over !== g.over) {
      g.over = over; this.marks.querySelector('.over')?.remove();
      if (over) { const [x, y] = this.xy(over); this.marks.insertAdjacentHTML('beforeend', `<i class="over" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`); }
    }
  }
  #up(e) {
    const g = this.grab; if (!g || e.pointerId !== g.id) return;
    this.grab = null; g.node.classList.remove('drag');
    this.marks.querySelector('.over')?.remove();
    if (!g.moved) { if (g.again) this.select(null); return; }
    const to = this.#sq(e);
    if (to && this.#try(g.sq, to, true)) return;
    this.#place(g.node, g.sq);
  }
  #cancel() {
    const g = this.grab; if (!g) return;
    this.grab = null; g.node.classList.remove('drag'); this.#place(g.node, g.sq);
  }
}
