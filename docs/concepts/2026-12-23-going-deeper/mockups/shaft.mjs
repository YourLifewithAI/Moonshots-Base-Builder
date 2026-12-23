// The real game's deepest pit, today, and the same view with a mock shaft head on its floor.
import { boot, openGame, buildBase, view, HERE } from './lib.mjs';

const h = await boot({ port: 5203 });
await openGame(h, 'debug&nolock&seed=42&site=southpole&exp=robotic');
await buildBase(h);
await h.page.addStyleTag({ content: 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }' });
const pits = await h.page.evaluate(() => {
  const g = window.__game;
  g.completeTech('deepCoring'); g.completeTech('deepSounding');
  for (let r = 0; r < 100; r++) { g.pitDig(-72, -74, 600); if (r % 5 === 4) g.advanceGameSeconds(6); }
  g.finishConstruction(); g.advanceGameSeconds(30);
  return g.getState().pits.map((p) => ({ cx: p.cx, cz: p.cz, R: p.R, deep: p.deep, t: p.tonnes }));
});
const big = pits.reduce((a, b) => (b.t > a.t ? b : a));
await h.page.evaluate(async (dir) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n));
  window.__THREE = await import(/* @vite-ignore */ url);
  window.__looks = await import(/* @vite-ignore */ '/@fs/' + dir + '/looks.js');
  window.__u = await import(/* @vite-ignore */ '/@fs/' + dir + '/under.js');
  window.__u.init(window.__THREE);
  window.__u2 = await import(/* @vite-ignore */ '/@fs/' + dir + '/under2.js');
  window.__u2.init(window.__THREE, window.__u);
  window.__looks.grab(window.__THREE);
}, HERE);
await view(h, { x: big.cx + 8, z: big.cz + 6, y: -4, d: 215, pitch: 40 });
await h.frames(150);
await h.page.waitForTimeout(1500);
await h.page.screenshot({ path: `${HERE}/shots/pit-before.png` });
const info = await h.page.evaluate((p) => {
  const THREE = window.__THREE, scene = window.__scene;
  const terrain = [];
  scene.traverse((o) => { if (o.isMesh && o.material?.name === 'cel-terrain') terrain.push(o); });
  const rc = new THREE.Raycaster();
  rc.set(new THREE.Vector3(p.cx - 6, 500, p.cz), new THREE.Vector3(0, -1, 0));
  const hit = rc.intersectObjects(terrain, false)[0];
  const y = hit ? hit.point.y : -13;
  const g = new THREE.Group();
  window.__u2.shaftHead(g, p.cx - 6, y, p.cz, 1.15);
  scene.add(g);
  return { y, terrain: terrain.length };
}, big);
console.log(JSON.stringify(info), JSON.stringify(big));
await h.frames(60);
await h.page.waitForTimeout(600);
await h.page.screenshot({ path: `${HERE}/shots/pit-shaft.png` });
console.log(h.errors.filter((e) => !/retired/.test(e)).slice(0, 8).join('\n').slice(0, 1500));
await h.close();
