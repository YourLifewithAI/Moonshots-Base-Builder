// Underground mock-ups. Nothing in src/ changes: this page module imports the game's own
// building recipes, cel palette and ink, and draws concept scenes with its own renderer.
import { ghostGeometry, mountsFor, partGeometry, recipeGeometry } from '/src/buildings/recipes.ts';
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

/** One of the game's geometries as an inked cel view, placed by `matrix`. Its palette comes from the tag
 *  on `src` (userData.recipe, or userData.part for a wing or a dish). */
function celView(src, matrix, lit, cold) {
  const g = src.clone();
  g.userData = src.userData;
  g.setAttribute('color', celColors(src));
  g.setAttribute('iState', new THREE.InstancedBufferAttribute(new Float32Array([1, 0, 0, 1e6]), 4));
  g.setAttribute('iGlow', new THREE.InstancedBufferAttribute(new Float32Array([lit]), 1));
  g.setAttribute('iWarm', new THREE.InstancedBufferAttribute(new Float32Array([cold ? 0 : 1]), 1));
  g.setAttribute('iAlarm', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
  g.setAttribute('oDir', outlineDirs(src));
  const m = new THREE.InstancedMesh(g, CEL_BUILDING, 1);
  m.setMatrixAt(0, matrix);
  m.instanceMatrix.needsUpdate = true;
  m.frustumCulled = false;
  return inked(m);
}

/** The game's own building, whole: the recipe, a digger's boom and wheel, and its solar wings and dishes.
 *  `lit` turns the windows on. `tilt` tips a wing from flat towards +z, so that the cells face the camera.
 *  `mounted: false` leaves off the dish of a building that is under rock. */
export function building(id, x, y, z, { rot = 0, scale = 1, lit = 1, cold = false, maxH = 0, mounted = true, tilt = 0.85 } = {}) {
  // ghostGeometry has the rig, but it welds wings and dishes on in the building's colours, so where there
  // are any, they are drawn apart, each with its own palette, as the game does
  const mounts = mountsFor(id);
  const body = mounts.length ? recipeGeometry(id) : ghostGeometry(id);
  body.userData.recipe = id;                        // welding the rig on drops the tag the palette reads
  const pieces = [[body, new THREE.Matrix4()]];
  for (const { part, p, s } of mounted ? mounts : []) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), part === 'dish' ? Math.PI / 4 : tilt);
    pieces.push([partGeometry(part), new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(s, s, s))]);
  }
  let s = scale;
  if (maxH) {
    const h = Math.max(...pieces.map(([g, at]) => { g.computeBoundingBox(); return g.boundingBox.clone().applyMatrix4(at).max.y; }));
    if (h * s > maxH) s = maxH / h;
  }
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
  const place = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
  const group = new THREE.Group();
  for (const [g, at] of pieces) group.add(celView(g, place.clone().multiply(at), lit, cold));
  return group;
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
  const ink = new THREE.MeshBasicMaterial({ color: 0x0b0b0d, side: THREE.BackSide });
  const bodyInk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * k + 0.2, 0.42 * k + 0.2, 1.15 * k + 0.3, 12), ink);
  const headInk = new THREE.Mesh(new THREE.SphereGeometry(0.34 * k + 0.18, 12, 10), ink);
  bodyInk.position.copy(body.position); headInk.position.copy(head.position);
  g.add(body, head, bodyInk, headInk); g.position.set(x, y, z);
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
  // pillars left standing in the two widest rooms
  g[9][30] = 'p'; g[20][30] = 'p';
  return g;
}

const open = (ch) => ch !== '#' && ch !== 'o' && ch !== 'g' && ch !== 'p' && ch !== 'G';

export const FLOOR = { '.': 0x6f747d, X: 0x50545c, H: 0xb3a48c, F: 0x46553a, R: 0x8f8a80, S: 0x767079, D: 0x29354d, W: 0x6d6478, V: 0x4a4038 };

/** Is this rock within sight of anything dug or sounded? 1 = yes, 0 = unknown rock. */
export function known(g, x, z) {
  let best = 99;
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
    const ch = g[z + dz]?.[x + dx];
    if (ch && open(ch)) best = Math.min(best, Math.hypot(dx, dz));
  }
  return best < 4.2 + hash(x, z, 5) * 1.6;
}

export const cellX = (x) => (x - W / 2) * C;
export const cellZ = (z) => (z - D / 2) * C;

