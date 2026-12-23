// REAL screenshots of today's Lunar Map in a faction game with rivals (docs/20), for the territory mock-up.
// The game runs as it ships; only ?debug hooks move the clock and finish the player's survey techs.
//   node r2-map-today.mjs           # desktop 1600x900 (near and MOON views) + the real rival state as JSON
//   PHONE=1 node r2-map-today.mjs   # the same moment on a phone, sideways (844x390 touch) and upright (390x844)
import { boot, HERE } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

const PHONE = !!process.env.PHONE;
const DAYS = Number(process.env.DAYS ?? 16);
const SHOTS = HERE + '/shots';
mkdirSync(SHOTS, { recursive: true });

async function run(h, query) {
  await h.page.goto(`${h.base}?${query}`);
  await h.page.waitForFunction(() => window.__game !== undefined, null, { timeout: 60_000 });
  await h.page.evaluate(() => {
    const G = window.__game;
    G.selectFaction('robots', 'mare');
    G.setPaused(true);
    G.advanceGameSeconds(0);
  });
  // the player's own survey tiers (T1..T4), so the MOON view is open and every prospect shows
  await h.page.evaluate(() => {
    for (const t of ['prospectingRovers', 'orbitalProspector', 'farSideRelay', 'deepSounding']) window.__game.completeTech(t);
  });
  const t0 = Date.now();
  for (let d = 1; d <= DAYS; d++) {
    await h.page.evaluate(() => window.__game.advanceGameSeconds(720));
    if (d % 4 === 0) {
      const r = await h.page.evaluate(() => window.__game.getRivals().map((x) => [x.faction, x.era, x.outposts, x.launches]));
      console.log(`day ${d} (${Math.round((Date.now() - t0) / 1000)} s wall)`, JSON.stringify(r));
    }
  }
  // the player claims two outposts of their own (the debug shortcut: free, live, nearest)
  await h.page.evaluate(() => { window.__game.forceOutposts(2); window.__game.advanceGameSeconds(2); });
}

async function openMap(h, view) {
  if (!(await h.page.locator('#map-screen').isVisible())) await h.page.keyboard.press('KeyM');
  await h.page.locator('#map-screen').waitFor({ state: 'visible' });
  await h.page.evaluate((v) => window.__game.setMapView(v), view);
  await h.page.waitForFunction((v) => {
    const m = document.querySelector('#map-screen');
    return m && m.dataset.view === v && !m.dataset.tween && document.querySelectorAll('#map-layers .map-layer').length === 1;
  }, view, { timeout: 30_000 });
  await h.frames(20);
}

if (!PHONE) {
  const h = await boot({ port: 5303, width: 1600, height: 900 });
  try {
    await run(h, 'debug&nolock&seed=42');
    const state = await h.page.evaluate(() => ({
      moon: window.__game.getMoon(),
      rivals: window.__game.getRivals().map((r) => ({ faction: r.faction, siteId: r.siteId, era: r.era, outposts: r.outposts, launches: r.launches })),
      mine: window.__game.getState().survey.outposts.map((o) => o.id),
      day: window.__game.getMoon().clock / 720,
    }));
    writeFileSync(SHOTS + '/r2-today-state.json', JSON.stringify(state, null, 1));
    console.log('claims', JSON.stringify(state.moon.claims), 'day', state.day.toFixed(1));
    await openMap(h, 'moon');
    await h.page.screenshot({ path: SHOTS + '/r2-today-map-moon.png' });
    await openMap(h, 'near');
    await h.page.screenshot({ path: SHOTS + '/r2-today-map-near.png' });
    console.log('errors', JSON.stringify(h.errors.slice(0, 8)));
  } finally { await h.close(); }
} else {
  const h = await boot({ port: 5303, width: 844, height: 390, dsf: 2 });
  try {
    await run(h, 'debug&nolock&seed=42&touch');
    await openMap(h, 'moon');
    await h.page.screenshot({ path: SHOTS + '/r2-today-map-phone-wide.png' });
    await h.page.setViewportSize({ width: 390, height: 844 });
    await h.frames(20);
    await h.page.screenshot({ path: SHOTS + '/r2-today-map-phone-upright.png' });
    console.log('errors', JSON.stringify(h.errors.slice(0, 8)));
  } finally { await h.close(); }
}
