// Kurze Holz-Klicks, live erzeugt. Keine Audiodateien nötig.
let ctx = null, on = true;
export const setSound = (v) => { on = v; };
export function unlock() {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch { /* kein Ton */ }
}
function knock(t, freq, vol, len = 0.07) {
  const n = Math.floor(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.13));
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.6; g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination); src.start(t);
}
function tone(t, freq, vol, len, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
export function play(kind) {
  if (!on || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (kind === 'move') knock(t, 900, 1.6);
  else if (kind === 'capture') { knock(t, 1500, 1.7, 0.05); knock(t + 0.035, 700, 1.5); }
  else if (kind === 'castle') { knock(t, 900, 1.5); knock(t + 0.09, 800, 1.5); }
  else if (kind === 'check') { knock(t, 1200, 1.6); tone(t, 660, 0.07, 0.14, 'triangle'); }
  else if (kind === 'wrong') { tone(t, 220, 0.11, 0.18, 'triangle'); tone(t + 0.09, 165, 0.11, 0.24, 'triangle'); }
  else if (kind === 'done') [523, 659, 784].forEach((f, i) => tone(t + i * 0.09, f, 0.08, 0.32));
}
export const soundFor = (san) => (/[+#]/.test(san) ? 'check' : san.startsWith('O-O') ? 'castle' : san.includes('x') ? 'capture' : 'move');