/** Build the rock, floors, walls and ink lines of a level into `scene`.
 *  `floorColors` overrides FLOOR entries. `cavity` ({x0, z0, x1, z1} in cells) leaves that block's 'V'
 *  and rock cells for naturalVoid() to draw. */
export function buildLevel(scene, g, { y = 0, wall = WALL, fog = true, clip = null, under = 0, floorColors = null, cavity = null } = {}) {
  const tops = new Soup(), walls = new Soup(), floors = new Soup(), ink = [];
  const paint = floorColors ? { ...FLOOR, ...floorColors } : FLOOR;
  const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < D && (!clip || clip(x, z));
  const rockish = (ch) => ch === '#' || ch === 'o' || ch === 'g' || ch === 'p' || ch === 'G';
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (!inside(x, z)) continue;
    const ch = g[z][x];
    if (cavity && (ch === 'V' || ch === '#') && x >= cavity.x0 && x <= cavity.x1 && z >= cavity.z0 && z <= cavity.z1) continue;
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
      const c = col(paint[ch] ?? 0x6f747d, ch === 'V' ? 0.75 + 0.5 * hash(x, z, 3) : 0.95 + 0.1 * hash(x, z, 3));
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

/** A solid rod between two points: a line that survives the page scaling the picture down. */
export function rod(scene, a, b, t, color, opacity = 1) {
  const p = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(p);
  const m = new THREE.Mesh(new THREE.BoxGeometry(t, v.length(), t), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
  m.position.copy(p).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); scene.add(m); return m;
}

export const CAGE = 6.5;

/** The shaft where it stops on a floor: a marked pad, the cage, and its steel frame. All three Level 1
 *  pictures and the deeper floors draw it with this, so that it looks the same everywhere. */
export function station(scene, y) {
  const x = cellX(23), z = cellZ(15), yel = 0xf0c33c;
  const block = (px, py, pz, w, h, d, color, ink) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon({ color }));
    m.position.set(px, py + h / 2, pz); scene.add(m);
    if (!ink) return;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0b0b0d })); e.position.copy(m.position); scene.add(e);
  };
  for (const [w, d, dx, dz] of [[16.2, 1.4, 0, -7.4], [16.2, 1.4, 0, 7.4], [1.4, 16.2, -7.4, 0], [1.4, 16.2, 7.4, 0]]) block(x + dx, y + 0.05, z + dz, w, 0.3, d, yel, false);
  block(x, y, z, 8, CAGE, 8, 0xd9a520, true);
  block(x, y, z + 4.05, 3.6, CAGE - 1.4, 0.3, 0x2b2f36, false);
  const h = WALL + 7, a = 5.2, post = [[-a, -a], [a, -a], [a, a], [-a, a]];
  post.forEach(([dx, dz], i) => {
    const [ex, ez] = post[(i + 1) % 4];
    rod(scene, [x + dx, y, z + dz], [x + dx, y + h, z + dz], 0.7, yel);
    rod(scene, [x + dx, y + h, z + dz], [x + ex, y + h, z + ez], 0.7, yel);
  });
}

/** A keyboard key, drawn as a key so that a bracket does not read as a typing slip. */
export const keyCap = (k) => `<span style="display:inline-block;min-width:28px;padding:0 6px;margin:0 2px;border:2px solid #c3ccd9;border-bottom-width:4px;border-radius:5px;text-align:center;font:700 19px/21px Consolas,monospace;color:#fff;vertical-align:1px">${k}</span>`;

