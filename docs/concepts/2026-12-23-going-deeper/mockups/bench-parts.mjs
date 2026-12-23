// Where Hard Vacuum's frame goes: the same scene with the ambient-occlusion pass and the bloom pass
// switched off in turn, plus a picture of what the occlusion pass works out on its own.
//   node bench-parts.mjs [--pictures-only]     PORT=nnnn (default 5304)
// Writes shots/r2-bench-parts-<config>.json and shots/r2-bench-ao-*.png.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { HERE, REPO } from './lib.mjs';

const require = createRequire(REPO + '/package.json');
const { chromium } = require('@playwright/test');
const { createServer } = await import(pathToFileURL(REPO + '/node_modules/vite/dist/node/index.js').href);
const port = Number(process.env.PORT) || 5304;
const picturesOnly = process.argv.includes('--pictures-only');
const server = await createServer({
  root: REPO, configFile: REPO + '/vite.config.ts', logLevel: 'error',
  server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [REPO] } },
});
await server.listen();
const url = `http://127.0.0.1:${port}/docs/concepts/2026-12-23-going-deeper/mockups/bench/?manual`;
try {
  for (const [key, width, height, dsf] of [['hd', 1600, 900, 1.5], ['4k', 3840, 2160, 1]]) {
    if (picturesOnly && key !== 'hd') continue;
    const browser = await chromium.launch({
      executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    });
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf })).newPage();
    page.setDefaultTimeout(0);
    page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
    await page.goto(url);
    await page.waitForFunction(() => window.__bench !== undefined);
    for (const zoom of ['far', 'near']) {
      await page.evaluate((z) => window.__bench.show('vacuum', z), zoom);
      console.log(key, zoom, 'passes', await page.evaluate(() => window.__benchLive.comp.passes.map((p) => p.constructor.name + (p.enabled ? '' : ' (off)')).join(', ')));
      // pictures: the finished frame, the frame without the occlusion pass, the occlusion on its own
      if (key === 'hd') {
        for (const [name, set] of [['on', { ao: true, out: 'Default' }], ['off', { ao: false, out: 'Default' }], ['only', { ao: true, out: 'Denoise' }]]) {
          await page.evaluate(async ({ set }) => {
            const { GTAOPass } = await import('/node_modules/three/examples/jsm/postprocessing/GTAOPass.js');
            const v = window.__benchLive, ao = v.comp.passes[1];
            ao.enabled = set.ao; ao.output = GTAOPass.OUTPUT[set.out];
            // the occlusion buffer alone: straight to the screen, no bloom or tone curve on top
            v.comp.passes[2].enabled = v.comp.passes[3].enabled = set.out === 'Default';
            for (let i = 0; i < 3; i++) { v.draw(); await new Promise((r) => requestAnimationFrame(r)); }
          }, { set });
          await page.screenshot({ path: `${HERE}/shots/r2-bench-ao-${name}-${zoom}.png` });
        }
        await page.evaluate(async () => {
          const { GTAOPass } = await import('/node_modules/three/examples/jsm/postprocessing/GTAOPass.js');
          const v = window.__benchLive; v.comp.passes[1].output = GTAOPass.OUTPUT.Default;
          v.comp.passes[1].enabled = v.comp.passes[2].enabled = v.comp.passes[3].enabled = true;
        });
      }
    }
    if (!picturesOnly) for (const zoom of ['far', 'near']) {
      await page.evaluate((z) => window.__bench.show('vacuum', z), zoom);
      const out = await page.evaluate(async () => {
        const { measure } = await import('/docs/concepts/2026-12-23-going-deeper/mockups/bench/measure.js');
        const v = window.__benchLive;
        const o = { ...window.__bench.PRESETS.full, fpsMs: 0, shadowSizes: [] };
        const res = {};
        const order = ['all', 'no occlusion', 'no bloom', 'neither'];
        for (let round = 0; round < 3; round++) for (const name of round % 2 ? [...order].reverse() : order) {
          v.comp.passes[1].enabled = !(name === 'no occlusion' || name === 'neither');
          v.comp.passes[2].enabled = !(name === 'no bloom' || name === 'neither');
          const m = await measure(v, o);
          (res[name] ??= []).push({ flowMs: m.flowMs, frameMs: m.frameMs, gpuMs: m.gpuMs, calls: m.calls, unlinked: m.unlinked, glError: m.glError });
        }
        return res;
      });
      writeFileSync(`${HERE}/shots/r2-bench-parts-${key}-${zoom}.json`, JSON.stringify(out, null, 1));
      for (const [name, a] of Object.entries(out)) {
        const s = (k) => { const x = a.map((r) => r[k]).sort((p, q) => p - q); return `${x[1].toFixed(2)} (${x[0].toFixed(2)}-${x[2].toFixed(2)})`; };
        console.log(key, zoom, name.padEnd(14), 'chip', s('gpuMs'), ' flow', s('flowMs'), ' draws', a[0].calls, 'unlinked', a[0].unlinked);
      }
    }
    await browser.close();
  }
} finally {
  await server.close();
  process.exit(0);
}
