// MOCK-UP picture: what a strip miner's ground could look like ("Big Bite"). Nothing in the game changes.
// Drives the served copy of today's game, digs real pits with pitDig, then adds a giant digger on top.
//   node docs/concepts/2026-12-23-going-deeper/mockups/r2-strip-base.mjs [--explore]
// Writes shots/r2-strip-base.png (--explore: into the session scratchpad instead).
// Real: the pits (dug by the game), their benches and ramps, the base, today's digger. Invented: the giant digger,
// its belt and spreader, the tall heaps (today's are flat, 6 m at most), the labels. The camera is a little farther
// out than the game allows and tilted 48 degrees (the game has 32 and 55).
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const URL0 = 'http://127.0.0.1:5312';
const EXPLORE = process.argv.includes('--explore');
const OUT = resolve(EXPLORE ? tmpdir() : HERE, EXPLORE ? 'mbb-strip-explore' : 'shots').replace(/\\/g, '/');

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror ' + String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console ' + m.text()); });
await page.goto(`${URL0}/?debug&nolock&seed=42&site=southpole&exp=robotic`);
await page.waitForFunction(() => window.__game !== undefined && window.__game.getState() !== null, null, { timeout: 60_000 });

const frames = (n = 8) => page.evaluate((k) => new Promise((done) => {
  const f = () => (--k <= 0 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f);
}), n);

// hold of the game's own height grid and 3D scene (read through prototypes; the game's files are untouched)
const threeUrl = (await (await fetch(`${URL0}/src/core/game.ts`)).text()).match(/"(\/node_modules\/\.vite\/deps\/three\.js\?v=\w+)"/)[1];
await page.evaluate(async (url) => {
  const THREE = await import(url);
  const H = await import('/src/terrain/heightfield.ts');
  const M = window.__mock = { THREE };
  const sample = H.Heightfield.prototype.sample;
  H.Heightfield.prototype.sample = function (x, z) { if (!this.virtual) M.hf = this; return sample.call(this, x, z); };
  THREE.Scene.prototype.onBeforeRender = function (r, scene, camera) {
    if (camera.isPerspectiveCamera && camera.far >= 1000) { M.scene = scene; M.camera = camera; M.renderer = r; M.hook?.(); }
  };
}, threeUrl);
await page.evaluate(() => { window.__game.setPaused(true); window.__game.holdHazards(true); window.__game.advanceGameSeconds(0); });
await frames(10);
await page.waitForFunction(() => window.__mock.hf && window.__mock.scene, null, { timeout: 30_000 });

// ── the small base ──
const placed = await page.evaluate(async () => {
  const T = await import('/src/data/techs.ts');
  const g = window.__game;
  g.openRoads(true);
  const taken = new Set();
  for (const t of T.TECH_ORDER) {
    const d = T.TECHS[t];
    if (d.track || d.band) continue;
    if (d.exclusive) { if (taken.has(d.exclusive)) continue; taken.add(d.exclusive); }
    if (d.expeditions && !d.expeditions.includes('robotic')) continue;
    g.completeTech(t);
  }
  g.completeTech('deepCoring'); g.completeTech('deepSounding');
  g.grantResources({ metals: 60000, parts: 20000, silicon: 20000, chips: 10000, regolith: 20000, foils: 500, water: 5000, food: 5000, oxygen: 5000 });
  const list = [['solar', 4], ['battery', 2], ['chipFab', 1], ['foilFactory', 1], ['storageYard', 1], ['habitat', 2], ['lab', 1],
    ['partsFab', 1], ['massDriver', 1], ['reactor', 1], ['roboticsBay', 1]];
  const placed = {};
  const place = (type) => {
    for (let r = 4; r < 40; r++) for (let dx = -r; dx <= r; dx += 2) {
      for (const [x, z] of [[127 + dx, 127 - r], [127 + dx, 127 + r], [127 - r, 127 + dx], [127 + r, 127 + dx]]) if (g.placeBuilding(type, x, z)) { placed[type] = (placed[type] || 0) + 1; return; }
    }
  };
  for (const [t, n] of list) for (let i = 0; i < n; i++) place(t);
  g.finishConstruction();
  g.grantPower(500000);
  g.advanceGameSeconds(140 - g.getState().simTime);
  g.grantPower(500000);
  g.advanceGameSeconds(1);
  return placed;
});
console.log('placed', JSON.stringify(placed));

// screen axes of the game's base view (camera azimuth 45 degrees): u = right, v = away from the camera
const K = Math.SQRT1_2;
const W = (u, v) => ({ x: (u - v) * K, z: (-u - v) * K });