/** Rooms, machines, people and lamps on a level. */
export function furnish(scene, g, { y = 0, lights = true, people = true, k = 1, hallLight = 0x5fb4ff, voidPeople = true, shaft = true } = {}) {
  const put = (id, x, z, o = {}) => scene.add(building(id, cellX(x), y, cellZ(z), { maxH: 8.5 * k, ...o }));
  // habitats and a lab
  put('habitat', 9.5, 10); put('habitat', 12.5, 10);
  put('lab', 17, 10.3, { scale: 0.95, mounted: false }); put('habitat', 19.5, 10);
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
  // shaft: the lit cage in its steel frame
  if (shaft) station(scene, y);
  // farm rows
  for (let i = 0; i < 6; i++) for (const zz of [17.6, 18.4, 22.6]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 1.6), toon({ color: 0x3f4a35 }));
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.55, 1.3), toon({ color: 0x86d147, emissive: 0x2c5a12 }));
    tray.position.set(cellX(7.6 + i * 1.05), y + 0.35, cellZ(zz)); leaf.position.set(tray.position.x, y + 0.95, tray.position.z);
    scene.add(tray, leaf);
  }
  // bunks in the hab, benches in the refuge
  const box = (x, z, c, w = 2, hh = 1.6, d = 2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), toon({ color: c })); m.position.set(cellX(x), y + hh / 2, cellZ(z)); scene.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x101114 })); e.position.copy(m.position); scene.add(e); };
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
    L(28.4, 10.4, hallLight, 230 * k, 44); L(28, 21, 0xd8c4ff, 170 * k, 42); L(18, 19.5, 0xffc682, 140 * k, 30);
    L(18, 4.5, 0xffd9a8, 90 * k, 28); L(23, 15, 0xffd070, 110 * k, 28); L(39, 5, 0xffa040, 150 * k, 30); L(3, 15, 0x9fb0e0, 35 * k, 34);
  }
  if (people) {
    const ppl = [[10.6, 11.2], [11.4, 10.2], [13.3, 11], [16.2, 11.3], [14.4, 14.4], [12, 14.4], [13, 19], [8, 22], [21.3, 14.4], [23.4, 20], [16, 18.6], [19.4, 21], [33.6, 14.4], [3.4, 16.4], [4.4, 14.4]];
    ppl.forEach(([x, z], i) => (voidPeople || x >= 7) && scene.add(person(cellX(x), y, cellZ(z), [0xf2efe6, 0xff9d3c, 0x8fd0ff, 0xf2efe6][i % 4])));
  }
}

export function keyLights(scene, { sun = 1.5, hemi = 0.75 } = {}) {
  const dir = new THREE.Vector3(-0.45, 0.75, 0.5).normalize();
  const l = new THREE.DirectionalLight(0xfff0dc, sun); l.position.copy(dir).multiplyScalar(300);
  scene.add(l, new THREE.HemisphereLight(0xaab8d8, 0x3a3026, hemi));
  celLight(dir);
}

/* ── The natural void: an irregular cavity off the main drift, behind a shut bulkhead ── */

/** The block of cells the cavity is drawn in, and its outline in cells. It starts and ends at the two
 *  jambs of the doorway in the drift's north side, so the last edge back to the first is the door. */
export const VOID_BLOCK = { x0: 0, z0: 4, x1: 6, z1: 13 };
const VOID_RIM = [[3, 14], [2.9, 13.1], [1.9, 12.7], [1.0, 11.7], [1.4, 10.6], [0.5, 9.5], [1.0, 8.2], [0.6, 7.0], [1.6, 6.2], [2.8, 6.5], [3.6, 5.4], [4.7, 5.9], [5.1, 6.8], [6.4, 7.5], [6.0, 8.7], [6.7, 9.8], [6.1, 10.9], [6.5, 11.9], [5.5, 12.4], [5.1, 13.1], [5, 14]];
const VOID_MID = [3.5, 9.4];

/** Level 1 as the pictures show it: levelPlan() with the drift run on to the west and the void
 *  opening off its north side, so that the shut door faces the camera. */
export function withVoid() {
  const g = levelPlan();
  for (let z = 9; z <= 21; z++) for (let x = 0; x <= 7; x++) if (g[z][x] === 'V') g[z][x] = '#';
  for (let x = 3; x <= 7; x++) g[14][x] = g[15][x] = '.';
  const inRim = (px, pz) => VOID_RIM.reduce((hit, [ax, az], i) => {
    const [bx, bz] = VOID_RIM[(i + 1) % VOID_RIM.length];
    return (az > pz) !== (bz > pz) && px < ax + (pz - az) / (bz - az) * (bx - ax) ? !hit : hit;
  }, false);
  for (let z = VOID_BLOCK.z0; z <= VOID_BLOCK.z1; z++) for (let x = VOID_BLOCK.x0; x <= VOID_BLOCK.x1; x++) if (inRim(x + 0.5, z + 0.5)) g[z][x] = 'V';
  g[13][3] = g[13][4] = 'V';
  // the shaft station: room round the cage where the two drifts cross, clear of the rooms' walls
  for (let z = 13; z <= 16; z++) for (let x = 21; x <= 24; x++) if (g[z][x] === '#') g[z][x] = '.';
  return g;
}

