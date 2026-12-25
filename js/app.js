import { buildBook } from './book.js';
import ANALYSIS from '../data/analysis.js';
import { load, save as persist } from './store.js';
import * as T from './trainer.js';
import { Board, badgeSVG, miniBoard, parseFen } from './board.js';
import { pieceSVG } from './pieces.js';
import { Game } from './game.js';
import { setSound, unlock, play as sound, soundFor, TONES, VOLUMES } from './sound.js';
import { STORIES } from '../data/stories.js';

const { openings } = buildBook();
const byId = new Map(openings.map((o) => [o.id, o]));
let state = load();
const save = () => persist(state);
setSound(state.settings);
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet');
const recent = [];            // zuletzt gespielte Varianten
let tab = 'home', game = null, run = null;

const I = {
  home: '<path d="M4 11.500 12 4l8 7.500V20a1 1 0 0 1-1 1h-4.500v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M4 13h4v8H4zM10 8h4v13h-4zM16 3h4v18h-4z"/>',
  back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>',
  fwd: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>',
  bulb: '<path d="M12 2.500a7 7 0 0 0-4 12.700c.700.500 1 1.200 1 2v.300h6v-.300c0-.800.300-1.500 1-2a7 7 0 0 0-4-12.700zM9.300 19h5.400v.700a1.800 1.800 0 0 1-1.800 1.800h-1.800a1.800 1.800 0 0 1-1.800-1.800z"/>',
  redo: '<path d="M5 12a7 7 0 1 0 2.300-5.200M5 3.500V8h4.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
  dice: '<path d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm2 3.300A1.700 1.700 0 1 0 8 9.700 1.700 1.700 0 0 0 8 6.300zm8 0a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm-4 4a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm-4 4a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zm8 0a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z" fill-rule="evenodd"/>',
  flame: '<path d="M12.500 2c.500 3.500 5.500 6 5.500 11.500A6 6 0 0 1 12 20a6 6 0 0 1-6-6.300c0-2.500 1.300-4 2.300-5.200.300 1.200.900 2 1.700 2.300C9.800 7.500 10.500 4.300 12.500 2z"/>',
  target: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z" fill-rule="evenodd"/>',
  sound: '<path d="M4 9.500h3.500L12.500 5v14l-5-4.500H4z"/><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mute: '<path d="M4 9.500h3.500L12.500 5v14l-5-4.500H4z"/><path d="M16 9.500l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>',
  book: '<path d="M12 6.500C9.500 4.700 6.500 4.300 3 5v13.500c3.500-.7 6.500-.3 9 1.500 2.500-1.800 5.500-2.200 9-1.500V5c-3.500-.7-6.500-.3-9 1.500zm0 0V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M7 11H5.500v9.500h13V11H17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${I[n]}</svg>`;
const bar = (v) => `<div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div>`;
const act = (name, arg = '') => `data-act="${name}" data-arg="${arg}"`;
const lineFen = (l, n = 99) => l.plies[Math.min(n, l.plies.length) - 1].after;
const signature = { caro: ['caro', 'k1', 8], chigorin: ['chigorin', 'j1', 7] };
const sigFen = (id) => lineFen(byId.get(id).lineById.get(signature[id][1]), signature[id][2]);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- Seiten ---------- */
function renderTabs() {
  const items = [['home', 'Start', icon('home')], ['caro', 'Caro-Kann', pieceSVG('p', 'b')], ['chigorin', 'Chigorin', pieceSVG('n', 'w')], ['stats', 'Fortschritt', icon('chart')]];
  tabs.innerHTML = items.map(([id, name, ic]) => `<button ${act('tab', id)} ${tab === id ? 'aria-current="page"' : ''}>${ic}<span>${name}</span></button>`).join('');
}
function show(html, cls = '') { view.className = cls; view.innerHTML = html; view.scrollTop = 0; }
function render() {
  document.body.classList.toggle('playing', !!run);
  if (run) return;
  renderTabs();
  if (tab === 'home') home(); else if (tab === 'stats') stats(); else opening(byId.get(tab));
}

const installed = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
// Installierte Apps mit durchsichtiger Statusleiste sind auf manchen iPhones unten zu kurz:
// Die Fläche endet um die Höhe der Statusleiste über dem Rand, und iOS schneidet dort ab.
// Darum nie über innerHeight hinaus zeichnen. Nur der Abstand zum Home-Balken entfällt dann.
function fitHeight() {
  const probe = document.createElement('i');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top)';
  document.body.append(probe);
  const top = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  const gap = screen.height - innerHeight;
  document.documentElement.classList.toggle('short', installed() && innerHeight > innerWidth && top > 0 && gap >= 30);
}
for (const ev of ['resize', 'orientationchange', 'pageshow']) addEventListener(ev, fitHeight);
fitHeight();
function installHint() {
  if (installed() || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return '';
  return `<div class="card install">${icon('share')}<p><b>Zuerst installieren</b>Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Übe danach nur über das Symbol. Dein Lernstand hier wird nicht übernommen.</p></div>`;
}

function home() {
  const task = T.nextTask(state, openings, recent, () => 0.5);
  const today = T.roundsToday(state), st = T.streak(state), weak = T.weakPositions(state, openings).length;
  const op = task.opening;
  const what = task.mode === 'learn' ? task.line.name : task.why === 'Auffrischen' ? 'Zufällige Variante zum Auffrischen' : 'Zufällige Variante';
  show(`
    <header class="top"><h1>Eröffnungstrainer</h1><span class="streak ${st ? 'on' : ''}" aria-label="Serie: ${plural(st, 'Tag', 'Tage')}">${icon('flame')}${st}</span></header>
    ${installHint()}
    <section class="card hero">
      ${miniBoard(task.mode === 'learn' ? lineFen(task.line, 10) : sigFen(op.id), op.color === 'b')}
      <div class="hero-text"><small>${task.why} · ${op.name}</small><h2>${what}</h2></div>
      <button class="btn green big" ${act('go')}>Los geht’s</button>
      <div class="goal"><span>Heute ${Math.min(today, T.DAILY_GOAL)} von ${T.DAILY_GOAL} Runden</span><div class="pips">${Array.from({ length: T.DAILY_GOAL }, (_, i) => `<i class="${i < today ? 'on' : ''}"></i>`).join('')}</div></div>
    </section>
    ${weak ? `<button class="card row" ${act('drill')}><span class="rowic red">${icon('target')}</span><span class="grow"><b>Schwachstellen</b><small>${plural(weak, 'Stellung wackelt', 'Stellungen wackeln')} noch</small></span>${icon('fwd')}</button>` : ''}
    ${openings.filter((o) => !state.story[o.id]).map((o) => storyRow(o)).join('')}
    <h3>Deine Eröffnungen</h3>
    ${openings.map((o) => {
      const p = T.openingProgress(state, o);
      return `<button class="card op" ${act('tab', o.id)}>${miniBoard(sigFen(o.id), o.color === 'b')}
        <span class="grow"><b>${o.name}</b><small>Du spielst ${o.color === 'w' ? 'Weiß' : 'Schwarz'} · ${o.start}</small>${bar(p.solid)}<small>${p.learned} von ${p.total} Varianten gelernt</small></span></button>`;
    }).join('')}`);
}

const storyRow = (o) => `<button class="card row" ${act('story', o.id)}><span class="rowic brown">${icon('book')}</span><span class="grow"><b>Geschichte: ${STORIES[o.id].title}</b><small>So merkst du dir ${o.name}</small></span>${icon('fwd')}</button>`;
function opening(op) {
  const p = T.openingProgress(state, op), next = T.nextNewLine(state, op), pool = poolOf(op);
  show(`
    <header class="top"><h1>${op.name}</h1><span class="chip">${op.start}</span></header>
    <section class="card opbox">
      <div class="opbox-head">${miniBoard(sigFen(op.id), op.color === 'b')}<div class="grow"><b>${op.tagline}</b><small>${p.learned} von ${p.total} gelernt · ${Math.round(p.solid * 100)} % sitzt</small>${bar(p.solid)}</div></div>
      ${next ? `<button class="btn green big" ${act('learn', next.id)}>Lernen: ${next.name}</button>` : ''}
      <button class="btn ${next ? 'grey' : 'green'} big" ${act('random', op.id)}>${icon('dice')}Zufall üben</button>
      <div class="seg" role="group" aria-label="Welche Varianten?">
        <button ${act('pool', `${op.id}:learned`)} aria-pressed="${pool === 'learned'}" ${p.learned < 2 ? 'disabled' : ''}>Gelernte (${p.learned})</button>
        <button ${act('pool', `${op.id}:all`)} aria-pressed="${pool === 'all'}">Alle (${p.total})</button></div>
    </section>
    ${storyRow(op)}
    <button class="card row" ${act('quiz', op.id)}><span class="rowic blue">${icon('target')}</span><span class="grow"><b>Plan-Quiz</b><small>${(() => { const n = STORIES[op.id].quiz.filter((q) => state.plans[q.id]).length; return `${n} von ${STORIES[op.id].quiz.length} Plänen erkannt`; })()}</small></span>${icon('fwd')}</button>
    <h3>4 Merksätze</h3>
    <ol class="card rules">${op.rules.map((r) => `<li>${r}</li>`).join('')}</ol>
    ${op.chapters.map((c) => `<h3>${c.name}<small>${c.sub}</small></h3><div class="card list">${picture(op.id, c.id)}${op.lines.filter((l) => l.chapter === c.id).map((l) => lineRow(l)).join('')}</div>`).join('')}`);
}
const picture = (op, ch) => { const c = STORIES[op].chapters[ch]; return `<div class="picture"><b>${c.title}</b><p>${c.sense}</p><p class="hook">${c.hook}</p></div>`; };
function lineRow(l) {
  const m = T.mastery(state, l), learned = T.isLearned(state, l);
  const status = !learned ? (l.tier === 1 ? 'Neu · wichtig' : 'Neu') : m >= 0.95 ? 'Sitzt' : T.dueKeys(state, l).length ? 'Auffrischen' : 'Gelernt';
  return `<button class="line" ${act(learned ? 'repeat' : 'learn', l.id)}><span class="meter" style="--v:${learned ? Math.max(m, 0.06) : 0}">${learned ? badgeSVG('good') : ''}</span><span class="grow"><b>${l.name}</b><small class="${status === 'Auffrischen' ? 'due' : ''}">${status}</small></span>${icon('fwd')}</button>`;
}
const poolOf = (op) => (T.openingProgress(state, op).learned < 2 ? 'all' : state.settings.pool[op.id] || 'learned');

function stats() {
  const vals = Object.values(state.pos), r = vals.reduce((s, p) => s + p.r, 0), w = vals.reduce((s, p) => s + p.w, 0);
  const learned = openings.reduce((s, o) => s + T.openingProgress(state, o).learned, 0), total = openings.reduce((s, o) => s + o.lines.length, 0);
  const weak = T.weakPositions(state, openings, 6);
  show(`
    <header class="top"><h1>Fortschritt</h1></header>
    <section class="tiles">
      <div class="card"><b>${learned}<small>/${total}</small></b><span>Varianten gelernt</span></div>
      <div class="card"><b>${vals.filter((p) => p.b >= T.SOLID).length}</b><span>Züge sitzen fest</span></div>
      <div class="card"><b>${T.streak(state)}</b><span>Tage in Folge</span></div>
      <div class="card"><b>${r + w ? Math.round(r / (r + w) * 100) + ' %' : '–'}</b><span>Richtig beim 1. Versuch</span></div>
    </section>
    <h3>Schwachstellen</h3>
    ${weak.length ? `<div class="card list">${weak.map((p) => {
      const l = p.opening.lineById.get(p.lines[0]), i = l.plies.findIndex((x) => x.key === p.key);
      return `<div class="line static">${miniBoard(p.fen, p.opening.color === 'b')}<span class="grow"><b>${Math.floor(i / 2) + 1}.${i % 2 ? '..' : ''}${T.de(p.san)}</b><small>${p.opening.name} · ${l.name}</small></span><small class="miss">${p.stat.w}× falsch</small></div>`;
    }).join('')}</div><button class="btn green big" ${act('drill')}>Schwachstellen üben</button>` : '<p class="card empty">Noch keine. Hier landen Züge, die du falsch hattest.</p>'}
    <h3>Einstellungen</h3>
    <div class="card list"><button class="line" ${act('sound')} role="switch" aria-checked="${state.settings.sound}">${icon(state.settings.sound ? 'sound' : 'mute')}<span class="grow"><b>Töne</b></span><i class="switch"></i></button>
    ${state.settings.sound ? `<div class="setrow"><small>Klang der Figuren – antippen zum Anhören</small><div class="seg three" role="group" aria-label="Klang">${Object.entries(TONES).map(([id, t]) => `<button ${act('tone', id)} aria-pressed="${state.settings.tone === id}">${t.name}</button>`).join('')}</div>
    <small>Lautstärke</small><div class="seg three" role="group" aria-label="Lautstärke">${Object.keys(VOLUMES).map((v) => `<button ${act('vol', v)} aria-pressed="${state.settings.vol === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div>` : ''}
    <button class="line" ${act('reset')}><span class="grow"><b class="danger">Lernstand löschen</b></span></button></div>`);
}

/* ---------- Training ---------- */
let board = null;
function playScreen(op, title, sub) {
  document.body.classList.add('playing');
  show(`
    <div class="pbar"><button class="iconbtn" ${act('quit')} aria-label="Zurück">${icon('back')}</button><div class="ptitle"><b>${title}</b><small>${sub}</small></div><button class="iconbtn" ${act('sound')} aria-label="Ton">${icon(state.settings.sound ? 'sound' : 'mute')}</button></div>
    <div class="coach" aria-live="polite"><span class="face">${pieceSVG('n', op.color)}</span><div class="bubble"></div></div>
    <div class="player opp"><span class="avatar">${pieceSVG('k', op.color === 'w' ? 'b' : 'w')}</span><b>Computer</b><span class="caps"></span></div>
    <div id="board"></div>
    <div class="player me"><span class="avatar">${pieceSVG('k', op.color)}</span><b>Du</b><span class="caps"></span><span class="turn"></span></div>
    <div class="moves" aria-label="Züge"></div>
    <div class="tools"></div>`, 'play');
  board = new Board($('#board'), { onMove: (m, d) => game.onMove(m, d) });
}
const ui = {
  get board() { return board; },
  say({ feedback, opp, title, text, mood = 'ask' }) {
    const ok = feedback ? `<p class="ok">${badgeSVG('good')}<span><b>${feedback.title}</b> ${feedback.text}</span></p>` : '';
    const c = $('.coach'); c.dataset.mood = title ? mood : 'good';
    $('.bubble').innerHTML = `${ok}${opp ? `<p class="opp-said">${opp}</p>` : ''}${title ? `<p class="ask"><b>${title}</b>${text ? `<span>${text}</span>` : ''}</p>` : ''}`;
    const el = $('.bubble'); el.classList.remove('tight', 'tiny');
    for (const c of ['tight', 'tiny']) if (el.scrollHeight > el.clientHeight + 1) el.classList.add(c);
    el.scrollTop = 0;
  },
  moves(g) {
    const upto = g.view ?? g.idx, el = $('.moves');
    el.innerHTML = g.line.plies.slice(0, g.idx).map((p, i) => `${i % 2 ? '' : `<i>${i / 2 + 1}.</i>`}<span class="${i === upto - 1 ? 'cur' : ''}">${T.de(p.san)}</span>`).join('') || '<i>Die Züge erscheinen hier.</i>';
    const cur = $('.cur', el); if (cur) el.scrollLeft = cur.offsetLeft - el.clientWidth + cur.offsetWidth + 60;
    view.dataset.ply = g.idx; view.dataset.line = g.line.id; view.dataset.phase = g.phase;
    const P = g.line.plies; caps(upto ? P[upto - 1].after : P[0].before, g.line.color);
    const turn = $('.turn'); turn.textContent = `Zug ${Math.min(10, Math.floor(g.idx / 2) + 1)} von ${Math.ceil(P.length / 2)}`;
  },
  status(s, o = {}) {
    view.dataset.status = s;
    const free = s === 'play';
    $('.tools').innerHTML = `<button ${act('restart')}>${icon('redo')}<span>Neustart</span></button><button ${act('hint')} ${free && !o.guided ? '' : 'disabled'} class="${o.hints ? 'lit' : ''}">${icon('bulb')}<span>Tipp</span></button><button ${act('step', -1)} ${free ? '' : 'disabled'}>${icon('back')}<span>Zurück</span></button><button ${act('step', 1)} ${free ? '' : 'disabled'}>${icon('fwd')}<span>Vor</span></button>`;
  },
  finish(g) { finished(g); },
};
function caps(fen, mine) {
  const START = { p: 8, n: 2, b: 2, r: 2, q: 1 }, VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const left = { w: {}, b: {} };
  for (const p of Object.values(parseFen(fen))) left[p.color][p.type] = (left[p.color][p.type] || 0) + 1;
  const gone = (c) => Object.keys(START).flatMap((t) => Array(Math.max(0, START[t] - (left[c][t] || 0))).fill(t));
  const sum = (c) => Object.keys(VAL).reduce((s, t) => s + VAL[t] * (left[c][t] || 0), 0);
  const other = mine === 'w' ? 'b' : 'w', diff = sum(mine) - sum(other);
  const html = (c, d) => gone(c).map((t) => `<i>${pieceSVG(t, c)}</i>`).join('') + (d > 0 ? `<em>+${d}</em>` : '');
  $('.me .caps').innerHTML = html(other, diff); $('.opp .caps').innerHTML = html(mine, -diff);
}

function start(kind, line, opt = {}) {
  game?.stop();
  const op = byId.get(line.opening);
  let phase = kind === 'learn' ? opt.phase || 'show' : 'practice', from = 0;
  if (phase === 'show') {
    // Bekannten Anfang überspringen: direkt vor den ersten neuen Zug springen
    const first = line.plies.findIndex((p) => p.mine && !T.isSeen(state, p.key));
    if (first > 1) from = first - 1;
  }
  run = { kind, line, op, source: opt.source || 'single' };
  state.lastOpening = op.id;
  const sub = phase === 'show' ? 'Schritt 1 von 2 · Mitspielen' : phase === 'recall' ? 'Schritt 2 von 2 · Ohne Hilfe' : 'Welche Variante kommt?';
  playScreen(op, phase === 'practice' ? op.name : line.name, sub);
  game = new Game({ line, phase, start: from, state, save, analysis: ANALYSIS, ui });
  if (from) ui.say({ title: 'Den Anfang kennst du schon', text: 'Wir starten beim ersten neuen Zug.', mood: 'teach' });
  else ui.say({ title: phase === 'show' ? 'Schau auf den Pfeil und spiel mit' : 'Jetzt aus dem Kopf', text: phase === 'practice' ? `Der Computer wählt zufällig. Du spielst ${op.color === 'w' ? 'Weiß' : 'Schwarz'}.` : line.name, mood: 'teach' });
  ui.status('wait');
  if (phase === 'show' && !state.met[line.chapter]) {
    ui.moves(game); board.setFlip(op.color === 'b'); board.setPosition(line.plies[from].before);
    return openSheet(`<div class="medal">${badgeSVG('book')}</div><h2>${STORIES[op.id].chapters[line.chapter].title}</h2><div class="plan">${STORIES[op.id].chapters[line.chapter].sense}</div><div class="plan"><b>Dein Merkbild</b>${STORIES[op.id].chapters[line.chapter].hook}</div><button class="btn green big" ${act('begin')}>Variante lernen</button>`);
  }
  game.begin();
}
function startRandom(op) {
  const lines = poolOf(op) === 'learned' ? op.lines.filter((l) => T.isLearned(state, l)) : op.lines;
  start('practice', T.pickLine(state, lines, recent), { source: 'random' });
}
function go() {
  const t = T.nextTask(state, openings, recent);
  start(t.mode, t.line, { source: 'go' });
}
function next() {
  const r = run; closeSheet();
  if (r.source === 'random') startRandom(r.op); else if (r.source === 'go') go();
  else if (r.source === 'course' && T.nextNewLine(state, r.op)) actions.learn(T.nextNewLine(state, r.op).id); else quit();
}
function startDrill() {
  const list = T.weakPositions(state, openings);
  if (!list.length) return;
  closeSheet(); game?.stop();
  run = { kind: 'drill', source: 'drill', list, i: 0, ok: 0 };
  drillStep();
}
function drillStep() {
  const p = run.list[run.i], op = p.opening, line = op.lineById.get(p.lines[Math.floor(Math.random() * p.lines.length)]);
  const at = line.plies.findIndex((x) => x.key === p.key);
  run.line = line; run.op = op;
  playScreen(op, 'Schwachstellen', `Stellung ${run.i + 1} von ${run.list.length} · ${op.name}`);
  game = new Game({ line, phase: 'drill', start: Math.max(0, at - 1), end: at + 1, state, save, analysis: ANALYSIS, ui });
  ui.say({ title: 'Finde den richtigen Zug', mood: 'ask' });
  ui.status('wait'); game.begin();
}

/* ---------- Geschichte und Plan-Quiz ---------- */
function stage(op, title, sub) {
  document.body.classList.add('playing');
  show(`
    <div class="pbar"><button class="iconbtn" ${act('quit')} aria-label="Zurück">${icon('back')}</button><div class="ptitle"><b>${title}</b><small>${sub}</small></div><button class="iconbtn" ${act('sound')} aria-label="Ton">${icon(state.settings.sound ? 'sound' : 'mute')}</button></div>
    <div class="coach" aria-live="polite"><span class="face">${pieceSVG('n', op.color)}</span><div class="bubble"></div></div>
    <div id="board"></div><div class="foot"></div>`, 'play stage');
  board = new Board($('#board'), { onMove() {} });
  board.setFlip(op.color === 'b');
}
const GOLD = 'rgba(255,170,0,.9)';
const pointers = (a = []) => a.map((m) => ({ from: m.slice(0, 2), to: m.slice(2), color: GOLD }));
/** Stellung nach `ply` Halbzügen zeigen; liegt sie vor uns, die Züge einzeln abspielen. */
async function showPly(line, ply, animate) {
  const token = run.token = {}, P = line.plies;
  let i = animate ? run.at : ply;
  board.clear(); board.setPosition(i ? P[i - 1].after : P[0].before);
  while (i < ply) {
    await new Promise((r) => setTimeout(r, 380));
    if (run?.token !== token) return false;
    board.play(P[i], P[i].after); board.lastMove(P[i]); sound(soundFor(P[i].san)); i++;
  }
  if (ply) board.lastMove(P[ply - 1]);
  run.at = ply; run.shown = line.id;
  if (animate) await new Promise((r) => setTimeout(r, 220));
  return run?.token === token;
}
function startStory(op) {
  game?.stop(); game = null; closeSheet();
  run = { kind: 'story', op, i: 0, at: 0, shown: '' };
  stage(op, STORIES[op.id].title, `Die Geschichte zu ${op.name}`); storyStep(0);
}
async function storyStep(d) {
  const S = STORIES[run.op.id].scenes; run.i += d;
  if (run.i >= S.length) {
    state.story[run.op.id] = true; save(); sound('done');
    return openSheet(`<div class="medal">${badgeSVG('good')}</div><h2>${STORIES[run.op.id].title}</h2><p>${STORIES[run.op.id].short}</p><div class="plan"><b>Woher kommt der Name?</b>${STORIES[run.op.id].origin}</div><button class="btn green big" ${act('quiz', run.op.id)}>Gleich testen: Plan-Quiz</button><button class="btn grey big" ${act('quit')}>Fertig</button>`);
  }
  const s = S[run.i], line = run.op.lineById.get(s.line);
  ui.say({ title: s.title, text: s.text, mood: 'teach' });
  $('.foot').innerHTML = `<div class="dots" aria-label="Bild ${run.i + 1} von ${S.length}">${S.map((_, i) => `<i class="${i <= run.i ? 'on' : ''}"></i>`).join('')}</div><div class="pair"><button class="btn grey" ${act('scene', -1)} ${run.i ? '' : 'disabled'}>Zurück</button><button class="btn green" ${act('scene', 1)}>${run.i === S.length - 1 ? 'Fertig' : 'Weiter'}</button></div>`;
  view.dataset.scene = run.i;
  const ok = await showPly(line, s.ply, d > 0 && run.shown === s.line && run.at < s.ply);
  if (ok) { board.arrow(pointers(s.arrows)); board.mark(s.squares || null); }
}
function startQuiz(op) {
  game?.stop(); game = null; closeSheet();
  run = { kind: 'quiz', op, i: 0, ok: 0, at: 0, items: T.quizRound(state, STORIES[op.id].quiz) };
  quizStep();
}
function quizStep() {
  const { op, items, i } = run, { q, options } = items[i], line = op.lineById.get(q.line), last = line.plies[q.ply - 1];
  stage(op, 'Plan-Quiz', `Frage ${i + 1} von ${items.length} · ${op.name}`);
  showPly(line, q.ply, false); run.done = false;
  ui.say({ opp: `${op.color === 'w' ? 'Schwarz' : 'Weiß'} hat gerade <b>${T.de(last.san)}</b> gespielt.`, title: 'Was ist dein Plan?', mood: 'ask' });
  view.dataset.quiz = q.id;
  $('.foot').innerHTML = `<div class="answers">${options.map((o) => `<button ${act('answer', o.id)}>${o.plan}</button>`).join('')}</div>`;
}
function answer(id) {
  if (run.done) return; run.done = true;
  const { q } = run.items[run.i], next = run.op.lineById.get(q.line).plies[q.ply], ok = id === q.id;
  if (ok) run.ok++;
  state.plans[q.id] = ok; save(); sound(ok ? 'move' : 'wrong');
  for (const b of document.querySelectorAll('.answers button')) { b.disabled = true; b.classList.add(b.dataset.arg === q.id ? 'right' : b.dataset.arg === id ? 'wrong' : 'dim'); }
  board.arrow([{ from: next.from, to: next.to, color: 'rgba(155,199,0,.9)' }]);
  ui.say({ title: ok ? 'Richtig!' : `Unser Plan beginnt mit ${T.de(next.san)}`, text: q.why || STORIES[run.op.id].chapters[q.chapter].hook, mood: ok ? 'good' : 'bad' });
  $('.answers').insertAdjacentHTML('beforeend', `<button class="btn green" ${act('quiznext')}>${run.i + 1 < run.items.length ? 'Weiter' : 'Ergebnis'}</button>`);
}
function quizNext() {
  if (++run.i < run.items.length) return quizStep();
  T.countRound(state); save(); sound('done');
  const all = run.ok === run.items.length;
  openSheet(`<div class="medal">${badgeSVG(all ? 'good' : 'book')}</div><h2>${run.ok} von ${run.items.length} Plänen erkannt</h2><p>${all ? 'Stark! Wer den Plan kennt, findet auch den Zug.' : 'Die falschen Fragen kommen beim nächsten Mal zuerst.'}</p><button class="btn ${all ? 'grey' : 'green'} big" ${act('quiz', run.op.id)}>Noch eine Runde</button><button class="btn ${all ? 'green' : 'grey'} big" ${act('quit')}>Fertig</button>`);
}

function finished(g) {
  if (g.phase === 'show') { // sofort abfragen – das macht den Lerneffekt
    return openSheet(`<div class="medal">${badgeSVG('book')}</div><h2>Gesehen!</h2><p>Jetzt spielst du die gleiche Variante aus dem Kopf.</p><button class="btn green big" ${act('recall')}>Ohne Hilfe spielen</button>`);
  }
  if (g.phase === 'drill') {
    run.ok += g.clean; run.i++;
    if (run.i < run.list.length) return drillStep();
    T.countRound(state); save(); sound('done');
    return openSheet(`<div class="medal">${badgeSVG('good')}</div><h2>${run.ok} von ${run.list.length} richtig</h2><p>${run.ok === run.list.length ? 'Stark! Diese Züge kommen bald noch einmal zur Kontrolle.' : 'Die Fehler bleiben in der Liste. Übe sie gleich noch einmal.'}</p><button class="btn green big" ${act('quit')}>Fertig</button>${T.weakPositions(state, openings).length ? `<button class="btn grey big" ${act('drill')}>Noch einmal</button>` : ''}`);
  }
  recent.push(g.line.id); if (recent.length > 8) recent.shift();
  const rec = state.lines[g.line.id] || (state.lines[g.line.id] = { runs: 0 });
  rec.runs++; rec.last = Date.now();
  const tested = g.asked - g.newMoves, errs = g.missed.length;
  if (g.phase === 'recall' || (!g.newMoves && !errs)) rec.learned = true;
  T.countRound(state); save(); sound('done');
  const pct = tested ? Math.round(g.clean / tested * 100) : null;
  const more = run.source === 'single' || (run.source === 'course' && !T.nextNewLine(state, run.op)) ? '' : `<button class="btn ${errs ? 'grey' : 'green'} big" ${act('next')}>${{ random: 'Nächste Zufalls-Variante', course: 'Nächste Variante lernen', go: 'Weiter' }[run.source]}</button>`;
  openSheet(`<div class="medal">${badgeSVG(errs ? 'book' : 'good')}</div>
    <h2>${errs ? 'Geschafft!' : 'Fehlerfrei!'}</h2><p class="vname">${g.line.name}</p>
    ${pct === null ? '' : `<div class="score"><b>${pct} %</b><span>${g.clean} von ${tested} Zügen gewusst</span></div>`}
    ${errs ? `<div class="missed">Merke dir: ${[...new Set(g.missed.map((p) => `${g.num(g.line.plies.indexOf(p))}${T.de(p.san)}`))].map((s) => `<b>${s}</b>`).join(' ')}</div>` : ''}
    <div class="plan"><b>Dein Merkbild: ${STORIES[g.line.opening].chapters[g.line.chapter].title}</b>${STORIES[g.line.opening].chapters[g.line.chapter].hook}</div>
    <div class="plan"><b>So geht es weiter</b>${g.line.plan}</div>
    ${errs ? `<button class="btn green big" ${act('again')}>Gleich noch einmal</button>${more}` : more || `<button class="btn green big" ${act('quit')}>Fertig</button>`}
    ${errs || run.source !== 'single' ? `<button class="btn grey big" ${act('quit')}>Fertig</button>` : ''}`);
}
function openSheet(html) { sheet.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${html}<button class="look" ${act('look')}>Brett ansehen</button></div>`; sheet.hidden = false; }
function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }
function quit() { closeSheet(); game?.stop(); game = null; run = null; render(); }

/* ---------- Bedienung ---------- */
const actions = {
  tab(id) { tab = id; render(); },
  go, next, quit, drill: startDrill,
  learn(id) { start('learn', findLine(id), { source: 'course' }); },
  repeat(id) { start('learn', findLine(id), { phase: 'recall' }); },
  recall() { closeSheet(); start('learn', run.line, { phase: 'recall', source: run.source }); },
  again() { closeSheet(); start('learn', run.line, { phase: 'recall', source: run.source }); },
  random(id) { startRandom(byId.get(id)); },
  pool(v) { const [id, p] = v.split(':'); state.settings.pool[id] = p; save(); const y = view.scrollTop; render(); view.scrollTop = y; },
  restart() { if (run.kind === 'drill') return; const phase = game.phase; start(phase === 'practice' ? 'practice' : 'learn', run.line, { phase, source: run.source }); },
  begin() { state.met[run.line.chapter] = true; save(); closeSheet(); game.begin(); },
  story(id) { startStory(byId.get(id)); },
  scene(d) { if (run.i + +d >= 0) storyStep(+d); },
  quiz(id) { startQuiz(byId.get(id)); },
  answer, quiznext: quizNext,
  tone(id) { choose('tone', id); },
  vol(id) { choose('vol', id); },
  hint() { game.hint(); },
  step(d) { game.step(+d); },
  sound() {
    state.settings.sound = !state.settings.sound; setSound(state.settings); save();
    if (run) $('.pbar [data-act=sound]').innerHTML = icon(state.settings.sound ? 'sound' : 'mute');
    else { const y = view.scrollTop; render(); view.scrollTop = y; }
  },
  reset() { openSheet(`<h2>Lernstand löschen?</h2><p>Alle gelernten Varianten und deine Serie sind dann weg.</p><button class="btn red big" ${act('wipe')}>Ja, löschen</button><button class="btn grey big" ${act('closeSheet')}>Abbrechen</button>`); $('.look', sheet).remove(); },
  wipe() { state = T.emptyState(); recent.length = 0; save(); setSound(state.settings); closeSheet(); render(); },
  closeSheet, look() { sheet.classList.add('peek'); sheet.addEventListener('pointerdown', () => sheet.classList.remove('peek'), { once: true }); },
};
/** Klang wählen und gleich vorspielen: ein Zug, dann ein Schlagen. */
function choose(key, id) {
  state.settings[key] = id; save(); setSound(state.settings);
  const y = view.scrollTop; render(); view.scrollTop = y;
  sound('move'); setTimeout(() => sound('capture'), 420);
}
const findLine = (id) => openings.map((o) => o.lineById.get(id)).find(Boolean);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  actions[b.dataset.act]?.(b.dataset.arg);
});
document.addEventListener('pointerdown', unlock, { capture: true });
document.addEventListener('pointerup', unlock, { capture: true });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (!document.hidden && !run) render(); });
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!run) location.reload(); }); // neue Version sofort zeigen, aber nie mitten in der Runde
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
navigator.storage?.persist?.().catch(() => {});
render();
