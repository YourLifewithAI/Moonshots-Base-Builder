// Underground mock-ups. Nothing in src/ changes: this page module imports the game's own
// building recipes, cel palette and ink, and draws concept scenes with its own renderer.
import { recipeGeometry } from '/src/buildings/recipes.ts';
import { CEL_BUILDING, celColors } from '/src/buildings/celBuilding.ts';
import { celLightUniforms } from '/src/world/celLighting.ts';
import { inked, outlineDirs } from '/src/world/ink.ts';

export let THREE;
export function init(T) { THREE = T; }

export const C = 4;            // the game's cell, m
export const WALL = 6.5;

export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

let R = null;
export function renderer(w = innerWidth, h = innerHeight, { shadows = false } = {}) {
  document.getElementById('uc-canvas')?.remove();
  document.getElementById('uc-overlay')?.remove();
  R?.dispose();
  R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.setPixelRatio(1.5); R.setSize(w, h);
  R.shadowMap.enabled = shadows; R.shadowMap.type = THREE.PCFShadowMap;
  R.domElement.id = 'uc-canvas';
  R.domElement.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:10000;visibility:visible !important`;
  document.body.appendChild(R.domElement);
  return R;
}

export function toonRamp() {
  const steps = new Uint8Array([120, 120, 165, 215, 252, 252]);
  const g = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  g.minFilter = g.magFilter = THREE.NearestFilter; g.needsUpdate = true;
  return g;
}
export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: toonRamp(), ...o });

/** The game's own building, cel shaded and inked. `lit` turns the windows on. */
export function building(id, x, y, z, { rot = 0, scale = 1, lit = 1, cold = false, maxH = 0 } = {}) {
  const src = recipeGeometry(id);
  const g = src.clone();
  g.userData = src.userData;
  g.setAttribute('color', celColors(src));
  g.setAttribute('iState', new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, 1e6]), 4));
  g.setAttribute('iGlow', new THREE.InstancedBufferAttribute(new Float32Array([lit]), 1));
  g.setAttribute('iWarm', new THREE.InstancedBufferAttribute(new Float32Array([cold ? 0 : 1]), 1));
  g.setAttribute('iAlarm', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
  g.setAttribute('oDir', outlineDirs(src));
  g.computeBoundingBox();
  let s = scale;
  if (maxH) { const h = g.boundingBox.max.y; if (h * s > maxH) s = maxH / h; }
  const m = new THREE.InstancedMesh(g, CEL_BUILDING, 1);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
  m.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
  m.instanceMatrix.needsUpdate = true;
  m.frustumCulled = false;
  return inked(m);
}

/** Set the cel programs' light for our render (the game overwrites it each frame). */
export function celLight(dir, full = [0.98, 0.95, 0.9]) {
  celLightUniforms.uLightDir.value.copy(dir).normalize();
  celLightUniforms.uLightFull.value.setRGB(...full);
}

export function lines(pts, color, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}

/** Vertex-coloured quad soup. */
export class Soup {
  constructor() { this.p = []; this.c = []; this.n = []; }
  quad(a, b, c, d, col, n) {
    const v = [a, b, c, a, c, d];
    for (const q of v) { this.p.push(...q); this.c.push(col.r, col.g, col.b); this.n.push(...n); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    return new THREE.Mesh(g, mat);
  }
}

const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

export function glowDisc(x, y, z, r, color, opacity = 0.5) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
  return m;
}

/** A little suited or shirt-sleeved figure, 1.9 m (drawn a touch large, as the game draws crew). */
export function person(x, y, z, suit = 0xf2efe6, k = 1.5) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * k, 0.42 * k, 1.15 * k, 8), toon({ color: suit }));
  body.position.y = 0.58 * k;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34 * k, 10, 8), toon({ color: 0x2b3442 }));
  head.position.y = 1.45 * k;
  g.add(body, head); g.position.set(x, y, z);
  return g;
}

export function overlay() {
  let o = document.getElementById('uc-overlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'uc-overlay';
    o.style.cssText = 'position:fixed;inset:0;z-index:10001;pointer-events:none;visibility:visible !important;font-family:"Segoe UI",system-ui,sans-serif;color:#e9edf2';
    document.body.appendChild(o);
    const st = document.createElement('style'); st.id = 'uc-style';
    st.textContent = `#uc-overlay, #uc-overlay * { visibility: visible !important; box-sizing: border-box; }
      #uc-overlay .p { position:absolute; background:rgba(30,33,38,.94); border:1px solid #0c0e11; box-shadow:0 0 0 1px rgba(255,255,255,.08) inset; padding:7px 11px; font-size:13px; letter-spacing:.03em; white-space:nowrap; }
      #uc-overlay .m { font-family:Consolas,monospace; }
      #uc-overlay .tag { position:absolute; transform:translate(-50%,-100%); background:rgba(20,23,28,.9); border:1px solid rgba(255,255,255,.22); padding:3px 8px; font-size:13px; font-weight:600; letter-spacing:.07em; white-space:nowrap; }
      #uc-overlay .tag small { display:block; font-weight:400; letter-spacing:.02em; color:#aeb8c6; font-size:12px; }
      #uc-overlay .stem { position:absolute; width:1px; background:rgba(255,255,255,.55); }
      #uc-overlay .btn { display:block; width:190px; margin-bottom:4px; position:static; }
      #uc-overlay .on { background:#f2f2ee; color:#14161a; font-weight:700; }`;
    document.head.appendChild(st);
  }
  return o;
}
export function panel(html, x, y, extra = '') {
  const d = document.createElement('div'); d.className = 'p';
  d.style.cssText = `left:${x}px;top:${y}px;${extra}`; d.innerHTML = html;
  overlay().appendChild(d); return d;
}
/** A label pinned to a world point. */
export function tag(cam, p, html, lift = 26, color = null) {
  const v = new THREE.Vector3(...p).project(cam);
  const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
  const s = document.createElement('div'); s.className = 'stem';
  s.style.cssText = `left:${x}px;top:${lift >= 0 ? y - lift : y}px;height:${Math.abs(lift)}px`;
  const d = document.createElement('div'); d.className = 'tag';
  d.style.cssText = `left:${x}px;top:${y - lift}px;` + (lift < 0 ? 'transform:translate(-50%,0);' : '') + (color ? `border-color:${color};` : '');
  d.innerHTML = html;
  overlay().append(s, d); return d;
}