function voidOutline() {
  const out = [];
  VOID_RIM.forEach(([x, z], i) => {
    out.push([cellX(x), cellZ(z)]);
    const next = VOID_RIM[i + 1];
    if (!next) return;
    const dx = next[0] - x, dz = next[1] - z, len = Math.hypot(dx, dz), j = (hash(i, 41) - 0.5) * 0.42;
    out.push([cellX(x + dx / 2 - dz / len * j), cellZ(z + dz / 2 + dx / len * j)]);
  });
  return out;
}

export function naturalVoid(scene, g, { y = 0, wall = WALL } = {}) {
  const P = voidOutline(), B = VOID_BLOCK;
  const X0 = cellX(B.x0), X1 = cellX(B.x1 + 1), Z0 = cellZ(B.z0), Z1 = cellZ(B.z1 + 1);
  const mid = [cellX(VOID_MID[0]), cellZ(VOID_MID[1])];

  // the rock around it: the same cell tops as the rest of the level, with the cavity cut out by a mask
  const cv = document.createElement('canvas'); cv.width = 64 * (B.x1 - B.x0 + 1); cv.height = 64 * (B.z1 - B.z0 + 1);
  const c2 = cv.getContext('2d');
  c2.fillStyle = '#fff'; c2.fillRect(0, 0, cv.width, cv.height);
  c2.fillStyle = '#000'; c2.beginPath();
  P.forEach(([x, z], i) => c2[i ? 'lineTo' : 'moveTo']((x - X0) / (X1 - X0) * cv.width, (z - Z0) / (Z1 - Z0) * cv.height));
  c2.closePath(); c2.fill();
  const pos = [], cols = [], uv = [];
  for (let z = B.z0; z <= B.z1; z++) for (let x = B.x0; x <= B.x1; x++) {
    const c = col(known(g, x, z) ? 0x3d3a3a : 0x17181d, 0.9 + 0.2 * hash(x, z, 9));
    const x0 = cellX(x), x1 = x0 + C, z0 = cellZ(z), z1 = z0 + C;
    for (const [px, pz] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) {
      pos.push(px, y + wall, pz); cols.push(c.r, c.g, c.b); uv.push((px - X0) / (X1 - X0), 1 - (pz - Z0) / (Z1 - Z0));
    }
  }
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cap.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cap.computeVertexNormals();
  scene.add(new THREE.Mesh(cap, toon({ vertexColors: true, side: THREE.DoubleSide, alphaMap: new THREE.CanvasTexture(cv), alphaTest: 0.5 })));

  // a cool floor: flat, with broken patches and cracks so that it reads as rock and not water
  const flat = (pts, color, h) => {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))));
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })); m.position.y = y + h; scene.add(m);
  };
  flat(P, 0x17181f, 0.02);
  const cracks = [];
  [[2.2, 8.4, 1.3, 0x282a33], [4.8, 9.0, 1.1, 0x0d0e12], [2.4, 11.2, 1.0, 0x0d0e12], [4.6, 11.4, 0.9, 0x282a33], [3.6, 6.9, 0.8, 0x0d0e12], [3.4, 9.8, 1.2, 0x21232b]].forEach(([x, z, r, c], i) => {
    const pts = [0, 1, 2, 3, 4, 5].map((k) => { const a = k / 6 * Math.PI * 2 + hash(i, k, 61), q = r * (0.55 + 0.7 * hash(i, k, 62)) * C; return [cellX(x) + Math.cos(a) * q, cellZ(z) + Math.sin(a) * q]; });
    flat(pts, c, 0.04 + i * 0.004);
    cracks.push(pts[0][0], y + 0.09, pts[0][1], pts[1][0], y + 0.09, pts[1][1], pts[1][0], y + 0.09, pts[1][1], pts[2][0], y + 0.09, pts[2][1]);
  });
  scene.add(lines(cracks, 0x000000));
  // rough rock sides: three rings, pushed in unevenly, with no lining and no lip
  const walls = new Soup(), ink = [];
  const inward = (i, d) => { const [x, z] = P[i], l = Math.hypot(mid[0] - x, mid[1] - z); return i === 0 || i === P.length - 1 ? [x, z] : [x + (mid[0] - x) / l * d, z + (mid[1] - z) / l * d]; };
  const ring = (i, h) => { const [x, z] = inward(i, h === 2 ? 0 : h === 1 ? 0.4 + hash(i, 43) * 1.8 : 0.2 + hash(i, 44) * 1.1); return [x, y + [0.02, wall * (0.35 + 0.3 * hash(i, 45)), wall][h], z]; };
  for (let i = 0; i + 1 < P.length; i++) {
    for (let h = 0; h < 2; h++) {
      const a = ring(i, h), b = ring(i + 1, h), c = ring(i + 1, h + 1), d = ring(i, h + 1);
      const n = new THREE.Vector3(b[2] - a[2], 0, a[0] - b[0]).normalize();
      if (n.x * (mid[0] - a[0]) + n.z * (mid[1] - a[2]) < 0) n.negate();
      walls.quad(a, b, c, d, col(h ? 0x3c3d46 : 0x202128, 0.8 + 0.4 * hash(i, h, 46)), [n.x, 0.25, n.z]);
    }
    const t0 = ring(i, 2), t1 = ring(i + 1, 2);
    // the cool light catching the rim; the doorway edge (the last pair) has the bulkhead over it
    const u = new THREE.Vector3(...t0), v = new THREE.Vector3(...t1).sub(u);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.34, v.length() + 0.3, 0.34), new THREE.MeshBasicMaterial({ color: 0x8796c4 }));
    rim.position.copy(u).addScaledVector(v, 0.5); rim.position.y += 0.1; rim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); scene.add(rim);
    if (i % 3 === 0) { const a = ring(i, 0), m = ring(i, 1); ink.push(...a, ...m, ...m, ...t0); }
  }
  scene.add(walls.mesh(toon({ vertexColors: true, side: THREE.DoubleSide })), lines(ink, 0x0a0a0c));

  // fallen blocks, knocked out of true
  [[2.0, 7.7, 2.3], [2.8, 7.2, 1.2], [1.8, 10.9, 1.5], [5.4, 8.1, 1.9], [5.6, 10.4, 1.1], [2.5, 12.0, 1.4], [4.3, 6.8, 1.0], [4.7, 12.1, 0.9]].forEach(([x, z, r], i) => {
    const geo = new THREE.IcosahedronGeometry(r, 0), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const q = 0.55 + 0.8 * hash(Math.round(p.getX(k) * 10), Math.round(p.getY(k) * 10) + i, Math.round(p.getZ(k) * 10));
      p.setXYZ(k, p.getX(k) * q * 1.25, p.getY(k) * q * 0.7, p.getZ(k) * q);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, toon({ color: 0x44454e })); m.position.set(cellX(x), y + r * 0.3, cellZ(z)); m.rotation.y = hash(i, 52) * 6;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: 0x08090c }));
    e.position.copy(m.position); e.rotation.copy(m.rotation); scene.add(m, e);
  });
}

