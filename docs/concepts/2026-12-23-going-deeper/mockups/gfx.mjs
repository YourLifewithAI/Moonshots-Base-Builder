import { boot, openGame, buildBase, view, HERE } from './lib.mjs';

const only = process.argv[2] ? process.argv[2].split(',') : ['today', 'richCelFlat', 'richCel', 'vacuum', 'diorama', 'console'];
const site = process.argv[3] || 'southpole';
const h = await boot({ port: Number(process.env.PORT) || 5199 });
await openGame(h, `debug&nolock&seed=42&site=${site}&exp=robotic`);
const placed = await buildBase(h);
console.log('placed', Object.values(placed).reduce((a, b) => a + b, 0), JSON.stringify(placed));
await h.page.addStyleTag({ content: 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }' });
const pits = await h.page.evaluate(() => {
  const g = window.__game;
  g.completeTech('deepCoring'); g.completeTech('deepSounding');
  for (let r = 0; r < 100; r++) { g.pitDig(-72, -74, 600); if (r % 5 === 4) g.advanceGameSeconds(6); }
  g.finishConstruction();
  g.advanceGameSeconds(30);
  return g.getState().pits.map((p) => ({ key: p.key, cx: p.cx, cz: p.cz, R: p.R, deep: p.deep, t: p.tonnes }));
});
console.log(JSON.stringify(pits));
const big = pits.reduce((a, b) => (b.t > a.t ? b : a));
const T = [big.cx * 0.34, 0, big.cz * 0.34];
const cams = { today: 265, richCel: 265, richCelFlat: 265, vacuum: 265, console: 265, diorama: 520 };

await h.page.evaluate(async (fs) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n));
  window.__THREE = await import(/* @vite-ignore */ url);
  const pp = '/node_modules/three/examples/jsm/postprocessing/';
  const A = {};
  for (const n of ['EffectComposer', 'RenderPass', 'GTAOPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass']) A[n] = (await import(/* @vite-ignore */ pp + n + '.js'))[n];
  window.__addons = A;
  window.__looks = await import(/* @vite-ignore */ '/@fs/' + fs);
}, `${HERE}/looks.js`);

// the block: the base and the big pit, trimmed so the two small digs outside them fall off it
const slab = [Math.min(big.cx - big.R - 14, -92), 84, Math.min(big.cz - big.R - 18, -92), 58];
for (const spec of only) {
  const [name, night] = spec.split(':');
  const [look, close] = name.split('@');
  await h.page.evaluate(() => window.__looks.restore());
  if (close) await view(h, { x: -30, z: -34, d: 135, pitch: 32 });
  else await view(h, { x: T[0], z: T[2], d: cams[look] ?? 265, pitch: 32 });
  if (night) await h.page.evaluate(() => { const g = window.__game; g.grantPower(500000); g.advanceGameSeconds(600 - (g.getState().simTime % 720)); g.grantPower(500000); g.advanceGameSeconds(1); });
  await h.frames(140);
  await h.page.waitForTimeout(2000);
  if (look === 'today') await h.page.evaluate(() => window.__looks.restore());
  if (look !== 'today') {
    try {
      await h.page.evaluate(async ([look, pits, target, slab, night]) => {
        await window.__looks.render(window.__THREE, { look, pits, target, slab, night, focus: 0.5, addons: window.__addons });
      }, [look, pits, T, slab, !!night]);
    } catch (e) { console.log(look, 'FAILED', String(e).slice(0, 600)); continue; }
  }
  await h.page.waitForTimeout(700);
  await h.page.screenshot({ path: `${HERE}/shots/gfx-${look}${close ? '-close' : ''}${night ? '-night' : ''}.png` });
  console.log('shot', spec);
}
console.log(h.errors.filter((e) => !/retired/.test(e)).slice(0, 12).join('\n').slice(0, 3000));
await h.close();
