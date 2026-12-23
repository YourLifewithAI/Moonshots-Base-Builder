// Shared bits for the r2 UI pictures (throwaway). The game states shot by
// r2-ui-shots.mjs and r2-ui-mock.mjs are set up here, so both show the same numbers.
import { openGame, buildBase } from './lib.mjs';

export const PORT = 5301;

/** Run the real sim 10 more game-seconds and return how fast research data grew (per game-second). */
async function measure(h) {
  const d0 = (await h.g('getState')).data;
  await h.g('advanceGameSeconds', 10);
  await h.frames(30);
  const d1 = (await h.g('getState')).data;
  return (d1 - d0) / 10;
}

/** A fresh era 1 start (crewed, mare): the strip with every early chip. */
export async function fresh(h, touch = false) {
  await openGame(h, `debug&nolock&seed=42&site=mare&exp=human${touch ? '&touch' : ''}`);
  await h.g('advanceGameSeconds', 2);
  return measure(h);
}

/** The harness's late base. Stocks are cut back to believable amounts, a crew of 8
 *  is put aboard and the real sim runs 150 s, so the rates are the game's own.
 *  Then water, parts and the battery are set low, to show warnings, and 10 s more run. */
export async function late(h, touch = false) {
  await openGame(h, `debug&nolock&seed=42&site=mare&exp=robotic${touch ? '&touch' : ''}`);
  await buildBase(h);
  await h.g('advanceGameSeconds', 30);
  await setStocks(h, { regolith: 640, metals: 420, silicon: 150, water: 130, oxygen: 520, food: 26, parts: 74, chips: 45, foils: 4, launch: 1 });
  await h.page.evaluate(() => {
    const g = window.__game;
    const s = g.getState();
    g.grantPower(20000 - s.powerStored);
    g.grantCrew(8 - s.crew);
  });
  await h.g('advanceGameSeconds', 150);
  await setStocks(h, { water: 11, parts: 16 });
  await h.page.evaluate(() => {
    const g = window.__game;
    g.grantPower(5200 - g.getState().powerStored);
  });
  return measure(h);
}

export async function setStocks(h, targets) {
  await h.page.evaluate((t) => {
    const g = window.__game;
    const s = g.getState();
    const d = {};
    for (const [k, v] of Object.entries(t)) d[k] = v - s.resources[k];
    g.grantResources(d);
  }, targets);
}

/** Take the picture with the game running (no "PAUSED" veil), then pause again. */
export async function snap(h, path) {
  await h.g('setPaused', false);
  await h.frames(6);
  await h.page.screenshot({ path });
  await h.g('setPaused', true);
  await h.frames(2);
}

/** Union area (CSS px²) of every visible element matching `selectors`, as a share of the viewport. */
export async function coverage(h, selectors) {
  return h.page.evaluate((sels) => {
    const W = window.innerWidth, H = window.innerHeight, C = 2;
    const nx = Math.ceil(W / C), ny = Math.ceil(H / C);
    const grid = new Uint8Array(nx * ny);
    let count = 0, box = null;
    for (const sel of sels) for (const el of document.querySelectorAll(sel)) {
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      // clip to scrolling / hidden-overflow ancestors, so off-screen chips do not count
      let x0 = Math.max(0, r.left), x1 = Math.min(W, r.right), y0 = Math.max(0, r.top), y1 = Math.min(H, r.bottom);
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ps = getComputedStyle(p);
        if (ps.overflowX !== 'visible' || ps.overflowY !== 'visible') {
          const q = p.getBoundingClientRect();
          x0 = Math.max(x0, q.left); x1 = Math.min(x1, q.right); y0 = Math.max(y0, q.top); y1 = Math.min(y1, q.bottom);
        }
      }
      if (x1 <= x0 || y1 <= y0) continue;
      count++;
      box = box ? { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1) } : { x0, y0, x1, y1 };
      for (let j = Math.floor(y0 / C); j < Math.ceil(y1 / C); j++) for (let i = Math.floor(x0 / C); i < Math.ceil(x1 / C); i++) grid[j * nx + i] = 1;
    }
    let on = 0; for (const v of grid) on += v;
    const pct = (a) => Math.round((a / (W * H)) * 1000) / 10;
    return { n: count, pct: pct(on * C * C), boxPct: box ? pct((box.x1 - box.x0) * (box.y1 - box.y0)) : 0,
      box: box && { x0: Math.round(box.x0), y0: Math.round(box.y0), x1: Math.round(box.x1), y1: Math.round(box.y1) } };
  }, selectors);
}