/** Rock tops for `n` cells all round the grid, so that these two pictures are rock to their edges. */
function surround(scene, g, n = 14) {
  const tops = new Soup();
  for (let z = -n; z < D + n; z++) for (let x = -n; x < W + n; x++) {
    if (x >= 0 && z >= 0 && x < W && z < D) continue;
    const c = col(known(g, x, z) ? 0x3d3a3a : 0x17181d, 0.9 + 0.2 * hash(x, z, 9));
    const x0 = cellX(x), x1 = x0 + C, z0 = cellZ(z), z1 = z0 + C;
    tops.quad([x0, WALL, z0], [x0, WALL, z1], [x1, WALL, z1], [x1, WALL, z0], c, [0, 1, 0]);
  }
  scene.add(tops.mesh(toon({ vertexColors: true, side: THREE.DoubleSide })));
}

/** A shut pressure door two cells wide: striped frame, steel leaf, red hand wheel. */
function bulkhead(scene, cx, z, { y = 0, wall = WALL } = {}) {
  const x0 = cellX(cx), x1 = cellX(cx + 2), xm = (x0 + x1) / 2;
  const add = (w, h, d, color, px, py, pz, ink = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon({ color, emissive: new THREE.Color(color).multiplyScalar(0.22) }));
    m.position.set(px, py, pz); scene.add(m);
    if (ink) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0b0b0d })); e.position.copy(m.position); scene.add(e); }
  };
  const top = wall + 1.5, stripe = (i) => (i % 2 ? 0x17191d : 0xf5c531);
  add(x1 - x0 - 1.4, wall + 0.8, 1.1, 0xc3cad2, xm, y + (wall + 0.8) / 2, z, true);
  for (const px of [x0 + 0.55, x1 - 0.55]) for (let i = 0; i < 6; i++) add(1.3, top / 6, 1.9, stripe(i), px, y + (i + 0.5) * top / 6, z);
  for (let i = 0; i < 9; i++) add((x1 - x0) / 9, 1.5, 2.0, stripe(i), x0 + (i + 0.5) * (x1 - x0) / 9, y + top, z);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.38, 8, 24), new THREE.MeshBasicMaterial({ color: 0xe8483a }));
  wheel.position.set(xm, y + 3.4, z + 0.95); scene.add(wheel);
  add(3.3, 0.38, 0.3, 0xe8483a, xm, y + 3.4, z + 0.9); add(0.38, 3.3, 0.3, 0xe8483a, xm, y + 3.4, z + 0.9);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a48 }));
  lamp.position.set(xm, y + top + 1.2, z); scene.add(lamp);
}

