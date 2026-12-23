// MOCK-UP pictures: the proposed resource panel over the real game (throwaway).
//   node r2-ui-mock.mjs <folder for the measurements> [phone]   (phone: only the phone pictures)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { boot, HERE } from './lib.mjs';
import { PORT, fresh, late, snap, coverage } from './r2-ui-common.mjs';

const OUT = `${HERE}/shots`;
const PAGE = readFileSync(`${HERE}/r2-ui-mock.page.js`, 'utf8');
const CARD = 'parts';
const JSON_PATH = `${process.argv[2] || OUT}/r2-ui-mock.json`;
const PHONE_ONLY = process.argv[3] === 'phone';
const facts = PHONE_ONLY && existsSync(JSON_PATH) ? JSON.parse(readFileSync(JSON_PATH, 'utf8')) : {};
const h = await boot({ port: PORT });
h.page.setDefaultNavigationTimeout(150_000);

/** read the live state into the mock-up; dataRate was measured by the setup */
async function model(hh, dataRate) {
  await hh.page.addScriptTag({ content: PAGE });
  return hh.page.evaluate((r) => window.__r2.read(r), dataRate);
}
const run = (hh, fn, ...a) => hh.page.evaluate(([f, x]) => window.__r2[f](...x), [fn, a]);
async function shot(hh, name, selectors) {
  await hh.frames(8);
  facts[name] = { cover: await coverage(hh, selectors), clipped: await run(hh, 'clipped') };
  await snap(hh, `${OUT}/${name}.png`);
}

try {
  if (!PHONE_ONLY) {
    // ── desktop ──
    facts.freshModel = await model(h, await fresh(h));
    await run(h, 'desktop', 'open');
    await shot(h, 'r2-ui-mock-desk-fresh', ['#r2-res', '#r2-dep']);

    facts.lateModel = await model(h, await late(h));
    await run(h, 'desktop', 'open');
    await shot(h, 'r2-ui-mock-desk-late', ['#r2-res', '#r2-dep']);
    await run(h, 'desktop', 'folded');
    await shot(h, 'r2-ui-mock-desk-folded', ['#r2-fold', '#r2-dep']);
    facts.cardRows = await run(h, 'deskCard', CARD);
    await shot(h, 'r2-ui-mock-desk-card', ['#r2-res', '#r2-card']);
  }

  // ── phone, held sideways (the only way the game runs on a phone) ──
  const browser = h.page.context().browser();
  for (const [kind, set] of [['late', late], ['fresh', fresh]]) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.setDefaultNavigationTimeout(120_000);
    page.on('pageerror', (e) => h.errors.push('phone pageerror ' + String(e)));
    const p = {
      page,
      g: (fn, ...args) => page.evaluate(([f, a]) => window.__game[f](...a), [fn, args]),
      frames: (n = 8) => page.evaluate((k) => new Promise((done) => { const f = () => (--k <= 0 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n),
      base: h.base,
    };
    const m = await model(p, await set(p, true));
    if (kind === 'late') {
      facts.phoneModel = m;
      await run(p, 'phoneBar');
      await shot(p, 'r2-ui-mock-phone-bar', ['#r2-bar .cell', '#r2-bar .all']);
      await run(p, 'phoneSheet');
      await shot(p, 'r2-ui-mock-phone-all', ['#r2-sheet']);
      await run(p, 'phoneCard', 'water');
      await shot(p, 'r2-ui-mock-phone-card', ['#r2-sheet']);
    } else {
      await run(p, 'phoneSheet');
      await shot(p, 'r2-ui-mock-phone-fresh-all', ['#r2-sheet']);
    }
    await ctx.close();
  }
  facts.errors = h.errors;
  writeFileSync(JSON_PATH, JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts));
} finally {
  await h.close();
}
