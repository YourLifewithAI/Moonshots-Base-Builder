// REAL screenshots of the screen as it is today (throwaway). node r2-ui-shots.mjs
import { writeFileSync } from 'node:fs';
import { boot, HERE } from './lib.mjs';
import { PORT, fresh, late, snap, coverage } from './r2-ui-common.mjs';

const OUT = `${HERE}/shots`;
const facts = {};
const h = await boot({ port: PORT });
h.page.setDefaultNavigationTimeout(150_000);

const HUD_PANELS = ['#ui-root .panel', '#ui-root .btn', '#ui-root .bld-btn', '#ui-root .tbtn'];
const read = async (hh, label) => {
  facts[label] = {
    strip: await coverage(hh, ['#resource-strip .chip']),
    stripAndSwarm: await coverage(hh, ['#resource-strip .chip', '#swarm-meter']),
    hud: await coverage(hh, HUD_PANELS),
    chips: await hh.page.evaluate(() => {
      const bar = document.querySelector('#touch-res');
      const vis = bar ? bar.getBoundingClientRect() : null;
      return [...document.querySelectorAll('#resource-strip .chip')].filter((c) => getComputedStyle(c).display !== 'none').map((c) => {
        const r = c.getBoundingClientRect();
        return { slot: c.dataset.slot, text: c.textContent, title: c.title, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top),
          fullyVisible: vis ? r.left >= vis.left - 1 && r.right <= vis.right + 1 : true };
      });
    }),
  };
};

try {
  // ── desktop 1600×900 ──
  await fresh(h);
  await read(h, 'deskFresh');
  await snap(h, `${OUT}/r2-ui-today-desk-fresh.png`);

  await late(h);
  await read(h, 'deskLate');
  facts.lateState = await h.page.evaluate(() => {
    const s = window.__game.getState();
    return { res: s.resources, rates: s.rates, caps: s.storageCaps, crew: s.crew, morale: s.morale, data: s.data, bots: s.bots, power: s.power, stored: s.powerStored, era: s.era, t: s.simTime };
  });
  await snap(h, `${OUT}/r2-ui-today-desk-late.png`);
  // what a click gives today
  await h.page.locator('#resource-strip .chip[data-key="parts"]').click();
  await h.frames(10);
  facts.panel = await coverage(h, ['#res-panel']);
  await snap(h, `${OUT}/r2-ui-today-desk-late-click.png`);

  // ── phone ──
  const browser = h.page.context().browser();
  for (const [name, w, hgt] of [['portrait', 390, 844], ['land', 844, 390]]) {
    for (const [kind, set] of [['fresh', fresh], ['late', late]]) {
      if (name === 'portrait' && kind === 'late') continue;
      const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      page.setDefaultNavigationTimeout(120_000);
      page.on('pageerror', (e) => h.errors.push('phone pageerror ' + String(e)));
      const p = {
        page, errors: h.errors, base: h.base,
        g: (fn, ...args) => page.evaluate(([f, a]) => window.__game[f](...a), [fn, args]),
        frames: (n = 8) => page.evaluate((k) => new Promise((done) => { const f = () => (--k <= 0 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n),
      };
      await set(p, true);
      await read(p, `${name}-${kind}`);
      if (name === 'portrait') await page.screenshot({ path: `${OUT}/r2-ui-today-phone-${name}-${kind}.png` });
      else await snap(p, `${OUT}/r2-ui-today-phone-${name}-${kind}.png`);
      await ctx.close();
    }
  }
  facts.errors = h.errors;
  writeFileSync(`${process.argv[2] || OUT}/r2-ui-today.json`, JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts, (k, v) => (Array.isArray(v) && k === "chips" ? v.map((c) => `${c.slot} ${c.text} ${c.w}x${c.h}@${c.top}${c.fullyVisible ? '' : ' OFF'}`) : v)));
} finally {
  await h.close();
}
