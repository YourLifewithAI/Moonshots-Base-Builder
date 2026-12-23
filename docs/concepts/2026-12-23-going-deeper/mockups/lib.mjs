// Shared harness for concept pictures: vite on the repo (nothing written under src/),
// system Chrome headless with the GPU, and the real game driven through ?debug.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const HERE = dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
export const REPO = resolve(HERE, '../../../..').replace(/\\/g, '/');
const require = createRequire(REPO + '/package.json');
const { chromium } = require('@playwright/test');
const { createServer } = await import(pathToFileURL(REPO + '/node_modules/vite/dist/node/index.js').href);

export async function boot({ port = 5199, width = 1600, height = 900, dsf = 1 } = {}) {
  const server = await createServer({
    root: REPO, configFile: REPO + '/vite.config.ts', logLevel: 'error',
    server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [REPO, HERE] } },
  });
  await server.listen();
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dsf });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ' ' + m.text()); });
  const base = `http://127.0.0.1:${port}/`;
  return {
    page, errors, base,
    g: (fn, ...args) => page.evaluate(([f, a]) => window.__game[f](...a), [fn, args]),
    frames: (n = 8) => page.evaluate((k) => new Promise((done) => {
      const f = () => (--k <= 0 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f);
    }), n),
    close: async () => { await browser.close(); await server.close(); },
  };
}

export async function openGame(h, query = 'debug&nolock&seed=42&site=mare&exp=robotic') {
  await h.page.goto(`${h.base}?${query}`);
  await h.page.waitForFunction(() => window.__game !== undefined && window.__game.getState() !== null, null, { timeout: 60_000 });
  await h.page.evaluate(() => { window.__game.setPaused(true); window.__game.advanceGameSeconds(0); });
}

/** The seed-42 base of tests/look.spec.ts (the "cel budget" one), plus roads and a mid-morning clock. */
export async function buildBase(h) {
  return h.page.evaluate(async () => {
    const T = await import('/src/data/techs.ts');
    const g = window.__game;
    g.openRoads(true);
    const taken = new Set();
    for (const t of T.TECH_ORDER) {
      const d = T.TECHS[t];
      if (d.track || d.band) continue;
      if (d.exclusive) { if (taken.has(d.exclusive)) continue; taken.add(d.exclusive); }
      if (d.expeditions && !d.expeditions.includes('robotic')) continue;
      g.completeTech(t);
    }
    g.grantResources({ metals: 60000, parts: 20000, silicon: 20000, chips: 10000, regolith: 20000, foils: 500, water: 5000, food: 5000, oxygen: 5000 });
    const list = [['solar', 4], ['battery', 2], ['smelter', 1], ['refinery', 1], ['storageYard', 1], ['habitat', 2], ['lab', 1],
      ['relayMast', 1], ['dataCenter', 1], ['partsFab', 1], ['hydroponics', 1], ['massDriver', 1], ['reactor', 1], ['foilFactory', 1], ['roboticsBay', 1], ['recDome', 1]];
    const placed = {};
    const place = (type) => {
      for (let r = 4; r < 40; r++) for (let dx = -r; dx <= r; dx += 2) {
        for (const [x, z] of [[127 + dx, 127 - r], [127 + dx, 127 + r], [127 - r, 127 + dx], [127 + r, 127 + dx]]) if (g.placeBuilding(type, x, z)) { placed[type] = (placed[type] || 0) + 1; return; }
      }
    };
    for (const [t, n] of list) for (let i = 0; i < n; i++) place(t);
    g.finishConstruction();
    g.grantPower(500000);
    g.advanceGameSeconds(140 - g.getState().simTime);
    g.grantPower(500000);
    g.advanceGameSeconds(1);
    return placed;
  });
}

export async function hideUi(h) {
  await h.page.addStyleTag({ content: '#ui-root { visibility: hidden !important; }' });
}

/** Camera: distance m, pitch deg, azimuth rad, target on the ground at (x, z) with optional y. */
export async function view(h, { x, z, y = 0, d = 170, pitch = 32, az = null }) {
  await h.page.evaluate(([v]) => {
    const g = window.__game;
    const c = g.getCamera();
    const a = v.az ?? c.azimuth;
    const p = v.pitch * Math.PI / 180;
    g.setView({ x: v.x + Math.cos(a) * Math.cos(p) * v.d, y: v.y + Math.sin(p) * v.d, z: v.z + Math.sin(a) * Math.cos(p) * v.d }, { x: v.x, y: v.y, z: v.z });
  }, [{ x, z, y, d, pitch, az }]);
}