// ── the bites: real pits, dug with the game's own pitDig ──
// The game would dump its own wide, 6 m flat heaps next to each pit; they are cleared after every step so the
// bowls grow round, and taller heaps (the proposal's "tall spoil heaps") are shaped afterwards.
const SITES = JSON.parse(process.env.SITES ?? '[[148,-58,250000],[100,128,250000],[248,112,270000],[398,118,250000],[455,-45,230000],[352,8,42000]]');
const STEPS = Number(process.env.STEPS ?? 60);
const pits = await page.evaluate(async ([sites, steps]) => {
  const g = window.__game, M = window.__mock, hf = M.hf;
  const clearHeaps = () => { for (let k = 0; k < hf.delta.length; k++) if (hf.delta[k] > 0) hf.setDelta(k, 0); };
  for (let i = 0; i < steps; i++) {
    for (const s of sites) g.pitDig(s.x, s.z, s.t / steps);
    g.grantPower(500000);
    g.advanceGameSeconds(6);
    clearHeaps();
    if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0));
  }
  g.advanceGameSeconds(30);
  // on to the middle of a day, for the light
  const day = 720, now = g.getState().simTime;
  for (let left = Math.round((200 - (now % day) + day) % day); left > 0; left -= 60) { g.grantPower(500000); g.advanceGameSeconds(Math.min(60, left)); clearHeaps(); }
  return g.getState().pits.map((p) => ({ key: p.key, x: p.cx, z: p.cz, R: p.R, deep: p.deep, state: p.state, t: p.tonnes }));
}, [SITES.map(([u, v, t]) => ({ ...W(u, v), t })), STEPS]);

const UV = (p) => ({ u: (p.x - p.z) * K, v: (-p.x - p.z) * K });
for (const p of pits) console.log(p.key, 'u', Math.round(UV(p).u), 'v', Math.round(UV(p).v), 'R', Math.round(p.R), 'deep', p.deep, p.state, Math.round(p.t), 't');
const bites = pits.filter((p) => p.t > 30000);
const strays = pits.filter((p) => p.t <= 30000);

// Tall spoil heaps: ridges of overlapping cones, [u, v, height m]; the game draws them in its own heap look.
const RIDGES = JSON.parse(process.env.RIDGES ?? JSON.stringify([
  // the front heap: the one the digger's belt is feeding
  [[292, -92, 18], [322, -70, 25], [352, -80, 19]],
  // along the back
  [[45, 232, 16], [88, 246, 22], [132, 238, 18]],
  [[190, 234, 19], [236, 250, 24], [282, 238, 18]],
  [[340, 238, 19], [386, 250, 23], [430, 236, 20], [466, 210, 15]],
  [[-45, 178, 14], [-8, 196, 19]],
]));
const sculpted = await page.evaluate(([ridges, strays, bites]) => {
  const M = window.__mock, hf = M.hf;
  const N = Math.round(Math.sqrt(hf.delta.length)), CELL = 4, HALF = 512;
  // the stray little holes the base's own diggers made: filled back, they only read as specks here
  for (const p of strays) {
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const x = ix * CELL - HALF, z = iz * CELL - HALF, k = iz * N + ix;
      if (hf.delta[k] < 0 && Math.hypot(x - p.x, z - p.z) <= p.R + 14 && !bites.some((b) => Math.hypot(x - b.x, z - b.z) <= b.R)) hf.setDelta(k, 0);
    }
  }
  const slope = Math.tan((34 * Math.PI) / 180);
  let n = 0;
  const near = (ix, iz) => {
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (hf.delta[(iz + dz) * N + ix + dx] < 0) return true;
    return false;
  };
  for (let iz = 3; iz < N - 3; iz++) for (let ix = 3; ix < N - 3; ix++) {
    const x = ix * CELL - HALF, z = iz * CELL - HALF, k = iz * N + ix;
    if (hf.padMask[k] || hf.delta[k] < 0) continue;
    let h = 0;
    for (const r of ridges) for (let i = 0; i < r.length; i++) {
      const [a, b] = [r[i], r[Math.min(i + 1, r.length - 1)]];
      for (let t = 0; t <= 1; t += 0.125) {
        // peaks at the dump points, a saddle between them
        const sag = 1 - 0.22 * Math.sin(Math.PI * t);
        const H = (a[2] + (b[2] - a[2]) * t) * sag;
        const x0 = a[0] + (b[0] - a[0]) * t, z0 = a[1] + (b[1] - a[1]) * t;
        h = Math.max(h, Math.min(H - 0.8, (H - Math.hypot(x - x0, z - z0) * slope)));
      }
    }
    if (h > 0.05 && !near(ix, iz)) { hf.setDelta(k, Math.round(h * 10)); n++; }
  }
  hf.carved.push(0, 0, 255, 255);
  window.__game.finishGrading();
  return n;
}, [RIDGES.map((r) => r.map(([u, v, h]) => [W(u, v).x, W(u, v).z, h])), strays, bites]);
console.log('heap samples', sculpted);