export function orbit(cam, t, d, pitch, az) {
  const p = pitch * Math.PI / 180;
  cam.position.set(t[0] + Math.cos(az) * Math.cos(p) * d, t[1] + Math.sin(p) * d, t[2] + Math.sin(az) * Math.cos(p) * d);
  cam.lookAt(t[0], t[1], t[2]);
  cam.updateMatrixWorld();
}

/* ═══════════════════ One level of a base, as a grid ═══════════════════ */

export const W = 46, D = 30;

export function levelPlan() {
  const g = Array.from({ length: D }, () => new Array(W).fill('#'));
  const fill = (x0, z0, x1, z1, ch) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (g[z]?.[x] !== undefined) g[z][x] = ch; };
  fill(6, 14, 41, 15, '.');                         // main drift
  fill(22, 4, 23, 23, '.');                         // cross drift
  fill(8, 8, 13, 12, 'H'); fill(10, 13, 11, 13, '.');
  fill(15, 8, 20, 12, 'H'); fill(17, 13, 18, 13, '.');
  fill(7, 17, 13, 23, 'F'); fill(10, 16, 11, 16, '.');
  fill(15, 17, 20, 22, 'R'); fill(17, 16, 18, 16, '.');
  fill(15, 2, 20, 6, 'S'); fill(21, 4, 21, 5, '.');
  fill(26, 7, 35, 12, 'D'); fill(29, 13, 30, 13, '.');
  fill(26, 17, 34, 23, 'W'); fill(29, 16, 30, 16, '.');
  fill(24, 4, 37, 5, '.');                          // the heading toward the seam
  fill(38, 4, 41, 5, 'G');                          // planned
  // the void the main drift broke into
  for (let z = 9; z <= 21; z++) for (let x = 0; x <= 6; x++) {
    const d = Math.hypot((x - 2.6) / 3.6, (z - 15.2) / 5.4);
    if (d < 0.92 + 0.28 * hash(x, z) - 0.1) g[z][x] = 'V';
  }
  // finds in the rock
  for (let z = 0; z <= 12; z++) for (let x = 36; x < W; x++) {
    const band = Math.abs((z - 1) - (x - 40) * -0.75 - 3.2);
    if (g[z][x] === '#' && band < 1.6 + hash(x, z, 2) * 0.9) g[z][x] = 'o';
  }
  for (let z = 20; z <= 27; z++) for (let x = 38; x <= 44; x++) if (Math.hypot(x - 41, (z - 23.5) * 1.5) < 3.4 && g[z][x] === '#') g[z][x] = 'g';
  // pillars left standing in the two widest rooms
  g[9][30] = 'p'; g[20][30] = 'p';
  return g;
}

