// node under.mjs level,levelClose,...  -> shots/u-<name>.png
import { boot, openGame, buildBase, HERE } from './lib.mjs';

const only = (process.argv[2] ?? 'level').split(',');
const h = await boot({ port: Number(process.env.PORT) || 5201 });
await openGame(h, 'debug&nolock&seed=42&site=southpole&exp=robotic');
await buildBase(h);
await h.page.addStyleTag({ content: 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }' });
await h.page.evaluate(async (dir) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n));
  const T = await import(/* @vite-ignore */ url);
  window.__u = await import(/* @vite-ignore */ '/@fs/' + dir + '/under.js');
  window.__u.init(T);
  window.__mods = {};
  for (const n of ['under2']) { try { window.__mods[n] = await import(/* @vite-ignore */ '/@fs/' + dir + '/' + n + '.js'); window.__mods[n].init(T, window.__u); } catch (e) { window.__mods[n + 'Err'] = String(e); } }
}, HERE);
const calls = {
  level: ['__u', 'renderLevel', {}],
  levelClose: ['__u', 'renderLevel', { close: true }],
  exploded: ['under2', 'renderExploded', {}],
  cut: ['under2', 'renderCut', {}],
  hollows: ['under2', 'renderHollows', {}],
  voxel: ['under2', 'renderVoxel', {}],
};
for (const name of only) {
  const [mod, fn, arg] = calls[name];
  await h.page.setViewportSize(name === 'exploded' ? { width: 1400, height: 1100 } : { width: 1600, height: 900 });
  await h.frames(4);
  try {
    await h.page.evaluate(async ([mod, fn, arg]) => {
      const m = mod === '__u' ? window.__u : window.__mods[mod];
      if (!m) throw new Error(window.__mods[mod + 'Err'] ?? 'no module');
      await new Promise((r) => requestAnimationFrame(() => r()));
      m[fn](arg);
    }, [mod, fn, arg]);
  } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 700)); continue; }
  await h.page.waitForTimeout(600);
  await h.page.screenshot({ path: `${HERE}/shots/u-${name}.png` });
  console.log('shot', name);
}
console.log(h.errors.filter((e) => !/retired/.test(e)).slice(0, 10).join('\n').slice(0, 2500));
await h.close();
