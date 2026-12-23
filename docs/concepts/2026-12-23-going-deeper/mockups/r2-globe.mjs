// Pictures of the globe MOCK-UP (r2-globe.html), drawn in Chrome. Nothing under src/ is touched.
//   node r2-globe.mjs            # both: shots/r2-globe-near.png and shots/r2-globe-strip.png
//   node r2-globe.mjs near       # one of them
// Who holds which area is read from the flat mock-up (r2-moon-map.html), so the two always agree.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const REPO = resolve(HERE, '../../../..').replace(/\\/g, '/');
const require = createRequire(REPO + '/package.json');
const { chromium } = require('@playwright/test');
const { createServer } = await import(pathToFileURL(REPO + '/node_modules/vite/dist/node/index.js').href);

const PORT = 5321;
const SHOTS = HERE + '/shots';
const DIR = HERE.slice(REPO.length + 1);
mkdirSync(SHOTS, { recursive: true });

// its own cache folder and no pre-bundling, so no other running server's cache is touched
const server = await createServer({
  root: REPO, configFile: REPO + '/vite.config.ts', logLevel: 'error', cacheDir: resolve(tmpdir(), 'mbb-globe-vite'),
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { port: PORT, strictPort: true, host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [REPO] } },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const base = `http://127.0.0.1:${PORT}/${DIR}/`;

async function open(url, init) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ' ' + m.text().slice(0, 1500)); });
  if (init) await page.addInitScript(([k, v]) => { window[k] = v; }, init);
  await page.goto(url, { waitUntil: 'commit' });
  try {
    await page.waitForFunction(() => document.body?.dataset.ready === '1', null, { timeout: 240_000 });
  } catch (e) {
    console.log('errors', JSON.stringify(errors.slice(0, 8), null, 1));
    throw e;
  }
  return { page, errors };
}

try {
  const flat = await open(base + 'r2-moon-map.html?view=desk');
  const mock = await flat.page.evaluate(() => ({ state: window.__mock.state, held: window.__mock.held }));
  await flat.page.close();
  // tuning only: node r2-globe.mjs bare <out.png> "lat=..&lon=..&R=.."  (the paint alone)
  if (process.argv[2] === 'bare') {
    const { page, errors } = await open(`${base}r2-globe.html?pic=near&bare&${process.argv[4] ?? ''}`, ['__flat', mock]);
    await page.screenshot({ path: process.argv[3] });
    if (errors.length) console.log('errors', JSON.stringify(errors.slice(0, 6), null, 1));
    await page.close();
  }
  const pick = process.argv[2] === 'bare' ? [] : process.argv[2] ? process.argv.slice(2) : ['near', 'strip'];
  for (const pic of pick) {
    const t0 = Date.now();
    const { page, errors } = await open(`${base}r2-globe.html?pic=${pic}`, ['__flat', mock]);
    await page.screenshot({ path: `${SHOTS}/r2-globe-${pic}.png` });
    console.log(pic, `${Math.round((Date.now() - t0) / 1000)}s`, JSON.stringify(await page.evaluate(() => window.__info)));
    if (errors.length) console.log('errors', JSON.stringify(errors.slice(0, 6), null, 1));
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