/** Level 1's two shut doors: to the void, and across the refuge doorway. */
export function bulkheads(scene, o) {
  bulkhead(scene, 3, cellZ(14) + 0.4, o);
  bulkhead(scene, 17, cellZ(16) + 1.3, o);
}

/* ── Framing and in-picture interface for the two Level 1 pictures ── */

/** Place the camera so that `pts` just fill the screen rectangle `box` ([left, top, right, bottom] px). */
function frame(cam, pts, box, pitch, az) {
  const t = new THREE.Vector3(), v = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ray = new THREE.Raycaster();
  let d = 400;
  const onGround = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); return ray.ray.intersectPlane(ground, new THREE.Vector3()); };
  for (let i = 0; i < 12; i++) {
    orbit(cam, [t.x, 0, t.z], d, pitch, az);
    let a = 1e9, b = 1e9, c = -1e9, e = -1e9;
    for (const p of pts) { v.set(...p).project(cam); const X = (v.x + 1) / 2 * innerWidth, Y = (1 - v.y) / 2 * innerHeight; a = Math.min(a, X); c = Math.max(c, X); b = Math.min(b, Y); e = Math.max(e, Y); }
    const have = onGround((a + c) / 2, (b + e) / 2), want = onGround((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
    const s = Math.max((c - a) / (box[2] - box[0]), (e - b) / (box[3] - box[1]));
    t.add(have.sub(want)); d *= s;
  }
  orbit(cam, [t.x, 0, t.z], d, pitch, az);
}

function cellCorners(g, chars, keep = () => true) {
  const pts = [];
  g.forEach((row, z) => row.forEach((ch, x) => {
    if (!chars.includes(ch) || !keep(x, z)) return;
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) pts.push([cellX(x + dx), 0, cellZ(z + dz)], [cellX(x + dx), WALL, cellZ(z + dz)]);
  }));
  return pts;
}

/** The tunnel being placed: four cells of corridor, as wide and as deep as the one it continues, in blue. */
function tunnelGhost(scene) {
  const x0 = cellX(38), x1 = cellX(42), z0 = cellZ(4), z1 = cellZ(6), h = WALL, t = 0.55;
  const add = (w, hh, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); scene.add(m); };
  add(x1 - x0, 0.1, z1 - z0, 0x3fbcff, (x0 + x1) / 2, 0.1, (z0 + z1) / 2);        // floor
  add(x1 - x0, h, 0.1, 0x1c8fe0, (x0 + x1) / 2, h / 2, z0 + 0.05);               // far side
  add(0.1, h, z1 - z0, 0x1571b8, x1 - 0.05, h / 2, (z0 + z1) / 2);               // the new face
  const line = 0xe4fbff;
  for (const z of [z0, z1]) add(x1 - x0 + t, t, t, line, (x0 + x1) / 2, h + 0.15, z);
  add(t, t, z1 - z0, line, x1, h + 0.15, (z0 + z1) / 2);
  add(x1 - x0, t, t, line, (x0 + x1) / 2, 0.35, z0 + t / 2);
  for (let i = 0; i < 4; i++) {                                                   // the four cells
    const x = x0 + i * C;
    add(t, h, t, line, x, h / 2, z0 + t / 2);
    add(t, 0.2, z1 - z0, line, x, 0.2, (z0 + z1) / 2);
  }
  add(t, h, t, line, x1, h / 2, z0 + t / 2);
}

const screenAt = (cam, x, z, h) => { const v = new THREE.Vector3(cellX(x), h, cellZ(z)).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };

/** Floor buttons, resources, tool bar, depth strip and room labels, at a size that survives the page's 65%. */
function playInterface(cam) {
  const o = overlay();
  o.classList.add('big'); o.innerHTML = '';
  const st = document.createElement('style');
  st.textContent = `#uc-overlay.big .p { font-size:22px; padding:8px 13px; line-height:28px; }
    #uc-overlay.big .lab { position:absolute; transform:translate(-50%,-50%); background:rgba(17,20,25,.95); border:2px solid #6d7684; padding:5px 11px; font-size:22px; line-height:26px; font-weight:700; letter-spacing:.04em; white-space:nowrap; text-align:center; }
    #uc-overlay.big .lab small { display:block; font-weight:400; font-size:20px; line-height:25px; letter-spacing:0; color:#c3ccd9; }`;
  o.appendChild(st);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', innerWidth); svg.setAttribute('height', innerHeight);
  svg.style.cssText = 'position:absolute;left:0;top:0';
  o.appendChild(svg);

  /** A label whose centre is at (lx, ly) px, with a leader to the cell point (x, z) at height h. */
  const label = (x, z, h, lx, ly, html, color = '#6d7684') => {
    const [ax, ay] = screenAt(cam, x, z, h);
    const line = (w, c) => { const l = document.createElementNS(svg.namespaceURI, 'line'); for (const [k, v] of [['x1', ax], ['y1', ay], ['x2', lx], ['y2', ly], ['stroke', c], ['stroke-width', w]]) l.setAttribute(k, v); svg.appendChild(l); };
    line(5, 'rgba(0,0,0,.7)'); line(2, color === '#6d7684' ? '#e9edf2' : color);
    const dot = document.createElementNS(svg.namespaceURI, 'circle');
    for (const [k, v] of [['cx', ax], ['cy', ay], ['r', 5], ['fill', color === '#6d7684' ? '#e9edf2' : color], ['stroke', '#000']]) dot.setAttribute(k, v);
    svg.appendChild(dot);
    const d = document.createElement('div'); d.className = 'lab';
    d.style.cssText = `left:${lx}px;top:${ly}px;border-color:${color}`; d.innerHTML = html; o.appendChild(d);
  };
  const at = (x, z, h = 0) => screenAt(cam, x, z, h).map(Math.round);
  const put = (x, z, h, dx, dy, html, color, from = [x, z]) => { const [px, py] = at(from[0], from[1], h); label(x, z, h, px + dx, py + dy, html, color); };

  put(10.6, 8.4, WALL, -18, -62, 'HABITAT<small>12 beds · shelter</small>');
  put(16.4, 3.4, WALL, -118, -4, 'STORE');
  put(30.2, 7.2, WALL, -96, -92, 'DATA HALL<small>no flare damage</small>');
  put(10.55, 21.3, 0, 0, 52, 'FARM VAULT<small>grow lamps, no night</small>', undefined, [10.5, 24]);
  put(17.6, 21.2, 0, 26, 52, 'REFUGE<small>sealed, own air</small>', undefined, [18.3, 23]);
  put(30.3, 21.4, 0, 0, 52, 'WORKSHOP<small>parts and robots</small>', undefined, [30.5, 24]);
  put(23.2, 15.4, WALL + 6, 128, 46, 'SHAFT<small>up to the pit floor</small>', '#f0c33c');
  put(3.4, 6.6, WALL, -6, -88, 'VOID FOUND<small>natural cavity, no air</small>', '#8fa8ff');
  put(3.2, 14.1, WALL, -60, 96, 'BULKHEAD SHUT', '#f5c531');
  put(38.2, 8.3, WALL, 58, 60, 'ILMENITE SEAM<small>rich ore in the wall</small>', '#f0a040');
  put(41.4, 4.2, WALL, 147, -9, 'TUNNEL · 16 m<small>4 cells · roof OK<br>40◆ · about 1 min</small>', '#8fdcff');

  // the pointer that is dragging the new tunnel out
  const [cx, cy] = at(41.9, 5.1, WALL);
  const cur = document.createElementNS(svg.namespaceURI, 'path');
  cur.setAttribute('d', `M${cx} ${cy}l0 40l10 -9l8 18l11 -5l-8 -17l14 -1z`);
  cur.setAttribute('fill', '#fff'); cur.setAttribute('stroke', '#000'); cur.setAttribute('stroke-width', 2.5); cur.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(cur);

  // HUD in the game's own style
  const bare = 'background:none;border:0;box-shadow:none;padding:0;';
  const res = panel('', 18, 14, bare + 'display:flex;gap:8px');
  res.innerHTML = ['<span style="color:#ffb14a">ϟ</span> +42 <span style="opacity:.55">/ 260 kW</span>', '◆ 410', '○ 870', '≈ 540', '▲ rock heap 61% full'].map((s) => `<div class="p m" style="position:static">${s}</div>`).join('');
  panel('<b>LEVEL 1</b> &nbsp;·&nbsp; 20 m down &nbsp;·&nbsp; <span style="color:#8fe07a">SAFE FROM FLARES</span>', 0, 14, 'left:auto;right:18px;font-size:24px');
  const sel = panel('', 18, innerHeight - 306, bare);
  sel.innerHTML = ['SURFACE', 'LEVEL 1 · −20 m', 'LEVEL 2 · −45 m', 'LEVEL 3 · −80 m'].map((n, i) => `<div class="p ${i === 1 ? 'on' : ''}" style="position:static;margin-bottom:5px;width:266px">${n}${i === 3 ? ' <span style="opacity:.5">locked</span>' : ''}</div>`).join('') + '<div style="font-size:21px;color:#c3ccd9;margin-top:4px">Keys ' + keyCap('[') + ' and ' + keyCap(']') + ' change floor</div>';
  const tools = panel('', 0, innerHeight - 62, bare + 'left:50%;transform:translateX(-50%);display:flex;gap:8px');
  tools.innerHTML = ['TUNNEL [N]', 'ROOM', 'PILLAR', 'LINING', 'SURVEY THE ROCK', 'BULKHEAD'].map((n, i) => `<div class="p ${i === 0 ? 'on' : ''}" style="position:static">${n}</div>`).join('');

  // the depth strip: the drawing on the left, the words beside it
  const s = panel('', innerWidth - 164, 288, 'padding:10px;width:150px;height:322px');
  const floorMark = (y, name, m, fill, bar) => `<rect x="2" y="${y - 5}" width="40" height="10" fill="${bar}"/><text x="52" y="${y - 1}" fill="${fill}" font-size="22" font-weight="700">${name}</text><text x="52" y="${y + 21}" fill="${fill}" font-size="20">${m}</text>`;
  s.innerHTML = `<svg width="128" height="300" viewBox="0 0 128 300" style="display:block">
    <rect x="0" y="0" width="44" height="42" fill="#8a8276"/><rect y="42" width="44" height="258" fill="#3b3a41"/>
    <path d="M4 12 L12 32 L32 32 L40 12" fill="#c89a5a"/>
    <rect x="19" y="30" width="6" height="236" fill="#f0c33c"/>
    <text x="52" y="22" fill="#c3ccd9" font-size="20">surface</text>
    ${floorMark(94, 'L1', '20 m', '#ffffff', '#f2f2ee')}
    ${floorMark(168, 'L2', '45 m', '#b4bdc9', '#9aa3b0')}
    ${floorMark(262, 'L3', '80 m', '#868e9b', '#63666e')}</svg>`;
}

