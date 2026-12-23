// The test scene, built in the browser: the same steps as lib.mjs buildBase() and gfx.mjs
// (seed 42, south pole, the same buildings, the same big pit, the same two cameras).

export const frames = (n = 8) => new Promise((done) => {
  let k = n;
  const f = () => (--k <= 0 ? done() : requestAnimationFrame(f));
  requestAnimationFrame(f);
});
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function buildScene() {
  const T = await import(/* @vite-ignore */ '/src/data/techs.ts');
  const g = window.__game;
  g.setPaused(true);
  g.advanceGameSeconds(0);

  // lib.mjs buildBase()
  g.openRoads(true);
  const taken = new Set();
  for (const t of T.TECH_ORDER) {
    const d = T.TECHS[t];
    if (d.track || d.band) continue;
    if (d.exclusive) { if (taken.has(d.exclusive)) continue; taken.add(d.exclusive); }
    if (d.expeditions && !d.expeditions.includes('robotic')) continue;
    g.completeTech(t);
  }
  g.grantResources({ metals: 60000, parts: 20000, silicon: 20000, chips: 10000, regolith: 20000, foils: 500, water: 5000, food: 5000, oxygen: 5000 });
  const list = [['solar', 4], ['battery', 2], ['smelter', 1], ['refinery', 1], ['storageYard', 1], ['habitat', 2], ['lab', 1],
    ['relayMast', 1], ['dataCenter', 1], ['partsFab', 1], ['hydroponics', 1], ['massDriver', 1], ['reactor', 1], ['foilFactory', 1], ['roboticsBay', 1], ['recDome', 1]];
  let placed = 0;
  const place = (type) => {
    for (let r = 4; r < 40; r++) for (let dx = -r; dx <= r; dx += 2) {
      for (const [x, z] of [[127 + dx, 127 - r], [127 + dx, 127 + r], [127 - r, 127 + dx], [127 + r, 127 + dx]]) if (g.placeBuilding(type, x, z)) { placed++; return; }
    }
  };
  for (const [t, n] of list) for (let i = 0; i < n; i++) place(t);
  g.finishConstruction();
  g.grantPower(500000);
  g.advanceGameSeconds(140 - g.getState().simTime);
  g.grantPower(500000);
  g.advanceGameSeconds(1);
  await sleep(0);

  // gfx.mjs: the pit
  g.completeTech('deepCoring'); g.completeTech('deepSounding');
  for (let r = 0; r < 100; r++) {
    g.pitDig(-72, -74, 600);
    if (r % 5 === 4) g.advanceGameSeconds(6);
    if (r % 20 === 19) await sleep(0);        // let a phone breathe
  }
  g.finishConstruction();
  g.advanceGameSeconds(30);
  const pits = g.getState().pits.map((p) => ({ key: p.key, cx: p.cx, cz: p.cz, R: p.R, deep: p.deep, t: p.tonnes }));
  const big = pits.reduce((a, b) => (b.t > a.t ? b : a));
  const target = [big.cx * 0.34, 0, big.cz * 0.34];
  const slab = [Math.min(big.cx - big.R - 14, -92), 84, Math.min(big.cz - big.R - 18, -92), 58];
  return { placed, pits, target, slab };
}

/** The two cameras of the concept pictures: "far" is the wide view, "near" the close one. */
export function cameraFor(zoom, info) {
  return zoom === 'near' ? { x: -30, z: -34, d: 135, pitch: 32 } : { x: info.target[0], z: info.target[2], d: 265, pitch: 32 };
}

/** lib.mjs view() */
export function view({ x, z, y = 0, d = 170, pitch = 32, az = null }) {
  const g = window.__game;
  const a = az ?? g.getCamera().azimuth;
  const p = pitch * Math.PI / 180;
  g.setView({ x: x + Math.cos(a) * Math.cos(p) * d, y: y + Math.sin(p) * d, z: z + Math.sin(a) * Math.cos(p) * d }, { x, y, z });
}