const open = (ch) => ch !== '#' && ch !== 'o' && ch !== 'g' && ch !== 'p' && ch !== 'G';

export const FLOOR = { '.': 0x6f747d, X: 0x50545c, H: 0xb3a48c, F: 0x46553a, R: 0x8f8a80, S: 0x767079, D: 0x29354d, W: 0x6d6478, V: 0x4a4038 };

/** Is this rock within sight of anything dug or sounded? 1 = yes, 0 = unknown rock. */
function known(g, x, z) {
  let best = 99;
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
    const ch = g[z + dz]?.[x + dx];
    if (ch && open(ch)) best = Math.min(best, Math.hypot(dx, dz));
  }
  return best < 4.2 + hash(x, z, 5) * 1.6;
}

export const cellX = (x) => (x - W / 2) * C;
export const cellZ = (z) => (z - D / 2) * C;

/** Build the rock, floors, walls and ink lines of a level into `scene`. */
export function buildLevel(scene, g, { y = 0, wall = WALL, fog = true, clip = null, under = 0 } = {}) {
  const tops = new Soup(), walls = new Soup(), floors = new Soup(), ink = [];
  const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < D && (!clip || clip(x, z));
  const rockish = (ch) => ch === '#' || ch === 'o' || ch === 'g' || ch === 'p' || ch === 'G';
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (!inside(x, z)) continue;
    const ch = g[z][x];
    const x0 = cellX(x), x1 = x0 + C, z0 = cellZ(z), z1 = z0 + C;
    const k = 0.9 + 0.2 * hash(x, z, 9);
    if (rockish(ch)) {
      const seen = !fog || known(g, x, z);
      let c = col(seen ? 0x3d3a3a : 0x17181d, k);
      if (ch === 'o') c = col(seen ? 0x6a3f24 : 0x1d1716, k);
      if (ch === 'g') c = col(seen ? 0x5d4a2c : 0x1b1914, k);
      if (ch === 'p') c = col(0x403b37, k);
      if (ch !== 'G') tops.quad([x0, y + wall, z0], [x0, y + wall, z1], [x1, y + wall, z1], [x1, y + wall, z0], c, [0, 1, 0]);
      else {
        floors.quad([x0, y + 0.02, z0], [x0, y + 0.02, z1], [x1, y + 0.02, z1], [x1, y + 0.02, z0], col(0x1f3f55), [0, 1, 0]);
      }
      // flecks of ore and old soil on the cut tops
      if (seen && (ch === 'o' || ch === 'g')) for (let i = 0; i < 5; i++) {
        const fx = x0 + 0.5 + hash(x, z, i) * 3, fz = z0 + 0.5 + hash(z, x, i + 7) * 3, s = 0.3 + hash(x, i, z) * 0.45;
        tops.quad([fx, y + wall + 0.03, fz], [fx, y + wall + 0.03, fz + s], [fx + s, y + wall + 0.03, fz + s], [fx + s, y + wall + 0.03, fz], col(ch === 'o' ? 0xf0a040 : 0xd8c27a), [0, 1, 0]);
      }
    } else {
      const c = col(FLOOR[ch] ?? 0x6f747d, ch === 'V' ? 0.75 + 0.5 * hash(x, z, 3) : 0.95 + 0.1 * hash(x, z, 3));
      floors.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], c, [0, 1, 0]);
      // a lining joint per cell in made rooms and drifts
      if (ch !== 'V') ink.push(x0, y + 0.04, z0, x1, y + 0.04, z0, x0, y + 0.04, z0, x0, y + 0.04, z1);
    }
    // walls: an open (or planned) cell next to solid rock
    if (!rockish(ch) || ch === 'G') {
      const sides = [[0, -1, [x0, z0], [x1, z0], [0, 0, 1]], [0, 1, [x1, z1], [x0, z1], [0, 0, -1]], [-1, 0, [x0, z1], [x0, z0], [1, 0, 0]], [1, 0, [x1, z0], [x1, z1], [-1, 0, 0]]];
      for (const [dx, dz, a, b, n] of sides) {
        const nx = x + dx, nz = z + dz;
        const nb = inside(nx, nz) ? g[nz][nx] : null;
        if (nb === null) continue;
        if (!rockish(nb) || nb === 'G') continue;
        if (ch === 'G') continue;
        const base = nb === 'o' ? 0x8a5530 : nb === 'g' ? 0x7a6440 : nb === 'p' ? 0x827a70 : 0x6a625c;
        const jag = ch === 'V' ? (hash(x, z, dx + dz * 3) - 0.5) * 1.4 : 0;
        const A = [a[0] - n[0] * jag, a[1] - n[2] * jag], B = [b[0] - n[0] * jag, b[1] - n[2] * jag];
        const bands = [[0, 0.34, 0.72], [0.34, 0.62, 0.9], [0.62, 0.9, 0.82], [0.9, 1, 1.5]];
        for (const [h0, h1, s] of bands) walls.quad([A[0], y + h0 * wall, A[1]], [B[0], y + h0 * wall, B[1]], [B[0], y + h1 * wall, B[1]], [A[0], y + h1 * wall, A[1]], col(base, s * (0.92 + 0.16 * hash(x + dx, z + dz, h0 * 10))), n);
        if (nb === 'o') for (let i = 0; i < 6; i++) {
          const t = hash(x, i, dz + 4) * 0.85, v = 0.1 + hash(i, z, dx + 4) * 0.7, s = 0.12;
          const P = (tt, vv) => [A[0] + (B[0] - A[0]) * tt + n[0] * 0.05, y + vv * wall, A[1] + (B[1] - A[1]) * tt + n[2] * 0.05];
          walls.quad(P(t, v), P(t + s, v), P(t + s, v + 0.08), P(t, v + 0.08), col(0xffb347, 1.3), n);
        }
        ink.push(A[0], y + wall, A[1], B[0], y + wall, B[1], A[0], y + 0.05, A[1], B[0], y + 0.05, B[1]);
      }
    }
  }
  const wm = toon({ vertexColors: true, side: THREE.DoubleSide });
  scene.add(tops.mesh(toon({ vertexColors: true, side: THREE.DoubleSide })), walls.mesh(wm), floors.mesh(toon({ vertexColors: true, side: THREE.DoubleSide })), lines(ink, 0x0a0a0c));
}

