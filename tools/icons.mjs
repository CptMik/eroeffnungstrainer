// Zeichnet die App-Icons aus den eigenen Figuren. Braucht Playwright.
import { createRequire } from 'node:module';
import { pieceSVG } from '../js/pieces.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage();
for (const s of [180, 192, 512]) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(`<body style="margin:0;height:100vh;background:conic-gradient(#739552 25%,#86a866 0 50%,#739552 0 75%,#86a866 0);display:grid;place-items:center"><div style="width:74vw;height:74vw;filter:drop-shadow(0 ${s / 60}px ${s / 40}px #0006)">${pieceSVG('n', 'w')}</div>`);
  await p.screenshot({ path: new URL(`../icons/icon-${s}.png`, import.meta.url).pathname });
}
await b.close();
