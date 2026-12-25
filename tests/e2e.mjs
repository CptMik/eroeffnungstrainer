// Spielt die App im Browser durch. Aufruf: npm run e2e  (braucht Playwright)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { buildBook } from '../js/book.js';
import { STORIES } from '../data/stories.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const { openings } = buildBook();
const lineOf = (id) => openings.flatMap((o) => o.lines).find((l) => l.id === id);
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const root = new URL('../', import.meta.url);
const server = createServer(async (q, r) => {
  const f = q.url.split('?')[0].slice(1) || 'index.html';
  try { const d = await readFile(new URL(f, root)); r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'text/plain' }); r.end(d); } catch { r.writeHead(404); r.end(); }
}).listen(0);
await new Promise((r) => server.on('listening', r));
const URL_ = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const errors = [];
async function open({ w = 402, h = 874, fast = true, sw = 'block', seed, iphone } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, ...(iphone && { userAgent: 'Mozilla/5.0 (iPhone)', screen: { width: w, height: iphone.screen } }), hasTouch: true, isMobile: true, serviceWorkers: sw });
  if (fast) await c.addInitScript(() => { const s = window.setTimeout; window.setTimeout = (f, ms, ...a) => s(f, ms / 25, ...a); });
  if (seed) await c.addInitScript((v) => { if (!localStorage.length) localStorage.setItem('eroeffnungstrainer.v1', v); }, JSON.stringify(seed));
  if (iphone) await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const p = await c.newPage();
  if (iphone) await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: iphone.top, bottom: 34 } });
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(URL_); await p.waitForSelector('#tabs button');
  return p;
}
const act = (p, a, arg) => p.evaluate(([a, arg]) => document.querySelector(`[data-act="${a}"]${arg === undefined ? '' : `[data-arg="${arg}"]`}`).click(), [a, arg]);
async function xy(p, sq, flip) {
  const b = await p.locator('#board').boundingBox(), s = b.width / 8; let x = 'abcdefgh'.indexOf(sq[0]), y = 8 - +sq[1]; if (flip) { x = 7 - x; y = 7 - y; }
  return [b.x + (x + 0.5) * s, b.y + (y + 0.5) * s];
}
const tap = async (p, sq, flip) => p.touchscreen.tap(...await xy(p, sq, flip));
async function ready(p) { await p.evaluate(() => document.querySelector('[data-act=begin]')?.click()); await p.waitForFunction(() => document.querySelector('#view').dataset.status === 'play' || !document.querySelector('#sheet').hidden); return p.evaluate(() => document.querySelector('#sheet').hidden); }
const cur = (p) => p.evaluate(() => ({ ...document.querySelector('#view').dataset }));
const shown = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#board .piece')].map((n) => { const m = n.style.transform.match(/(-?\d+)%, ?(-?\d+)%/); return [`${m[1] / 100},${m[2] / 100}`, n.dataset.p]; })));
function expected(fen, flip) { const o = {}; fen.split(' ')[0].split('/').forEach((r, y) => { let x = 0; for (const c of r) if (/\d/.test(c)) x += +c; else { o[flip ? `${7 - x},${7 - y}` : `${x},${y}`] = (c === c.toLowerCase() ? 'b' : 'w') + c.toLowerCase(); x++; } }); return o; }
async function move(p) {
  const d = await cur(p), l = lineOf(d.line), ply = l.plies[+d.ply], flip = l.color === 'b';
  assert.deepEqual(await shown(p), expected(ply.before, flip), `${l.id} Zug ${d.ply}: Brett falsch`);
  await tap(p, ply.from, flip); await tap(p, ply.to, flip);
  await p.waitForFunction((n) => +document.querySelector('#view').dataset.ply > n || !document.querySelector('#sheet').hidden, +d.ply);
}
async function playOut(p) { while (await ready(p)) await move(p); }

