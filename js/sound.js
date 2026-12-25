// Klänge wie Holz auf Holz, live berechnet. Keine Audiodateien nötig.
// Holz klingt tief und stirbt in wenigen Hundertstelsekunden ab. Metall klingt hoch und lange nach.
export const TONES = {
  hell: { name: 'Holz hell', f: 430, body: 190, cut: 1900, modes: [[1, 1, 0.034], [1.83, 0.32, 0.02], [2.71, 0.12, 0.012]], thump: 0.55, tap: 0.3 },
  dunkel: { name: 'Holz dunkel', f: 290, body: 140, cut: 1200, modes: [[1, 1, 0.045], [1.71, 0.35, 0.026], [2.62, 0.1, 0.014]], thump: 0.75, tap: 0.22 },
  filz: { name: 'Filz', f: 215, body: 120, cut: 620, modes: [[1, 1, 0.04], [1.6, 0.2, 0.022]], thump: 0.9, tap: 0.1 },
};
export const VOLUMES = { leise: 0.16, mittel: 0.32, laut: 0.62 };
let ctx = null, on = true, tone = 'hell', vol = 'mittel';
export function setSound(s) { on = s.sound; tone = TONES[s.tone] ? s.tone : 'hell'; vol = VOLUMES[s.vol] ? s.vol : 'mittel'; }
export function unlock() {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch { /* kein Ton */ }
}
function ping(c, out, t, f, amp, decay) {
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.012);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.0015); g.gain.setTargetAtTime(0, t + 0.0015, decay / 2.2);
  o.connect(g).connect(out); o.start(t); o.stop(t + decay * 5);
}
/** Ein Stein setzt auf: Eigentöne des Holzes, dumpfer Tisch darunter, winziges Aufsetzgeräusch. */
function knock(c, out, w, t, pitch = 1, amp = 1) {
  const p = pitch * (0.97 + Math.random() * 0.06); // jeder Zug klingt minimal anders, wie echt
  for (const [ratio, a, d] of w.modes) ping(c, out, t, w.f * ratio * p, a * amp * 0.55, d);
  ping(c, out, t, w.body * p, w.thump * amp * 0.55, 0.05);
  const n = Math.floor(c.sampleRate * 0.012), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = w.tap * amp; s.connect(g).connect(out); s.start(t);
}
export function render(c, dest, kind, t, toneId, volume) {
  const w = TONES[toneId], lp = c.createBiquadFilter(), out = c.createGain();
  lp.type = 'lowpass'; lp.frequency.value = w.cut; lp.Q.value = 0.5; out.gain.value = VOLUMES[volume];
  lp.connect(out).connect(dest);
  const k = (dt, pitch, amp) => knock(c, lp, w, t + dt, pitch, amp);
  if (kind === 'move') k(0, 1, 1);
  else if (kind === 'capture') { k(0, 1.28, 0.75); k(0.055, 0.92, 1.05); }
  else if (kind === 'castle') { k(0, 1, 0.95); k(0.11, 0.9, 0.95); }
  else if (kind === 'check') { k(0, 1, 1); k(0.09, 1.35, 0.7); }
  else if (kind === 'wrong') { k(0, 0.8, 0.8); k(0.13, 0.62, 0.9); }
  else if (kind === 'done') [1, 1.26, 1.5, 2].forEach((r, i) => ping(c, lp, t + i * 0.1, 392 * r, 0.42, 0.16)); // wie ein Marimba
}
export function play(kind) {
  if (!on || !ctx || ctx.state !== 'running') return;
  render(ctx, ctx.destination, kind, ctx.currentTime + 0.002, tone, vol);
}
export const soundFor = (san) => (/[+#]/.test(san) ? 'check' : san.startsWith('O-O') ? 'castle' : san.includes('x') ? 'capture' : 'move');
