// Tuning only: the bare Moon surface of r2-moon-map (no territory).
import { boot, HERE, REPO } from './lib.mjs';
const h = await boot({ port: 5303, width: 1600, height: 900 });
try {
  const t0 = Date.now();
  await h.page.goto(`${h.base}${HERE.slice(REPO.length + 1)}/r2-moon-map.html?view=desk&plain`, { waitUntil: 'commit' });
  await h.page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 280_000 });
  console.log('drawn in', Math.round((Date.now() - t0) / 1000), 's');
} catch (e) { console.log(String(e).slice(0, 200)); }
await h.page.screenshot({ path: HERE + '/shots/r2-tune-plain.png' });
console.log(h.errors.slice(0, 5));
await h.close();