/** Rooms, machines, people and lamps on a level. */
export function furnish(scene, g, { y = 0, lights = true, people = true, k = 1 } = {}) {
  const put = (id, x, z, o = {}) => scene.add(building(id, cellX(x), y, cellZ(z), { maxH: 8.5 * k, ...o }));
  // habitats and a lab
  put('habitat', 9.5, 10); put('habitat', 12.5, 10);
  put('lab', 17, 10.3, { scale: 0.95 }); put('habitat', 19.5, 10);
  // farm vault
  put('hydroponics', 9, 20.5); put('hydroponics', 12, 20.5);
  // store
  put('storageYard', 17, 4.3); put('battery', 19.6, 3.4);
  // data hall
  for (const x of [27.5, 32.5, 34.8]) for (const z of [8.6, 11.2]) put('serverMonolith', x, z, { scale: 0.85, cold: true });
  // workshop
  put('partsFab', 27.8, 20); put('roboticsBay', 32.6, 20.4);
  // refuge and the shaft head
  put('recDome', 17.8, 19.8, { scale: 0.62 });
  // the boring machine at the heading
  put('excavator', 37.2, 5, { scale: 0.8, rot: Math.PI / 2 });
  // shaft: a lit cage in a steel frame
  const sx = cellX(23), sz = cellZ(15), frame = [];
  const h = WALL + 7;
  for (const [ax, az] of [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4]]) frame.push(sx + ax, y, sz + az, sx + ax, y + h, sz + az);
  for (let i = 0; i <= 4; i++) { const yy = y + i * h / 4; const q = [[-3.4, -3.4], [3.4, -3.4], [3.4, 3.4], [-3.4, 3.4]]; for (let j = 0; j < 4; j++) frame.push(sx + q[j][0], yy, sz + q[j][1], sx + q[(j + 1) % 4][0], yy, sz + q[(j + 1) % 4][1]); if (i < 4) frame.push(sx - 3.4, yy, sz + 3.4, sx + 3.4, yy + h / 4, sz + 3.4, sx + 3.4, yy, sz - 3.4, sx + 3.4, yy + h / 4, sz + 3.4); }
  scene.add(lines(frame, 0xf0c33c));
  const cage = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 4.6), toon({ color: 0xc89622 }));
  cage.position.set(sx, y + 1.9, sz); scene.add(cage);
  const ce = new THREE.LineSegments(new THREE.EdgesGeometry(cage.geometry), new THREE.LineBasicMaterial({ color: 0x141414 })); ce.position.copy(cage.position); scene.add(ce);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.2), toon({ color: 0x2b2f36 })); door.position.set(sx, y + 1.5, sz + 2.35); scene.add(door);
  scene.add(lines([sx, y + 3.7, sz, sx, y + h, sz], 0xcfd4da));
  // farm rows
  for (let i = 0; i < 6; i++) for (const zz of [17.6, 18.4, 22.6]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 1.6), toon({ color: 0x3f4a35 }));
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.55, 1.3), toon({ color: 0x86d147, emissive: 0x2c5a12 }));
    tray.position.set(cellX(7.6 + i * 1.05), y + 0.35, cellZ(zz)); leaf.position.set(tray.position.x, y + 0.95, tray.position.z);
    scene.add(tray, leaf);
  }
  // crates in store and workshop, bunks in the hab
  const box = (x, z, c, w = 2, hh = 1.6, d = 2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), toon({ color: c })); m.position.set(cellX(x), y + hh / 2, cellZ(z)); scene.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x101114 })); e.position.copy(m.position); scene.add(e); };
  for (let i = 0; i < 6; i++) box(16 + hash(i, 1) * 3.4, 5.4 + hash(i, 2) * 0.9, [0xd9772b, 0xbfc3c9, 0x7a5cc7][i % 3], 2.4, 1.5 + hash(i) * 1.2);
  for (let i = 0; i < 5; i++) box(8.4 + i * 1.15, 8.55, 0xdfe3e8, 2.2, 0.9, 3.2);
  for (let i = 0; i < 4; i++) box(15.6 + i * 1.3, 17.7, 0xd8d2c4, 3.6, 0.9, 2);
  // wall lamps along the drifts
  const lamps = [[8, 14], [14, 14], [20, 14], [26, 14], [33, 14], [39, 14], [22, 7], [22, 11], [22, 19], [22, 23], [27, 4], [33, 4]];
  for (const [x, z] of lamps) {
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.45), new THREE.MeshBasicMaterial({ color: 0xffd494 }));
    bulb.position.set(cellX(x + 0.5), y + WALL - 1.1, cellZ(z) + 0.25); scene.add(bulb);
    scene.add(glowDisc(cellX(x + 0.5), y + 0.06, cellZ(z + 0.8), 7, 0xffb060, 0.32 * k));
  }
  if (lights) {
    const L = (x, z, color, intensity, dist) => { const l = new THREE.PointLight(color, intensity, dist, 1.3); l.position.set(cellX(x), y + 14, cellZ(z)); scene.add(l); };
    L(11, 10.5, 0xffc682, 160 * k, 34); L(18, 10.5, 0xffd9a8, 140 * k, 32); L(10.5, 20, 0x9dff6a, 150 * k, 36);
    L(28.4, 10.4, 0x5fb4ff, 230 * k, 44); L(28, 21, 0xd8c4ff, 170 * k, 42); L(18, 19.5, 0xffc682, 140 * k, 30);
    L(18, 4.5, 0xffd9a8, 90 * k, 28); L(23, 15, 0xffd070, 110 * k, 28); L(39, 5, 0xffa040, 150 * k, 30); L(3, 15, 0x6f8cff, 90 * k, 34);
  }
  if (people) {
    const ppl = [[9, 11.6], [10.4, 11.4], [13, 12.2], [16.5, 12.1], [17.8, 14.6], [12, 14.7], [13, 19], [8, 22], [21.6, 15], [23.4, 20], [16, 18.6], [19.4, 21.4], [28, 14.5], [36.4, 4.6], [3.4, 16.4], [4.4, 14.4]];
    ppl.forEach(([x, z], i) => scene.add(person(cellX(x), y, cellZ(z), [0xf2efe6, 0xff9d3c, 0x8fd0ff, 0xf2efe6][i % 4])));
  }
}