const tests = {
  ...Object.fromEntries(openings.map((o) => [`Alle Varianten durchspielen: ${o.name}`, async () => {
    const half = Math.ceil(o.lines.length / 2);
    await Promise.all([o.lines.slice(0, half), o.lines.slice(half)].map(async (ls) => {
      const p = await open();
      for (const l of ls) {
        await act(p, 'tab', o.id); await act(p, 'learn', l.id);
        await playOut(p); assert.match(await p.innerText('#sheet'), /Gesehen/);
        await act(p, 'recall'); await playOut(p);
        const t = await p.innerText('#sheet'); assert.match(t, /Fehlerfrei/, l.id); assert.match(t, /100 %/, l.id);
        await act(p, 'quit');
      }
      assert.match(await p.innerText('.opbox'), new RegExp(`${ls.length} von ${o.lines.length} gelernt`));
      await p.context().close();
    }));
  }])),
  'Fehler, Tipp und zweiter Fehlversuch': async () => {
    const p = await open(); await act(p, 'tab', 'caro'); await act(p, 'learn', 'k1'); await playOut(p); await act(p, 'recall'); await ready(p);
    await tap(p, 'a7', true); await tap(p, 'a5', true);
    await p.waitForFunction(() => /Ungenau|Fehler|Patzer|spielbar/.test(document.querySelector('.bubble').innerText)); await ready(p);
    await p.waitForFunction(() => /noch einmal/.test(document.querySelector('.bubble').innerText));
    assert.deepEqual(await shown(p), expected(lineOf('k1').plies[1].before, true));
    await tap(p, 'g8', true); await tap(p, 'f6', true);
    await p.waitForFunction(() => /Der Zug ist c6/.test(document.querySelector('.bubble').innerText)); await ready(p);
    assert.equal(await p.locator('.arrows path').count(), 1);
    await move(p); await ready(p);
    await act(p, 'hint'); assert.equal(await p.locator('.hint').count(), 1);
    await act(p, 'hint'); assert.equal(await p.locator('.arrows path').count(), 1);
    await playOut(p);
    const t = await p.innerText('#sheet'); assert.match(t, /Merke dir/); assert.match(t, /80 %/);
    await act(p, 'quit'); await act(p, 'tab', 'stats'); assert.match(await p.innerText('#view'), /1\.\.c6|1\...c6/);
    // Schwachstellen-Trainer
    await act(p, 'drill'); await playOut(p); assert.match(await p.innerText('#sheet'), /2 von 2 richtig/);
    // Lernstand überlebt einen Neustart
    await p.reload(); await p.waitForSelector('#tabs button'); await act(p, 'tab', 'caro'); assert.match(await p.innerText('.opbox'), /1 von 24 gelernt/);
    await p.context().close();
  },
  'Ziehen, falsches Loslassen, Blättern': async () => {
    const p = await open({ fast: false }); await act(p, 'tab', 'chigorin'); await act(p, 'learn', 'j1'); await ready(p);
    const cdp = await p.context().newCDPSession(p);
    const drag = async (a, b) => {
      const [x1, y1] = await xy(p, a), [x2, y2] = await xy(p, b), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await T('touchStart', x1, y1); for (let i = 1; i <= 6; i++) await T('touchMove', x1 + (x2 - x1) * i / 6, y1 + (y2 - y1) * i / 6);
      await T('touchEnd');
    };
    await drag('d2', 'd6'); await p.waitForTimeout(250);
    assert.deepEqual(await shown(p), expected(lineOf('j1').plies[0].before)); assert.equal((await cur(p)).ply, '0');
    await drag('d2', 'd4'); await p.waitForFunction(() => document.querySelector('#view').dataset.ply === '2'); await ready(p);
    await act(p, 'step', '-1'); await act(p, 'step', '-1'); assert.deepEqual(await shown(p), expected(lineOf('j1').plies[0].before));
    await tap(p, 'e2'); assert.equal(await p.locator('.dot').count(), 0, 'beim Blättern darf man nicht ziehen');
    await act(p, 'step', '1'); await act(p, 'step', '1'); assert.deepEqual(await shown(p), expected(lineOf('j1').plies[2].before));
    await p.waitForTimeout(250); await move(p); await p.context().close();
  },
  'Zufall: Gegner spielt wirklich verschieden': async () => {
    const p = await open(), seen = [], replies = new Set(); await act(p, 'tab', 'caro'); await act(p, 'random', 'caro');
    for (let i = 0; i < 12; i++) {
      await ready(p); const d = await cur(p); seen.push(d.line); replies.add(lineOf(d.line).plies.filter((x) => !x.mine).slice(1, 3).map((x) => x.san).join(' '));
      await playOut(p); await act(p, 'next');
    }
    for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
    assert.ok(new Set(seen).size >= 6, seen.join()); assert.ok(replies.size >= 4, [...replies].join('|')); await p.context().close();
  },
  'Abbrechen mitten im Zug hinterlässt nichts': async () => {
    const p = await open(); for (let i = 0; i < 6; i++) { await act(p, 'go'); if (i % 2) { await ready(p); await move(p); } await act(p, 'quit'); }
    await p.waitForTimeout(200); assert.equal(await p.locator('#sheet').isVisible(), false); assert.ok(await p.locator('.hero').isVisible()); await p.context().close();
  },
  'Passt auf kleine und große iPhones': async () => {
    for (const [w, h] of [[375, 667], [390, 664], [402, 781], [402, 874], [440, 956]]) {
      const p = await open({ w, h });
      for (const t of ['home', 'caro', 'chigorin', 'stats']) { await act(p, 'tab', t); assert.ok(await p.evaluate(() => document.querySelector('#view').scrollWidth <= innerWidth), `${t} ${w}`); }
      await act(p, 'tab', 'caro'); await act(p, 'learn', 'k6');
      while (await ready(p)) {
        const m = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), b = document.querySelector('.bubble'); return { tools: r('.tools').bottom, board: r('#board'), coach: r('.coach').bottom, opp: r('.player.opp').top, cut: b.scrollHeight - b.clientHeight, over: document.querySelector('#view').scrollHeight - innerHeight }; });
        assert.ok(m.tools <= h + 1 && m.over <= 1, `${w}x${h}: ragt unten raus`); assert.ok(m.board.width >= Math.min(w, 340), `${w}x${h}: Brett ${m.board.width}`);
        assert.ok(m.cut <= 2 || h < 700, `${w}x${h}: Text abgeschnitten ${m.cut}`); await move(p);
      }
      await p.context().close();
    }
  },
  // iOS zeigt nichts unterhalb von innerHeight. Alles muss darin liegen, in beiden Arten der Statusleiste.
  ...Object.fromEntries([['iPhone 18, alt installiert', 402, 812, 874, 62], ['iPhone 18, neu installiert', 402, 812, 874, 0], ['iPhone mini, alt installiert', 375, 762, 812, 50]].map(([name, w, h, full, top]) => [`${name}: Knöpfe sichtbar, jeder Text ganz lesbar`, async () => {
    const all = openings.flatMap((o) => o.lines);
    await Promise.all([0, 1].map(async (k) => {
      const p = await open({ w, h, iphone: { screen: full, top } }), cut = [];
      const inside = async (sel) => { const v = await p.evaluate((s) => [...document.querySelectorAll(s)].map((n) => n.getBoundingClientRect().bottom), sel); assert.ok(v.length && v.every((y) => y <= h + 0.5), `${sel} ragt raus: ${v} > ${h}`); return h - Math.max(...v); };
      await inside('#tabs, #tabs span');
      for (const l of all.filter((_, i) => i % 2 === k)) {
        for (const a of ['show', 'recall']) {
          if (a === 'show') { await act(p, 'tab', l.opening); await act(p, 'learn', l.id); } else await act(p, 'recall');
          while (await ready(p)) {
            const m = await p.evaluate(() => { const b = document.querySelector('.bubble'); return [b.scrollHeight - b.clientHeight, b.innerText]; }); if (m[0] > 1) cut.push(m.join(' '));
            await move(p);
          }
        }
        await p.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished.catch(() => {})))); await inside('#sheet .btn'); await act(p, 'quit');
      }
      assert.deepEqual(cut, []);
      await act(p, 'tab', 'caro'); await act(p, 'repeat'); await ready(p);
      const d = await inside('.tools, .tools span'); assert.ok(d <= 1); await inside('.tools span');
      await p.context().close();
    }));
  }])),
  'Geschichte, Plan-Quiz, Merkbild und Klang': async () => {
    for (const [w, h, screen, top] of [[402, 874, 874, 62], [375, 762, 812, 50]]) {
      const p = await open({ w, h, iphone: { screen, top } });
      const fits = async (what) => { await p.waitForTimeout(30); const m = await p.evaluate(() => { const b = document.querySelector('.bubble'); return [b.scrollHeight - b.clientHeight, document.querySelector('.foot').getBoundingClientRect().bottom]; }); assert.ok(m[0] <= 1, `${what} (${w}): Text abgeschnitten ${m[0]}`); assert.ok(m[1] <= h + 0.5, `${what}: Knöpfe ${m[1]} > ${h}`); };
      for (const o of openings) {
        const S = STORIES[o.id]; await act(p, 'tab', 'home'); await act(p, 'story', o.id);
        for (const [i, s] of S.scenes.entries()) {
          await p.waitForFunction(([i, n]) => +document.querySelector('#view').dataset.scene === i && document.querySelectorAll('.arrows path').length === n, [i, s.arrows?.length || 0]);
          await p.waitForTimeout(60); await fits(s.title);
          const P = o.lineById.get(s.line).plies; await p.waitForFunction((n) => document.querySelectorAll('#board .piece').length === n, (s.ply ? P[s.ply - 1].after : P[0].before).split(' ')[0].replace(/[^a-z]/gi, '').length);
          if (i === 3) { await act(p, 'scene', '-1'); await act(p, 'scene', '1'); }
          await act(p, 'scene', '1');
        }
        assert.match(await p.innerText('#sheet'), /Woher kommt der Name/); await act(p, 'quiz');
        for (let i = 0; i < 6; i++) {
          const id = await p.evaluate(() => document.querySelector('#view').dataset.quiz); await fits(id);
          await p.evaluate(([id, good]) => [...document.querySelectorAll('.answers button')].find((b) => (b.dataset.arg === id) === good).click(), [id, i > 0]);
          await fits(id + ' Antwort'); assert.match(await p.innerText('.bubble'), i ? /Richtig/ : /Unser Plan beginnt/); await act(p, 'quiznext');
        }
        assert.match(await p.innerText('#sheet'), /5 von 6/); await act(p, 'quit');
      }
      assert.equal(await p.locator('[data-act=story]').count(), 0, 'gesehene Geschichte bleibt auf der Startseite');
      // Merkbild erscheint nur beim ersten Lernen eines Kapitels; schnelles Abbrechen stört nichts
      await act(p, 'tab', 'caro'); await act(p, 'learn', 'k1'); assert.match(await p.innerText('#sheet'), /Falltür/); await playOut(p); await act(p, 'quit');
      await act(p, 'learn', 'k2'); assert.ok(!await p.isVisible('[data-act=begin]')); await act(p, 'quit');
      await act(p, 'story', 'caro'); await act(p, 'scene', '1'); await act(p, 'quit'); await p.waitForTimeout(100); assert.ok(await p.isVisible('.opbox'));
      await act(p, 'tab', 'stats'); await act(p, 'tone', 'dunkel'); await act(p, 'vol', 'leise'); await p.reload(); await p.waitForSelector('#tabs button'); await act(p, 'tab', 'stats');
      assert.deepEqual(await p.locator('.seg.three [aria-pressed=true]').allInnerTexts(), ['Holz dunkel', 'Leise']);
      await p.context().close();
    }
  },
  'Alter Lernstand bleibt nach dem Update erhalten': async () => {
    const p = await open({ seed: { v: 1, pos: {}, lines: { k1: { runs: 1, learned: true } }, days: {}, lastOpening: 'caro', settings: { sound: true, pool: {} } } });
    await act(p, 'tab', 'caro'); assert.match(await p.innerText('.opbox'), /1 von 24 gelernt/); await act(p, 'quiz', 'caro'); await act(p, 'quit');
    await act(p, 'tab', 'stats'); assert.equal(await p.locator('.seg.three [aria-pressed=true]').count(), 2); await p.context().close();
  },
  'Offline nach dem ersten Start': async () => {
    const p = await open({ sw: 'allow' }); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
    await p.context().setOffline(true); await p.reload(); await p.waitForSelector('.hero'); await act(p, 'go'); await ready(p); await move(p);
    assert.ok(await p.evaluate(() => document.fonts.check('700 16px Montserrat'))); await p.context().close();
  },
};
const only = process.argv[2]; let bad = 0; const list = Object.entries(tests).filter(([n]) => !only || n.includes(only));
await Promise.all([0, 1, 2].map(async (k) => { for (let i = k; i < list.length; i += 3) { const [n, f] = list[i], t = Date.now(); try { await f(); console.log('✔', n, `${Date.now() - t} ms`); } catch (e) { bad++; console.log('✖', n, '\n  ', String(e.stack).split('\n').slice(0, 8).join('\n   ')); } } }));
if (errors.length) { bad++; console.log('✖ Browser-Fehler', [...new Set(errors)]); }
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
