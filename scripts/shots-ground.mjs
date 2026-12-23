/** Before/after pictures of the ground: one dug pit by day, by night and in safe mode.
 *  Point it at a dev server you already run:
 *    node scripts/shots-ground.mjs <url> <outDir> [site] [tonnes] [x] [z]
 *  Set CHROME to a browser binary where Playwright's own is not installed, and NOUI=1 to
 *  hide the screen's buttons and banners. */
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [url = 'http://127.0.0.1:5173', out = 'test-results/ground', site = 'mare', tonnes = '28000', x = '-60', z = '20'] = process.argv.slice(2);
const PREINSTALLED = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const exe = process.env.CHROME ?? (existsSync(PREINSTALLED) ? PREINSTALLED : undefined);
mkdirSync(out, { recursive: true });

const PIT = { x: Number(x), z: Number(z) };
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const errors = [];

for (const [mode, extra] of [['full', ''], ['safe', '&safe']]) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => errors.push(`${mode}: ${e}`));
  await page.goto(`${url}/?debug&nolock&seed=42&site=${site}&exp=robotic${extra}`);
  await page.waitForFunction(() => window.__game !== undefined, null, { timeout: 60_000 });
  const g = (method, ...args) => page.evaluate(([m, a]) => window.__game[m](...a), [method, args]);
  const frames = (n) => page.evaluate((k) => new Promise((done) => {
    const step = () => (k-- > 0 ? requestAnimationFrame(step) : done());
    step();
  }), n);

  await g('setPaused', true);
  await g('holdHazards', true);
  await g('grantResources', { metals: 20000, parts: 20000 });
  for (const id of ['deepCoring', 'deepSounding']) await g('completeTech', id);
  for (let i = 0; i < 100; i++) {
    await g('pitDig', PIT.x, PIT.z, Number(tonnes) / 100);
    if (i % 5 === 4) await g('advanceGameSeconds', 6);
  }

  // the clock: 8 game-minutes of day, then 4 of night
  const to = async (phase) => {
    const now = (await g('getState')).simTime % 720;
    for (let left = Math.round((phase - now + 720) % 720); left > 0; left -= 60) {
      await g('grantPower', 5000);
      await g('advanceGameSeconds', Math.min(60, left));
    }
  };

  // look at the biggest pit from the game's own angle
  const pits = (await g('getState')).pits;
  const big = pits.reduce((a, b) => (b.tonnes > a.tonnes ? b : a));
  const look = async () => {
    const a = (await g('getCamera')).azimuth, p = (32 * Math.PI) / 180, d = 100 + big.R * 3.2;
    await g('setView', { x: big.cx + Math.cos(a) * Math.cos(p) * d, y: Math.sin(p) * d, z: big.cz + Math.sin(a) * Math.cos(p) * d }, { x: big.cx, y: 0, z: big.cz });
  };

  const shot = async (name) => {
    await look();
    if (process.env.NOUI) await page.addStyleTag({ content: '#ui-root { display: none !important }' });
    await frames(30);
    await page.screenshot({ path: `${out}/${mode}-${name}.png` });
    const info = await g('getPitLook');
    console.log(`${out}/${mode}-${name}.png floor ${info.floorDrawn ?? info.palette.floor} benches ${info.levels} radius ${Math.round(big.R)}`);
  };
  await to(240);
  await shot('day');
  await to(600);
  await shot('night');
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