/* ── Picture: what you see in play on Level 1 ─────────────────────────── */
export function renderLevel({ close = false, ui = true } = {}) {
  const r = renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c10);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 3000);
  const g = withVoid();
  // no tunnel is being placed in the close view, so its planned cells are plain rock there
  if (close) for (const row of g) row.forEach((ch, x) => { if (ch === 'G') row[x] = '#'; });
  // the data hall is steel here, so that the blue in these pictures means the new tunnel or the void
  buildLevel(scene, g, { cavity: VOID_BLOCK, floorColors: { D: 0x4a4e57 } });
  furnish(scene, g, { hallLight: 0x97a3ba, voidPeople: false });
  naturalVoid(scene, g);
  bulkheads(scene);
  surround(scene, g);
  scene.add(person(cellX(6.1), 0, cellZ(14.35), 0xff9d3c));
  keyLights(scene, close ? { sun: 1.75, hemi: 0.95 } : {});

  if (close) {
    const pts = [...cellCorners(g, '.HFRSD', (x) => x >= 3 && x <= 35), ...voidOutline().map(([x, z]) => [x, WALL, z])];
    frame(cam, pts, [14, 12, innerWidth - 14, innerHeight - 12], 50, Math.PI / 2 + 0.24);
  } else {
    tunnelGhost(scene);
    const pts = [...cellCorners(g, '.HFRSDWG'), ...voidOutline().map(([x, z]) => [x, WALL, z])];
    frame(cam, pts, [86, 122, 1434, 742], 56, Math.PI / 2 + 0.11);
  }
  r.render(scene, cam);

  overlay().innerHTML = '';
  if (!close && ui) playInterface(cam);
  return true;
}