export function keyLights(scene, { sun = 1.5, hemi = 0.75 } = {}) {
  const dir = new THREE.Vector3(-0.45, 0.75, 0.5).normalize();
  const l = new THREE.DirectionalLight(0xfff0dc, sun); l.position.copy(dir).multiplyScalar(300);
  scene.add(l, new THREE.HemisphereLight(0xaab8d8, 0x3a3026, hemi));
  celLight(dir);
}

/* ── Picture: what you see in play on Level 1 ─────────────────────────── */
export function renderLevel({ close = false, ui = true } = {}) {
  const r = renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c10);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 3000);
  const g = levelPlan();
  buildLevel(scene, g);
  furnish(scene, g);
  keyLights(scene);
  // the planned drift: a blue ghost with an outline
  const gx0 = cellX(38), gx1 = cellX(42), gz0 = cellZ(4), gz1 = cellZ(6);
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0, WALL, gz1 - gz0), new THREE.MeshBasicMaterial({ color: 0x45b4ff, transparent: true, opacity: 0.22, depthWrite: false }));
  ghost.position.set((gx0 + gx1) / 2, WALL / 2 + 0.1, (gz0 + gz1) / 2); scene.add(ghost);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(ghost.geometry), new THREE.LineBasicMaterial({ color: 0x8fdcff })); e.position.copy(ghost.position); scene.add(e);
  const cells = []; for (let x = 39; x < 42; x++) cells.push(cellX(x), WALL + 0.2, gz0, cellX(x), WALL + 0.2, gz1); scene.add(lines(cells, 0x8fdcff));

  if (close) orbit(cam, [cellX(14), 0, cellZ(15.5)], 250, 48, Math.PI / 2 + 0.42);
  else orbit(cam, [cellX(22.8), 0, cellZ(14.2)], 446, 56, Math.PI / 2 + 0.2);
  r.render(scene, cam);

  overlay().innerHTML = '';
  if (!close && ui) {
    const t = (x, z, html, lift = 26, c = null, h = WALL) => tag(cam, [cellX(x), h, cellZ(z)], html, lift, c);
    t(11, 8.2, 'HABITAT<small>12 beds · shelter</small>', 14);
    t(10.5, 24, 'FARM VAULT<small>grow lamps, no night</small>', -20, null, 0);
    t(31, 7.2, 'DATA HALL<small>no flare damage</small>', 14);
    t(30.5, 24, 'WORKSHOP<small>parts and robots</small>', -20, null, 0);
    t(18, 2.2, 'STORE', 14);
    t(18, 23, 'REFUGE<small>sealed, own air</small>', -20, null, 0);
    t(23, 15, 'SHAFT<small>up to the pit floor</small>', 52, '#f0c33c', WALL + 7);
    t(2.5, 11, 'VOID FOUND<small>natural cavity · a free room</small>', 40, '#8fa8ff');
    t(43, 8, 'ILMENITE SEAM<small>rich ore in the wall</small>', 24, '#f0a040');
    t(41.5, 23, 'OLD SOIL LAYER<small>holds solar-wind gas</small>', 16, '#d8c27a');
    t(40, 4, 'TUNNEL · 4 cells · 16 m<small>roof OK · 40◆ · about 1 min</small>', 30, '#8fdcff');
    // HUD in the game's own style
    panel('<b>LEVEL 1</b> &nbsp;·&nbsp; 20 m down &nbsp;·&nbsp; <span style="color:#8fe07a">FLARE SHELTER: FULL</span>', innerWidth / 2 - 190, 64, 'font-size:15px');
    const res = ['<span style="color:#ffb14a">ϟ</span> +42 <span style="opacity:.5">/ 260 kW</span>', '◆ 410', '○ 870', '≈ 540', '↑ spoil 61%'];
    res.forEach((s, i) => panel(`<span class="m">${s}</span>`, 22 + i * 132, 18));
    const sel = panel('', 22, 330, 'background:none;border:0;box-shadow:none;padding:0');
    sel.innerHTML = ['SURFACE', 'LEVEL 1 · −20 m', 'LEVEL 2 · −45 m', 'LEVEL 3 · −80 m'].map((n, i) => `<div class="p btn ${i === 1 ? 'on' : ''}" style="position:static;margin-bottom:5px;width:190px">${n}${i === 3 ? ' <span style="opacity:.5">locked</span>' : ''}</div>`).join('') + '<div style="font-size:12px;color:#aeb8c6;margin-top:6px">[ and ] move up and down</div>';
    const tools = panel('', innerWidth / 2 - 265, innerHeight - 62, 'background:none;border:0;box-shadow:none;padding:0;display:flex;gap:6px');
    tools.innerHTML = ['TUNNEL [N]', 'ROOM', 'PILLAR', 'LINING', 'SOUND THE ROCK', 'BULKHEAD'].map((n, i) => `<div class="p ${i === 0 ? 'on' : ''}" style="position:static">${n}</div>`).join('');
    // the depth strip
    const s = panel('', innerWidth - 96, 300, 'padding:8px;width:74px;height:300px');
    s.innerHTML = `<svg width="56" height="282" viewBox="0 0 56 282" style="display:block">
      <rect x="0" y="0" width="56" height="40" fill="#8a8276"/><rect y="40" width="56" height="242" fill="#3b3a41"/>
      <rect y="178" width="56" height="12" fill="#8a5530"/>
      <path d="M6 12 L16 30 L34 30 L42 12" fill="#c89a5a"/>
      <rect x="23" y="28" width="6" height="222" fill="#f0c33c"/>
      <g fill="#f2f2ee"><rect x="6" y="84" width="44" height="9"/></g><g fill="#9aa3b0"><rect x="10" y="152" width="36" height="8"/><rect x="16" y="244" width="24" height="8" opacity=".4"/></g>
      <text x="28" y="78" fill="#fff" font-size="11" text-anchor="middle">L1</text><text x="28" y="146" fill="#c4ccd6" font-size="11" text-anchor="middle">L2</text><text x="28" y="238" fill="#8b93a0" font-size="11" text-anchor="middle">L3</text></svg>`;
  }
  return true;
}
