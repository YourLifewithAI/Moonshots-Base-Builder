// Prints the mock-up's rule facts: how many areas have a claimable place, and each area's neighbours.
import { boot, HERE, REPO } from './lib.mjs';
const h = await boot({ port: 5303, width: 844, height: 390 });
try {
  await h.page.goto(`${h.base}${HERE.slice(REPO.length + 1)}/r2-moon-map.html?view=wide`, { waitUntil: 'commit' });
  await h.page.waitForFunction(() => window.__mock, null, { timeout: 280_000 });
  console.log(await h.page.evaluate(async () => {
    const { PROSPECTS } = await import('/src/data/lunarMap.ts');
    const rows = Object.entries(window.__mock.state).map(([id, s]) => ({ id, claimable: s.prospects.filter((p) => !['heritage', 'anomaly'].includes(PROSPECTS[p].kind)).length, n: s.touches.length }));
    const c = (k) => rows.filter((r) => r.claimable === k).length;
    return JSON.stringify({ areas: rows.length, none: c(0), one: c(1), two: rows.filter((r) => r.claimable >= 2).length, minNeighbours: Math.min(...rows.map((r) => r.n)), maxNeighbours: Math.max(...rows.map((r) => r.n)), noneIds: rows.filter((r) => !r.claimable).map((r) => r.id) });
  }));
} finally { await h.close(); }
