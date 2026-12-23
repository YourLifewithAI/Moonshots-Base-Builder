// Screenshots of the territory MOCK-UP (r2-moon-map.html), drawn in Chrome from the game's own data files.
//   node r2-moon-shot.mjs            # all of them
//   node r2-moon-shot.mjs desk       # one: desk, tall, tall-far, tall-pole, wide
import { boot, HERE, REPO } from './lib.mjs';
import { mkdirSync } from 'node:fs';

const SHOTS = HERE + '/shots';
mkdirSync(SHOTS, { recursive: true });
const PAGE = HERE.slice(REPO.length + 1) + '/r2-moon-map.html';
const ALL = {
  desk: { w: 1600, h: 900, dsf: 1, q: 'view=desk', out: 'r2-moon-desktop.png' },
  tall: { w: 390, h: 844, dsf: 2, q: 'view=tall', out: 'r2-moon-phone-near.png' },
  'tall-far': { w: 390, h: 844, dsf: 2, q: 'view=tall&side=far&sel=moscow', out: 'r2-moon-phone-far.png' },
  'tall-pole': { w: 390, h: 844, dsf: 2, q: 'view=tall&side=pole&sel=shoemaker', out: 'r2-moon-phone-pole.png' },
  wide: { w: 844, h: 390, dsf: 2, q: 'view=wide', out: 'r2-moon-phone-wide.png' },
};
const pick = process.argv[2] ? process.argv.slice(2) : Object.keys(ALL);

for (const id of pick) {
  const s = ALL[id];
  const h = await boot({ port: 5303, width: s.w, height: s.h, dsf: s.dsf });
  try {
    const t0 = Date.now();
    h.page.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
    await h.page.goto(`${h.base}${PAGE}?${s.q}`, { waitUntil: 'commit' });
    await h.page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 280_000 });
    await h.page.screenshot({ path: `${SHOTS}/${s.out}` });
    const info = await h.page.evaluate(() => ({ mock: window.__mock, missing: window.__missing }));
    console.log(id, s.out, `${Math.round((Date.now() - t0) / 1000)}s`, 'no label:', JSON.stringify(info.missing));
    if (id === 'desk') console.log(JSON.stringify(info.mock));
    if (h.errors.length) console.log('errors', JSON.stringify(h.errors.slice(0, 8)));
  } finally { await h.close(); }
}