// hide the HUD and the game's zone lines
await page.addStyleTag({ content: 'body > *:not(#world):not(#mock), body > *:not(#world):not(#mock) * { visibility: hidden !important; }' });
await page.evaluate(() => {
  window.__mock.scene.traverse((o) => { if (o.name === 'pit-marks' || o.isSprite) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set: () => {} }); } });
});

// the camera: the game's lens (20 degrees) and yaw (45 degrees); distance and tilt set here
const look = (u, v, dist, pitch) => page.evaluate(([t, d, p]) => {
  const M = window.__mock, a = Math.PI / 4, q = p * Math.PI / 180;
  M.hook = () => {
    const c = M.camera;
    c.position.set(t.x + Math.cos(a) * Math.cos(q) * d, Math.sin(q) * d, t.z + Math.sin(a) * Math.cos(q) * d);
    c.lookAt(t.x, 0, t.z);
    c.near = d / 30; c.far = d * 6; c.updateProjectionMatrix();
    c.updateMatrixWorld();
  };
}, [W(u, v), dist, pitch]);

const VIEW = (process.env.VIEW ?? '165,40,990,48').split(',').map(Number);
await page.evaluate(([t]) => window.__game.setView({ x: t.x + 586, y: 520, z: t.z + 586 }, { x: t.x, y: 0, z: t.z }), [W(VIEW[0], VIEW[1])]);
await look(...VIEW);
await frames(90);
// ── the giant digger, its belt, and today's digger beside it at the same scale (simple 3D shapes, added here) ──
// the giant works in the front bowl; its place is taken from where that bowl really ended up
const front = bites.reduce((a, b) => (Math.hypot(UV(b).u - 160, UV(b).v + 70) < Math.hypot(UV(a).u - 160, UV(a).v + 70) ? b : a));
const F = UV(front);
const DIGGER = {
  at: [F.u + 8, F.v - 9], heading: [-0.98, -0.18], scale: 1.12,
  belt: [[287, -77]], small: [F.u - 34, F.v - 38],
};
const anchors = await page.evaluate(async ([cfg, pos]) => {
  const M = window.__mock, THREE = M.THREE, hf = M.hf;
  const K = await import('/src/buildings/meshKit.ts');
  const C = await import('/src/buildings/celBuilding.ts');
  const I = await import('/src/world/ink.ts');
  const R = await import('/src/buildings/recipes.ts');
  const RIG = await import('/src/buildings/rigs.ts');
  const { BODY, TRIM, PLATE, BAND, GLASS, BEACON, box, cyl, bar } = K;

  // parts keep their own paint: the game's cel material reads a colour per vertex
  const CREAM = 0xf1ece0, ORANGE = 0xe2791c, DARK = 0x3b414d, STEEL = 0x8a94a4, BLUE = 0x1d3a6c, RUBBLE = 0x8f7348, SPOIL = 0x6f665c, RED = 0xc4332a;
  const make = (parts, label) => {
    const lin = new THREE.Color();
    const cols = [];
    for (const [g, hex] of parts) { lin.set(hex); for (let i = 0; i < g.getAttribute('position').count; i++) cols.push(lin.r, lin.g, lin.b); }
    const geo = K.merge(parts.map((p) => p[0]));
    geo.userData.recipe = 'excavator';
    const view = K.withInstanceState(geo, 1);
    view.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cols), 3));
    const mesh = new THREE.InstancedMesh(view, C.CEL_BUILDING, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.frustumCulled = false;
    I.inked(mesh, label);
    M.scene.add(mesh);
    return mesh;
  };
  const lump = (r, x, y, z, hex = RUBBLE) => [box(r, r * 0.7, r * 0.85, TRIM, x, y, z, x * 1.7 + z, y * 0.9 + x * 0.3, z * 0.7), hex];

  // ── the giant: a bucket-wheel excavator. +x is the wheel end ──
  const P = [];
  const add = (g, hex) => P.push([g, hex]);
  for (const s of [-1, 1]) {                                   // two pairs of crawler tracks
    for (const x of [-9, 9]) {
      add(box(14, 4.4, 6, TRIM, x, 2.3, s * 8.6), DARK);
      for (const dx of [-5, 0, 5]) add(cyl(1.7, 1.7, 6.4, PLATE, x + dx, 2.1, s * 8.6, Math.PI / 2, 0, 14), STEEL);
    }
    add(box(34, 0.9, 6.2, BAND, 0, 4.9, s * 8.6), ORANGE);
  }
  add(box(24, 3, 15, BODY, 0, 6.6, 0), CREAM);
  add(cyl(8, 8, 2.2, PLATE, 0, 9.1, 0, 0, 0, 24), DARK);
  add(box(25, 7, 13, BODY, -3, 13.6, 0), CREAM);              // engine house
  add(box(25.4, 1.4, 13.4, BAND, -3, 17.4, 0), ORANGE);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(box(2.6, 1.8, 0.3, GLASS, -12.5 + i * 3.8, 14.2, s * 6.6), BLUE);
  add(box(6, 5, 5, BODY, 12, 13.2, 8.4), CREAM);              // driver's cab
  add(box(6.2, 2.2, 5.2, GLASS, 12.1, 14, 8.4), BLUE);
  add(box(6.4, 0.6, 5.4, BAND, 12, 16, 8.4), ORANGE);
  const top = [-2, 37, 0];
  for (const s of [-1, 1]) {                                   // mast
    add(bar([5, 17, s * 5], [top[0], top[1], s * 1.6], 1.6, BAND), ORANGE);
    add(bar([-12, 17, s * 5], [top[0], top[1], s * 1.6], 1.3, BAND), ORANGE);
    add(bar([3.2, 23, s * 4.1], [-9, 23, s * 4.1], 0.7, TRIM), ORANGE);
  }
  add(box(2, 1.6, 4.6, PLATE, top[0], top[1], 0), DARK);
  add(box(1.4, 1.4, 1.4, BEACON, top[0], top[1] + 1.6, 0), RED);
  // wheel boom: an open lattice
  const lo = (t, s) => [9 + 39 * t, 11 + 4.6 * t, s * (4.2 - 1.6 * t)];
  const hi = (t, s) => [9 + 39 * t, 18.5 - 0.5 * t, s * (4.2 - 1.6 * t)];
  for (const s of [-1, 1]) {
    add(bar(lo(0, s), lo(1, s), 1.5, BAND), ORANGE);
    add(bar(hi(0, s), hi(1, s), 1.1, BAND), ORANGE);
    for (let i = 0; i < 6; i++) {
      add(bar(lo(i / 6, s), hi((i + 0.5) / 6, s), 0.6, BODY), CREAM);
      add(bar(hi((i + 0.5) / 6, s), lo((i + 1) / 6, s), 0.6, BODY), CREAM);
    }
  }
  for (let i = 0; i <= 6; i++) add(bar(lo(i / 6, -1), lo(i / 6, 1), 0.7, BODY), CREAM);
  add(box(40, 0.7, 3.4, TRIM, 28, 15.7, 0, 0, 0.052), DARK);   // the belt on the boom
  for (let i = 0; i < 12; i++) add(...lump(1.7, 10 + i * 3, 16 + i * 0.155, (i % 3 - 1) * 0.6));
  // stay cables
  for (const s of [-1, 1]) {
    add(bar([top[0], top[1], s * 1.2], hi(0.9, s), 0.4, TRIM), DARK);
    add(bar([top[0], top[1], s * 1.2], [-32, 20, s * 3], 0.4, TRIM), DARK);
    add(bar([-13, 19, s * 4], [-33, 20, s * 3.6], 1.1, BAND), ORANGE); // counterweight boom
    add(bar([-13, 12, s * 4], [-31, 16, s * 3.6], 1.1, BAND), ORANGE);
    for (let i = 0; i < 4; i++) add(bar([-14 - i * 4.4, 12.2 + i * 0.9, s * 3.9], [-16 - i * 4.4, 19.2 + i * 0.25, s * 3.8], 0.6, BODY), CREAM);
  }
  add(box(10, 8, 11, BODY, -33, 17, 0), DARK);                // counterweight
  add(box(10.2, 1.6, 11.2, BAND, -33, 18.6, 0), ORANGE);
  // the bucket wheel
  const WX = 53, WY = 17.2, WR = 12;
  for (const s of [-1, 1]) for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    add(box(2.3, 1.5, 0.7, PLATE, WX + Math.cos(a) * WR, WY + Math.sin(a) * WR, s * 1.8, 0, a + Math.PI / 2), DARK);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (const s of [-1, 1]) add(bar([WX, WY, s * 1.8], [WX + Math.cos(a) * WR, WY + Math.sin(a) * WR, s * 1.8], 0.7, BODY), CREAM);
  }
  add(cyl(2.4, 2.4, 6, PLATE, WX, WY, 0, Math.PI / 2, 0, 16), DARK);
  for (let i = 0; i < 9; i++) {                                 // buckets and teeth
    const a = (i / 9) * Math.PI * 2;
    const at = (r, da = 0) => [WX + Math.cos(a + da) * r, WY + Math.sin(a + da) * r];
    const [bx, by] = at(WR + 2.0);
    add(box(4.6, 4.0, 5.2, BAND, bx, by, 0, 0, a), ORANGE);
    const [tx, ty] = at(WR + 4.0, 0.16);
    add(box(3.0, 1.0, 4.8, BODY, tx, ty, 0, 0, a + 0.5), CREAM);
  }
  for (let i = 0; i < 46; i++) {                                // broken rock at the face
    const a = i * 2.399, r = 2 + (i % 11) * 0.95;
    add(...lump(1.4 + (i % 4) * 0.7, WX + 6 + Math.cos(a) * r, 0.6 + (i % 3) * 0.5, Math.sin(a) * r));
  }
  // the tail belt's start
  add(box(14, 0.9, 3.4, TRIM, -20, 9.6, 0, 0, 0.02), DARK);

  const giant = make(P, 'giant-digger');
  const ground = (x, z) => hf.sample(x, z);
  const head = { x: pos.head.x, z: pos.head.z };
  const yaw = Math.atan2(-head.z, head.x);
  const S = cfg.scale;
  let gy = -Infinity;
  for (let dx = -17; dx <= 17; dx += 4) for (let dz = -12; dz <= 12; dz += 4) {
    gy = Math.max(gy, ground(pos.at.x + (dx * head.x - dz * head.z) * S, pos.at.z + (dx * head.z + dz * head.x) * S));
  }
  giant.position.set(pos.at.x, gy, pos.at.z);
  giant.rotation.y = yaw;
  giant.scale.setScalar(S);
  giant.updateMatrixWorld(true);
  const world = (x, y, z) => giant.localToWorld(new THREE.Vector3(x, y, z));

  // ── the belt to the waste heap, on trestles, with a spreader at its end ──
  const B = [];
  const badd = (g, hex) => B.push([g, hex]);
  const tail = world(-27, 9.6, 0);
  const pts = [tail];
  const way = [{ x: tail.x, z: tail.z }, ...pos.belt];
  for (let i = 0; i + 1 < way.length; i++) {
    const a = way[i], b = way[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.max(1, Math.round(len / 9));
    for (let k = 1; k <= steps; k++) {
      const x = a.x + (b.x - a.x) * k / steps, z = a.z + (b.z - a.z) * k / steps;
      pts.push(new THREE.Vector3(x, ground(x, z) + 6, z));
    }
  }
  // no hard steps over the pit's benches: a run of neighbours' highest, then eased
  const yEnd = pts[pts.length - 1].y;
  const ys = pts.map((p, i) => (i === 0 ? tail.y : Math.max(tail.y + (yEnd - tail.y) * i / (pts.length - 1), p.y - 2.5)));
  pts.forEach((p, i) => { p.y = ys[i]; });
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i + 1 < pts.length; i++) pts[i].y = Math.max(ys[i] - 0.8, (pts[i - 1].y + pts[i + 1].y + pts[i].y * 2) / 4);
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, run = Math.hypot(dx, dz), len = Math.hypot(run, dy);
    const ry = Math.atan2(-dz, dx), rz = Math.atan2(dy, run), m = [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2];
    const nx = -dz / run, nz = dx / run;
    badd(box(len + 0.6, 0.8, 3.6, TRIM, m[0], m[1], m[2], ry, rz), DARK);
    for (const s of [-1, 1]) badd(box(len + 0.6, 1.0, 0.5, BAND, m[0] + nx * s * 2.1, m[1] + 0.3, m[2] + nz * s * 2.1, ry, rz), ORANGE);
    for (let k = 0; k < 3; k++) { const t = (k + 0.5) / 3; badd(...lump(1.6, a.x + dx * t, a.y + dy * t + 0.9, a.z + dz * t, RUBBLE)); }
    if (i > 0) for (const s of [-1, 1]) badd(bar([a.x + nx * s * 3.4, ground(a.x + nx * s * 3.4, a.z + nz * s * 3.4) - 0.3, a.z + nz * s * 3.4], [a.x + nx * s * 1.6, a.y - 0.3, a.z + nz * s * 1.6], 0.9, PLATE), STEEL);
  }
  const end = pts[pts.length - 1], prev = pts[pts.length - 2];
  const gEnd = ground(end.x, end.z);
  badd(box(9, 3, 6, BODY, end.x, gEnd + 1.8, end.z, Math.atan2(-(end.z - prev.z), end.x - prev.x)), CREAM);
  badd(bar([end.x, gEnd + 2, end.z], [end.x, end.y, end.z], 1.6, BAND), ORANGE);
  const top2 = { x: pos.crest.x, z: pos.crest.z }, yTop = ground(top2.x, top2.z) + 16;
  const tip = new THREE.Vector3(top2.x, Math.max(end.y + 3, yTop), top2.z);
  for (const dy of [0, 2.6]) badd(bar([end.x, end.y + dy, end.z], [tip.x, tip.y + dy * 0.4, tip.z], 1.1, BAND), ORANGE);
  for (let i = 0; i < 6; i++) {
    const t = i / 6, m = end.clone().lerp(tip, t), m2 = end.clone().lerp(tip, t + 1 / 12);
    badd(bar([m.x, m.y, m.z], [m2.x, m2.y + 2.6 - 1.56 * (t + 1 / 12), m2.z], 0.55, BODY), CREAM);
  }
  badd(box(end.distanceTo(tip), 0.6, 2.4, TRIM, (end.x + tip.x) / 2, (end.y + tip.y) / 2 + 0.7, (end.z + tip.z) / 2,
    Math.atan2(-(tip.z - end.z), tip.x - end.x), Math.atan2(tip.y - end.y, Math.hypot(tip.x - end.x, tip.z - end.z))), DARK);
  const dir = new THREE.Vector3(tip.x - end.x, 0, tip.z - end.z).normalize();
  const fall = [];                                              // loose rock: no outlines, so it reads as a stream
  const yLand = ground(tip.x + dir.x * 5, tip.z + dir.z * 5);
  for (let i = 0; i < 34; i++) {
    const t = i / 34, gx = tip.x + dir.x * (1 + 5 * t) + Math.sin(i * 7) * t * 2.2, gz = tip.z + dir.z * (1 + 5 * t) + Math.cos(i * 5) * t * 2.2;
    fall.push(lump(1.1 + t * 1.3, gx, tip.y + (yLand + 0.6 - tip.y) * t ** 1.6, gz, 0xc7a56b));
  }
  const stream = make(fall, 'digger-fall');
  stream.children.forEach((c) => { c.visible = false; });
  make(B, 'digger-belt');

  // ── today's digger (the game's own model and size), for comparison ──
  const Q = [];
  const body = R.unitRecipeGeometry('excavator:smelter').clone();
  body.userData = { ...body.userData };
  const bodyCols = C.celColors(body).array.slice();
  const rigBox = (b, off) => {
    const g = box(b.s.x, b.s.y, b.s.z, b.f, 0, 0, 0);
    g.applyQuaternion(b.q); g.translate(b.c.x + off.x, b.c.y + off.y, b.c.z + off.z);
    return g;
  };
  const zero = new THREE.Vector3(), hub = RIG.DIGGER_RIG.hub;
  for (const b of RIG.DIGGER_BOOM) Q.push([rigBox(b, zero), b.f === BODY ? CREAM : ORANGE]);
  for (const b of RIG.diggerWheel()) Q.push([rigBox(b, hub), b.f === PLATE ? STEEL : ORANGE]);
  const rigMesh = make(Q, 'today-rig');
  const view = K.withInstanceState(body, 1);
  view.setAttribute('color', new THREE.BufferAttribute(bodyCols, 3));
  const bodyMesh = new THREE.InstancedMesh(view, C.CEL_BUILDING, 1);
  bodyMesh.setMatrixAt(0, new THREE.Matrix4()); bodyMesh.frustumCulled = false;
  I.inked(bodyMesh, 'today-body'); M.scene.add(bodyMesh);
  for (const m of [rigMesh, bodyMesh]) {
    m.position.set(pos.small.x, ground(pos.small.x, pos.small.z), pos.small.z);
    m.rotation.y = yaw; m.updateMatrixWorld(true);
  }

  // the game's own stray little diggers and carts would only read as specks: hidden
  M.scene.traverse((o) => {
    if (/^(excavator:|iceMiner:|rover|drone|walker|surveyDrone|cargoLander)/.test(o.userData.ink ?? '')) {
      o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set: () => {} });
    }
  });

  const v = (p) => ({ x: p.x, y: p.y, z: p.z });
  return {
    giantTop: v(world(top[0], top[1] + 2, 0)), giantWheel: v(world(WX, WY + 6, 0)), giantBack: v(world(-33, 22, 0)), giantMid: v(world(0, 12, 0)),
    belt: v(pts[Math.round(pts.length * 0.62)]), spreader: v(tip),
    small: { x: pos.small.x, y: ground(pos.small.x, pos.small.z) + 2, z: pos.small.z },
    inkNames: (() => { const s = new Set(); M.scene.traverse((o) => { if (o.userData.ink) s.add(o.userData.ink); }); return [...s]; })(),
  };
}, [DIGGER, {
  at: W(...DIGGER.at), head: W(...DIGGER.heading), small: W(...DIGGER.small), belt: DIGGER.belt.map((p) => W(...p)), crest: W(320, -71),
}]);
console.log('ink groups', anchors.inkNames.join(' '));
await frames(40);

