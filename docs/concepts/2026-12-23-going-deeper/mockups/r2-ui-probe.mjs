// Throwaway: what does the game's own water panel list in the staged late base?
import { boot } from './lib.mjs';
import { PORT, late } from './r2-ui-common.mjs';
const h = await boot({ port: PORT });
h.page.setDefaultNavigationTimeout(150_000);
try {
  await late(h);
  await h.page.click('#resource-strip .chip[data-key="water"]');
  await h.page.waitForTimeout(500);
  console.log(await h.page.evaluate(() => document.getElementById('res-panel')?.innerText.slice(0, 900)));
  console.log(await h.page.evaluate(() => {
    const s = window.__game.getState();
    const m = window.__game.getMods();
    return JSON.stringify({ smelters: s.buildings.filter((b) => b.defId === 'smelter' || b.type === 'smelter').length, water: s.rates.water, outMult: m.outputMult?.smelter ?? null });
  }));
} finally {
  await h.close();
}
