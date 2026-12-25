// Eigenes Figuren-Set, als SVG gezeichnet (keine fremden Grafiken).
const BASE = '<rect x="23" y="77" width="54" height="12" rx="4.5"/>';
const SHAPES = {
  p: { body: `<circle cx="50" cy="35" r="14.5"/><rect x="34" y="47.500" width="32" height="7.500" rx="3.700"/><path d="M42 54C41.500 66 34 71 30 79H70C66 71 58.500 66 58 54Z"/><rect x="25" y="77" width="50" height="12" rx="4.500"/>`, lines: '' },
  r: { body: `<path d="M27 21.500Q27 19 29.500 19H37Q39.500 19 39.500 21.500V26H45V21.500Q45 19 47.500 19H52.500Q55 19 55 21.500V26H60.500V21.500Q60.500 19 63 19H70.500Q73 19 73 21.500V35Q73 38 70.500 39.800L65 44H35L29.500 39.800Q27 38 27 35Z"/><path d="M36 43H64L67.500 72H32.500Z"/><rect x="28" y="69" width="44" height="9" rx="3.500"/>${BASE}`, lines: 'M35 44.500H65' },
  b: { body: `<circle cx="50" cy="16.500" r="5.500"/><path d="M50 20C62 27 69 38 67.500 47C66.500 54 60 57.500 55 58.500H45C40 57.500 33.500 54 32.500 47C31 38 38 27 50 20Z"/><rect x="36" y="56.500" width="28" height="7.500" rx="3.700"/><path d="M43 63C42.500 70 36 73 30 79H70C64 73 57.500 70 57 63Z"/>${BASE}`, lines: 'M57 29L49 42' },
  n: { body: `<path d="M31 79C31 66 44 62 46.500 52.500C41 57.500 36 57 32.500 60.500C29 64.500 23.500 64.500 20.500 60C17.500 55.500 20 51.500 23 47.500C26.500 42.500 27 37 31 31C33.500 27 37 24.500 40 22.500L40.500 13.500Q41 11 43 12.700L51 19C68 23 76.500 38 76 56C75.800 65 74 72 72 79Z"/>${BASE}`, lines: 'M57 27.500C66 34 69 45 67.500 58', dots: [[38.500, 36.500, 2.900], [25, 55.500, 1.700]] },
  q: { body: `<circle cx="15.500" cy="32" r="5"/><circle cx="32" cy="22" r="5"/><circle cx="50" cy="17.500" r="5.300"/><circle cx="68" cy="22" r="5"/><circle cx="84.500" cy="32" r="5"/><path d="M28 63L15.500 34L32.500 47.500L32.500 24L44.500 44L50 20L55.500 44L67.500 24L67.500 47.500L84.500 34L72 63Z"/><path d="M27 61H73C71 67 69 72 71 79H29C31 72 29 67 27 61Z"/>${BASE}`, lines: 'M29 65.500H71' },
  k: { body: `<path d="M46 9.500Q46 7.500 48 7.500H52Q54 7.500 54 9.500V13.500H58.500Q60.500 13.500 60.500 15.500V18.500Q60.500 20.500 58.500 20.500H54V32H46V20.500H41.500Q39.500 20.500 39.500 18.500V15.500Q39.500 13.500 41.500 13.500H46Z"/><path d="M50 37C44 28 21 28 20.500 43.500C20.300 51 27 56 29 64H71C73 56 79.700 51 79.500 43.500C79 28 56 28 50 37Z"/><path d="M28 62H72C70 68 69 73 71 79H29C31 73 30 68 28 62Z"/>${BASE}`, lines: 'M29.500 66H70.500M50 38V60' },
};
const TONE = {
  w: { fill: '#fafafa', shade: '#c9c5bf', line: '#b3aea6', edge: '#77726a', eye: '#6b665f' },
  b: { fill: '#605c58', shade: '#403d39', line: '#89847d', edge: '#2b2926', eye: '#e8e6e2' },
};
let uid = 0;
export function pieceSVG(type, color) {
  const s = SHAPES[type], t = TONE[color], id = `c${uid++}`;
  const dots = (s.dots || []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${t.eye}"/>`).join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}">${s.body}</clipPath></defs>`
    + `<g fill="${t.edge}" stroke="${t.edge}" stroke-width="4.500" stroke-linejoin="round">${s.body}</g>`
    + `<g fill="${t.fill}">${s.body}</g>`
    + `<g clip-path="url(#${id})"><path d="M62 0C64 30 60 58 66 76Q50 82 20 82V100H100V0Z" fill="${t.shade}"/></g>`
    + (s.lines ? `<path d="${s.lines}" fill="none" stroke="${t.line}" stroke-width="3" stroke-linecap="round"/>` : '')
    + `${dots}</svg>`;
}