// ── plain-word labels, the scale bar and the MOCK-UP tag (drawn over the 3D picture) ──
const bite = (u) => bites.reduce((a, b) => (Math.abs(UV(b).u - u) + Math.abs(UV(b).v - 120) < Math.abs(UV(a).u - u) + Math.abs(UV(a).v - 120) ? b : a));
const p3 = bite(100), p4 = bite(250), p5 = bite(405);
const young = bites.reduce((a, b) => (b.t < a.t ? b : a));
const towards = (c, du, dv, d) => { const n = Math.hypot(du, dv), w = W(du / n * d, dv / n * d); return { x: c.x + w.x, z: c.z + w.z }; };
const frac = p3.R / (p3.R + p4.R);
const DEPTH = bites.filter((p) => p !== young).map((p) => p.deep);
const WORLD = {
  bowl: towards(p3, -0.99, -0.12, p3.R - 9),
  wall: towards({ x: p3.x + (p4.x - p3.x) * frac, z: p3.z + (p4.z - p3.z) * frac }, -0.05, -1, 30),
  young: towards(young, -0.8, 0.3, young.R - 5),
  heap: W(347, -88), back: W(236, 244), base: W(-2, -36), ruleA: W(40, 20), ruleB: W(140, 20),
};
const info = await page.evaluate(([anchors, world, depth, labels]) => {
  const M = window.__mock, THREE = M.THREE, c = M.camera;
  c.updateMatrixWorld();
  const px = (p) => {
    const q = new THREE.Vector3(p.x, p.y ?? M.hf.sample(p.x, p.z), p.z).project(c);
    return [Math.round((q.x + 1) * 800), Math.round((1 - q.y) * 450)];
  };
  const at = {};
  for (const [k, v] of Object.entries(world)) at[k] = px(v);
  for (const [k, v] of Object.entries(anchors)) if (v && v.x !== undefined) at[k] = px(v);
  const root = document.createElement('div');
  root.id = 'mock';
  root.innerHTML = `<style>
    #mock { position: fixed; inset: 0; pointer-events: none; z-index: 99; font-family: "Segoe UI", system-ui, sans-serif; color: #15171c; }
    #mock svg { position: absolute; inset: 0; }
    #mock .l { position: absolute; background: #fffdf6; border: 2px solid #15171c; border-radius: 7px; padding: 5px 11px 7px;
      font-size: 17px; line-height: 1.25; font-weight: 600; white-space: nowrap; box-shadow: 0 2px 0 rgba(0,0,0,.18); }
    #mock .l small { display: block; font-size: 14.5px; font-weight: 400; color: #33363d; }
    #mock .title { left: 16px; top: 14px; font-size: 26px; padding: 8px 16px 10px; }
    #mock .title small { font-size: 16px; }
    #mock .tag { right: 16px; top: 14px; background: #ffd83a; font-size: 18px; font-weight: 800; letter-spacing: 1.5px; padding: 5px 13px 6px; }
  </style>`;
  document.body.appendChild(root);
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('width', 1600); svg.setAttribute('height', 900);
  root.appendChild(svg);
  const line = (x1, y1, x2, y2, col, w) => {
    const l = document.createElementNS(svgNS, 'line');
    for (const [k, v] of Object.entries({ x1, y1, x2, y2, stroke: col, 'stroke-width': w, 'stroke-linecap': 'round' })) l.setAttribute(k, v);
    svg.appendChild(l);
  };
  const dot = (x, y) => {
    const d = document.createElementNS(svgNS, 'circle');
    for (const [k, v] of Object.entries({ cx: x, cy: y, r: 5, fill: '#15171c', stroke: '#fffdf6', 'stroke-width': 2 })) d.setAttribute(k, v);
    svg.appendChild(d);
  };
  const ring = (x, y, r) => {
    for (const [col, w] of [['#fffdf6', 6], ['#15171c', 2.2]]) {
      const d = document.createElementNS(svgNS, 'circle');
      for (const [k, v] of Object.entries({ cx: x, cy: y, r, fill: 'none', stroke: col, 'stroke-width': w })) d.setAttribute(k, v);
      svg.appendChild(d);
    }
  };
  const div = (cls, html, x, y) => {
    const d = document.createElement('div'); d.className = cls; d.innerHTML = html;
    if (x !== undefined) { d.style.left = x + 'px'; d.style.top = y + 'px'; }
    root.appendChild(d); return d;
  };
  div('l title', 'Strip mining, the “Big Bite” style<small>What the ground beside your base could look like after lots of digging</small>');
  div('l tag', 'MOCK-UP');
  const boxes = [];
  for (const L of labels) {
    const [ax, ay] = at[L.to];
    const d = div('l', L.html, L.x, L.y);
    const r = d.getBoundingClientRect();
    // the leader leaves the box from the side nearest its target
    const sx = Math.min(Math.max(ax, r.left + 14), r.right - 14), sy = Math.min(Math.max(ay, r.top), r.bottom);
    if (L.to === 'small') {
      // a ring, so the little machine itself is not covered
      const R = 17, n = Math.hypot(sx - ax, sy - ay), ex = ax + (sx - ax) / n * R, ey = ay + (sy - ay) / n * R;
      line(sx, sy, ex, ey, '#fffdf6', 6); line(sx, sy, ex, ey, '#15171c', 2.2); ring(ax, ay, R);
    } else { line(sx, sy, ax, ay, '#fffdf6', 6); line(sx, sy, ax, ay, '#15171c', 2.2); dot(ax, ay); }
    boxes.push([L.to, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]);
  }
  // scale bar: 100 m across the screen at the front of the picture
  const [x1] = at.ruleA, [x2] = at.ruleB, len = Math.abs(x2 - x1), bx = 24, by = 868;
  div('l', `<span style="display:block;width:${len}px;text-align:center">100 metres</span>
    <span style="display:block;width:${len}px;height:9px;border:2px solid #15171c;border-top:0;margin-top:2px;box-sizing:border-box"></span>`, bx - 12, by - 36);
  return { at, boxes, len };
}, [anchors, WORLD, DEPTH, JSON.parse(process.env.LABELS ?? JSON.stringify([
  { to: 'base', x: 190, y: 660, html: 'Your base<small>Same scale as the pits</small>' },
  { to: 'bowl', x: 84, y: 302, html: `Pit bowls with stepped sides<small>${Math.round(Math.min(...DEPTH))} to ${Math.round(Math.max(...DEPTH))} metres deep, with ramps to drive down</small>` },
  { to: 'wall', x: 668, y: 468, html: 'Only a thin wall between pits' },
  { to: 'young', x: 968, y: 470, html: 'Next pit, just started' },
  { to: 'giantTop', x: 704, y: 532, html: 'Giant digger<small>A bucket-wheel excavator</small>' },
  { to: 'belt', x: 894, y: 802, html: 'A belt carries the waste away' },
  { to: 'heap', x: 1202, y: 802, html: 'Tall waste heaps<small>The ground that was in the way</small>' },
  { to: 'small', x: 392, y: 806, html: 'Today’s digger<small>Drawn at the same scale</small>' },
]))]);
console.log(JSON.stringify(info));
// no two labels may touch
for (let i = 0; i < info.boxes.length; i++) for (let j = i + 1; j < info.boxes.length; j++) {
  const [a, l, t, r, b] = info.boxes[i], [c, L, T, R, B] = info.boxes[j];
  if (l < R + 8 && L < r + 8 && t < B + 8 && T < b + 8) console.log('LABELS TOUCH', a, c);
}
await frames(10);
const file = EXPLORE ? `${OUT}/explore-view.png` : `${OUT}/r2-strip-base.png`;
await page.screenshot({ path: file });
console.log('wrote', file);
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
await browser.close();
