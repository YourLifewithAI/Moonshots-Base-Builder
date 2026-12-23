// The other underground mock-ups: stacked levels, side section, sounded caverns, free dig.
let THREE, U;
export function init(T, u) { THREE = T; U = u; }

const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const edges = (mesh, color = 0x0b0b0d, angle = 30) => {
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle), new THREE.LineBasicMaterial({ color }));
  e.position.copy(mesh.position); e.rotation.copy(mesh.rotation); e.scale.copy(mesh.scale);
  return e;
};
const box = (scene, x, y, z, w, h, d, color, ink = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), U.toon({ color }));
  m.position.set(x, y + h / 2, z); scene.add(m); if (ink) scene.add(edges(m)); return m;
};

/* ───────── U1: the base as stacked floors ───────── */

function levelTwo() {
  const g = Array.from({ length: U.D }, () => new Array(U.W).fill('#'));
  const fill = (x0, z0, x1, z1, ch) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (g[z]?.[x] !== undefined) g[z][x] = ch; };
  fill(4, 14, 43, 15, '.'); fill(22, 6, 23, 24, '.');
  for (const x of [8, 14, 30, 36]) { fill(x, 6, x + 1, 13, '.'); fill(x, 16, x + 1, 23, '.'); }   // room-and-pillar headings
  fill(8, 9, 15, 10, '.'); fill(30, 19, 37, 20, '.');
  fill(16, 17, 20, 22, 'W'); fill(17, 16, 18, 16, '.');
  fill(25, 7, 28, 12, 'S'); fill(26, 13, 27, 13, '.');
  for (let z = 0; z < U.D; z++) for (let x = 0; x < U.W; x++) if (g[z][x] === '#' && Math.abs((z - 4) - (x - 8) * 0.45) < 2.2 + U.hash(x, z)) g[z][x] = 'o';
  return g;
}

function levelThree() {
  const g = Array.from({ length: U.D }, () => new Array(U.W).fill('#'));
  const fill = (x0, z0, x1, z1, ch) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (g[z]?.[x] !== undefined) g[z][x] = ch; };
  fill(22, 14, 23, 15, '.'); fill(16, 14, 21, 15, '.'); fill(24, 14, 27, 15, '.');
  // a long natural tube crossing the level
  for (let x = 0; x < U.W; x++) {
    const c = 22 - x * 0.34 + Math.sin(x * 0.28) * 3;
    for (let z = 0; z < U.D; z++) if (Math.abs(z - c) < 2.6 + U.hash(x, z, 3) * 1.2 && (x < 16 || x > 27)) g[z][x] = 'V';
  }
  for (let z = 0; z < U.D; z++) for (let x = 30; x < U.W; x++) if (g[z][x] === '#' && Math.hypot(x - 37, (z - 22) * 1.3) < 5 + U.hash(x, z, 4) * 2) g[z][x] = 'g';
  return g;
}

function slabBase(scene, y, thick, tint) {
  const w = U.W * U.C, d = U.D * U.C;
  const shade = [0.72, 1.0];
  const face = (px, pz, ww, rotY, s) => {
    const bands = [[0, 0.45, tint], [0.45, 0.6, 0x7a5a34], [0.6, 1, 0x34333a]];
    for (const [a, b, c] of bands) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, (b - a) * thick), new THREE.MeshBasicMaterial({ color: col(c, s) }));
      m.position.set(px, y - (a + b) / 2 * thick, pz); m.rotation.y = rotY; scene.add(m);
    }
  };
  face(0, d / 2, w, 0, shade[1]); face(w / 2, 0, d, Math.PI / 2, shade[0]); face(-w / 2, 0, d, -Math.PI / 2, shade[0]);
  scene.add(U.lines([-w / 2, y, d / 2, w / 2, y, d / 2, w / 2, y, d / 2, w / 2, y, -d / 2, w / 2, y - thick, d / 2, w / 2, y - thick, -d / 2, -w / 2, y - thick, d / 2, w / 2, y - thick, d / 2, w / 2, y, d / 2, w / 2, y - thick, d / 2, -w / 2, y, d / 2, -w / 2, y - thick, d / 2], 0x0b0b0d));
}

/** The surface tier: ground, a terraced pit, the shaft head on its floor, a few buildings. */
function surfaceTier(scene, y) {
  const w = U.W * U.C, d = U.D * U.C;
  const px = U.cellX(23), pz = U.cellZ(15);       // the pit sits over the shaft
  const benches = 6, step = 2.2;
  const radius = (i) => 34 - i * 4;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -d / 2); shape.lineTo(w / 2, -d / 2); shape.lineTo(w / 2, d / 2); shape.lineTo(-w / 2, d / 2); shape.lineTo(-w / 2, -d / 2);
  const ring = (r) => { const pts = []; for (let k = 0; k < 20; k++) { const a = -k / 20 * Math.PI * 2; pts.push(new THREE.Vector2(px + Math.cos(a) * r, -(pz + Math.sin(a) * r * 0.82))); } return pts; };
  shape.holes.push(new THREE.Path(ring(radius(0))));
  const flat = (s, color, yy) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), U.toon({ color, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = yy; scene.add(m); return m; };
  flat(shape, 0x9d968a, y);
  for (let i = 0; i < benches; i++) {
    const s = new THREE.Shape(ring(radius(i)));
    if (i < benches - 1) s.holes.push(new THREE.Path(ring(radius(i + 1))));
    const yy = y - (i + 1) * step;
    flat(s, i % 2 ? 0xa8823f : 0xc29a63, yy);
    const r = ring(radius(i)), pos = [];
    for (let k = 0; k < r.length; k++) {
      const a = r[k], b = r[(k + 1) % r.length];
      pos.push(a.x, yy, -a.y, b.x, yy, -b.y, b.x, yy + step, -b.y, a.x, yy, -a.y, b.x, yy + step, -b.y, a.x, yy + step, -a.y);
      scene.add(U.lines([a.x, yy + step, -a.y, b.x, yy + step, -b.y], 0x2a2116));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, U.toon({ color: 0x8a6a38, side: THREE.DoubleSide })));
  }
  // craters on the plain
  for (let i = 0; i < 60; i++) {
    const x = (U.hash(i, 1) - 0.5) * w, z = (U.hash(i, 2) - 0.5) * d, r = 1 + U.hash(i, 3) ** 3 * 6;
    if (Math.hypot(x - px, z - pz) < 42 + r || Math.abs(x) > w / 2 - r || Math.abs(z) > d / 2 - r) continue;
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x8a8478 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.05, z); scene.add(m);
    const rim = new THREE.Mesh(new THREE.RingGeometry(r, r * 1.22, 20), new THREE.MeshBasicMaterial({ color: 0xbab3a6 })); rim.rotation.x = -Math.PI / 2; rim.position.set(x, y + 0.06, z); scene.add(rim);
  }
  const put = (id, x, z, o = {}) => scene.add(U.building(id, x, y, z, { lit: 0, scale: 1.25, ...o }));
  put('lander', -58, 10, { scale: 1.2 });
  put('solar', -74, -22); put('solar', -60, -28); put('solar', -46, -34); put('battery', -38, -16);
  put('smelter', 56, -24); put('refinery', 64, 6); put('storageYard', 50, 30); put('relayMast', -76, 36);
  put('roboticsBay', -44, 38); put('massDriver', 6, -48, { scale: 1.1 });
  // shaft head on the pit floor
  shaftHead(scene, px, y - benches * step, pz, 1);
  slabBase(scene, y, 10, 0x8f877a);
}

export function shaftHead(scene, x, y, z, k = 1) {
  const h = 17 * k, a = 5 * k, b = 1.8 * k;
  const P = [[-a, -a], [a, -a], [a, a], [-a, a]], Q = [[-b, -b], [b, -b], [b, b], [-b, b]];
  const beam = (p, q, t = 0.55 * k, color = 0xe8b422) => {
    const v = new THREE.Vector3().subVectors(q, p), m = new THREE.Mesh(new THREE.BoxGeometry(t, v.length(), t), U.toon({ color }));
    m.position.copy(p).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); scene.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x17130a })); e.position.copy(m.position); e.quaternion.copy(m.quaternion); scene.add(e);
  };
  const at = (xx, yy, zz) => new THREE.Vector3(x + xx, y + yy, z + zz);
  for (let i = 0; i < 4; i++) beam(at(P[i][0], 0, P[i][1]), at(Q[i][0], h, Q[i][1]));
  for (const f of [0.33, 0.66, 1]) for (let i = 0; i < 4; i++) {
    const L = (c) => at(P[c][0] + (Q[c][0] - P[c][0]) * f, h * f, P[c][1] + (Q[c][1] - P[c][1]) * f);
    beam(L(i), L((i + 1) % 4), 0.3 * k);
  }
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(2.1 * k, 0.35 * k, 8, 24), U.toon({ color: 0x3a3f46 }));
  wheel.position.set(x, y + h + 1.6 * k, z); scene.add(wheel);
  scene.add(U.lines([x - 2.1 * k, y + h + 1.6 * k, z, x + 2.1 * k, y + h + 1.6 * k, z, x, y + h - 0.5 * k, z, x, y + h + 3.7 * k, z], 0x3a3f46));
  // hoist house and pressure lock
  box(scene, x + 9 * k, y, z - 1 * k, 6 * k, 4.2 * k, 6 * k, 0xd8d4ca);
  box(scene, x + 9 * k, y + 4.2 * k, z - 1 * k, 6.6 * k, 0.8 * k, 6.6 * k, 0xd9772b);
  scene.add(U.lines([x, y + h + 3.6 * k, z, x + 9 * k, y + 5 * k, z - 1 * k], 0x23272e));
  box(scene, x, y, z, 6 * k, 3.4 * k, 6 * k, 0xc9ccd1);
  box(scene, x, y, z + 3.05 * k, 2.4 * k, 2.8 * k, 0.3 * k, 0x2b2f36);
}

export function renderExploded() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c10);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 6000);
  const gap = 78;
  surfaceTier(scene, 0);
  const g1 = U.levelPlan();
  U.buildLevel(scene, g1, { y: -gap, fog: true }); U.furnish(scene, g1, { y: -gap, lights: false, people: false }); slabBase(scene, -gap, 8, 0x59524c);
  const g2 = levelTwo();
  U.buildLevel(scene, g2, { y: -2 * gap }); slabBase(scene, -2 * gap, 8, 0x4a4448);
  const put2 = (id, x, z, o = {}) => scene.add(U.building(id, U.cellX(x), -2 * gap, U.cellZ(z), { maxH: 9, ...o }));
  put2('smelter', 18.5, 20); put2('storageYard', 27, 10); put2('excavator', 9, 8, { scale: 1.2 }); put2('excavator', 36.5, 21, { scale: 1.2 }); put2('excavator', 15, 7, { scale: 1.2 });
  const g3 = levelThree();
  U.buildLevel(scene, g3, { y: -3 * gap }); slabBase(scene, -3 * gap, 8, 0x3c3a42);
  // the shaft through all of them
  const sx = U.cellX(23), sz = U.cellZ(15);
  for (const [a, b] of [[-12, -gap + 8], [-gap - 8, -2 * gap + 8], [-2 * gap - 8, -3 * gap + 8]]) {
    for (const [dx, dz] of [[-2.6, 2.6], [2.6, 2.6], [2.6, -2.6], [-2.6, -2.6]]) scene.add(U.lines([sx + dx, a, sz + dz, sx + dx, b, sz + dz], 0xf0c33c));
    const m = new THREE.Mesh(new THREE.BoxGeometry(5.2, a - b, 5.2), new THREE.MeshBasicMaterial({ color: 0xf0c33c, transparent: true, opacity: 0.2, depthWrite: false }));
    m.position.set(sx, (a + b) / 2, sz); scene.add(m);
  }
  U.keyLights(scene, { sun: 1.7, hemi: 0.95 });
  for (const [x, z, c, y] of [[11, 10, 0xffc682, -gap], [31, 10, 0x5fb4ff, -gap], [10, 20, 0x9dff6a, -gap], [18, 20, 0xffa040, -2 * gap], [23, 15, 0xffd070, -3 * gap], [6, 20, 0x8fa8ff, -3 * gap], [13, 17, 0x8fa8ff, -3 * gap], [33, 11, 0x8fa8ff, -3 * gap], [41, 7, 0x8fa8ff, -3 * gap], [37, 22, 0xd8c27a, -3 * gap]]) {
    const l = new THREE.PointLight(c, 220, 50, 1.3); l.position.set(U.cellX(x), y + 14, U.cellZ(z)); scene.add(l);
  }
  U.orbit(cam, [-14, -1.5 * gap + 14, 0], 1140, 31, Math.PI / 2 + 0.42);
  r.render(scene, cam);
  U.overlay().innerHTML = '';
  const left = (y, html, c) => {
    const v = new THREE.Vector3(-U.W * U.C / 2, y, U.D * U.C / 2).project(cam);
    const X = (v.x + 1) / 2 * innerWidth, Y = (1 - v.y) / 2 * innerHeight;
    U.panel(html, 24, Y - 62, `width:${Math.max(200, X - 60)}px;white-space:normal;border-left:4px solid ${c};font-size:14px;line-height:1.35`);
  };
  left(0, '<b style="font-size:16px">SURFACE</b><br>The pit reaches rock. A shaft head goes on its floor.', '#c29a63');
  left(-gap, '<b style="font-size:16px">LEVEL 1 · −20 m</b><br>Live here: homes, farm, data hall, workshop. Safe from flares.', '#8fe07a');
  left(-2 * gap, '<b style="font-size:16px">LEVEL 2 · −45 m</b><br>Mine here: headings follow the ilmenite, pillars hold the roof.', '#f0a040');
  left(-3 * gap, '<b style="font-size:16px">LEVEL 3 · −80 m</b><br>Deep finds: a natural tube, old buried soil. Unlocked late.', '#8fa8ff');
  return true;
}

/* ───────── U2: the cut (side section) ───────── */

export function renderCut() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060a);
  const W = 232, H = W * innerHeight / innerWidth, top = 28;
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, top, top - H, 1, 2000);
  cam.position.set(0, 0, 600); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const flat = (pts, color, z = 0) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color })); m.position.z = z; scene.add(m); return m;
  };
  const line = (pts, color, z = 0.5) => { const p = []; for (let i = 0; i + 1 < pts.length; i++) p.push(pts[i][0], pts[i][1], z, pts[i + 1][0], pts[i + 1][1], z); scene.add(U.lines(p, color)); };
  // the ground surface with the pit on the left
  const pit = [[-86, 0], [-80, -2], [-76, -2], [-72, -4.5], [-68, -4.5], [-64, -7], [-60, -7], [-56, -9.5], [-52, -9.5], [-48, -12.5], [-26, -12.5], [-22, -9], [-14, -5], [-8, 0]];
  const surf = [[-118, 0], ...pit, [118, 0]];
  const wavy = (y, a, k) => { const pts = []; for (let x = -118; x <= 118; x += 4) pts.push([x, y + Math.sin(x * k) * a + (U.hash(x, y) - 0.5) * a * 0.7]); return pts; };
  flat([...surf, [118, -110], [-118, -110]], 0x9d9486);
  const layer = (y, a, k, color, z) => flat([...wavy(y, a, k), [118, -110], [-118, -110]], color, z);
  layer(-14, 1.4, 0.11, 0x6e4f36, 0.01);           // old soil
  layer(-16.5, 1.4, 0.11, 0x55535a, 0.02);         // fractured basalt
  layer(-36, 2.2, 0.07, 0x45444c, 0.03);           // basalt flow
  layer(-52, 2.0, 0.05, 0x9a5a2a, 0.04);           // ilmenite-rich flow
  layer(-57, 2.0, 0.05, 0x3a3941, 0.05);
  layer(-72, 1.8, 0.09, 0x6d5434, 0.06);           // buried soil
  layer(-74.5, 1.8, 0.09, 0x2e2e37, 0.07);
  for (let i = 0; i < 520; i++) {                  // stones and cracks
    const x = (U.hash(i, 11) - 0.5) * 230, y = -3 - U.hash(i, 12) * 100, s = 0.3 + U.hash(i, 13) ** 4 * 2.2;
    if (x > -86 && x < -8 && y > -14) continue;
    flat([[x, y], [x + s, y + s * 0.3], [x + s * 0.7, y + s], [x - s * 0.2, y + s * 0.6]], U.hash(i, 14) > 0.5 ? 0x26262c : (y > -13 ? 0xc0b8a8 : 0x6a6870), 0.1);
  }
  line(surf, 0x17140f, 0.6);
  for (let i = 1; i < 6; i++) line([[pit[i * 2 - 1][0], pit[i * 2 - 1][1]], [pit[i * 2][0], pit[i * 2][1]]], 0x4a3a20, 0.6);
  // carved space
  const cave = (x, y, w, h, color = 0x17171d, z = 1) => {
    flat([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], color, z);
    flat([[x, y - 0.9], [x + w, y - 0.9], [x + w, y], [x, y]], 0x8b8f96, z + 0.1);
    line([[x, y - 0.9], [x + w, y - 0.9], [x + w, y + h], [x, y + h], [x, y - 0.9]], 0x08080a, z + 0.3);
  };
  const sx = -37;
  cave(sx - 3, -86, 6, 73.5, 0x1c1b22);
  for (let y = -84; y < -14; y += 3) line([[sx - 3, y], [sx + 3, y]], 0x4b4a52, 1.6);
  line([[sx - 2.2, -86], [sx - 2.2, -12.5]], 0xf0c33c, 1.8); line([[sx + 2.2, -86], [sx + 2.2, -12.5]], 0xf0c33c, 1.8);
  flat([[sx - 2.6, -30], [sx + 2.6, -30], [sx + 2.6, -24.8], [sx - 2.6, -24.8]], 0xc89622, 2);
  const gallery = (y, x0, x1) => cave(x0, y, x1 - x0, 3.6, 0x2a2931, 1.2);
  gallery(-30, -100, 96); gallery(-49, -74, 106); gallery(-86, -37, 70);
  const room = (id, x, y, w, h, color, o = {}) => {
    cave(x, y, w, h, color, 1.4);
    if (id) { const b = U.building(id, x + w / 2, y, 4, { maxH: h - 1.2, ...o }); scene.add(b); }
  };
  // level 1: home
  room('habitat', -98, -30, 18, 11, 0x4a3b2c); room('habitat', -77, -30, 18, 11, 0x4a3b2c);
  room('hydroponics', -24, -30, 26, 11, 0x1f3319, { rot: Math.PI / 2 });
  for (let i = 0; i < 6; i++) for (const yy of [-29.6, -27.6]) if (i < 2 || i > 3) { flat([[-23 + i * 4, yy], [-20 + i * 4, yy], [-20 + i * 4, yy + 0.7], [-23 + i * 4, yy + 0.7]], 0x3f4a35, 6); flat([[-22.8 + i * 4, yy + 0.7], [-20.2 + i * 4, yy + 0.7], [-20.8 + i * 4, yy + 1.6], [-22.2 + i * 4, yy + 1.6]], 0x86d147, 6); } room('lab', 6, -30, 19, 11, 0x3a3326);
  room('serverMonolith', 29, -30, 11, 11, 0x1a2540, { cold: true }); room('serverMonolith', 41.5, -30, 11, 11, 0x1a2540, { cold: true });
  room('partsFab', 58, -30, 22, 11, 0x2e2938); room(null, 84, -30, 16, 11, 0x17171d);
  // level 2: make
  room('excavator', 88, -49, 18, 9, 0x241a12, { rot: -Math.PI / 2 }); room('smelter', 18, -49, 26, 12, 0x3a2416); room('storageYard', -2, -49, 16, 10, 0x2a2830); room('excavator', -74, -49, 15, 9, 0x241a12, { rot: Math.PI / 2 });
  // level 3: a void and the deep soil
  const blob = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; const k = 1 + (U.hash(i, 31) - 0.5) * 0.35; blob.push([62 + Math.cos(a) * 22 * k, -79 + Math.sin(a) * 9 * k]); }
  flat(blob, 0x121219, 1.5); line([...blob, blob[0]], 0x8fa8ff, 2);
  room('reactor', -26, -86, 20, 13, 0x302619);
  // surface models
  const s = (id, x, k = 1, o = {}) => scene.add(U.building(id, x, 0.3, 4, { lit: 0, scale: k, ...o }));
  s('solar', -105, 0.9); s('lander', 14, 0.95); s('smelter', 40, 1.0); s('solar', 64, 0.9); s('solar', 77, 0.9); s('relayMast', 96, 1.0);
  // head frame on the pit floor
  const hf = []; const hy = -12.5;
  hf.push(sx - 5, hy, 3, sx - 1.6, hy + 15, 3, sx + 5, hy, 3, sx + 1.6, hy + 15, 3, sx - 1.6, hy + 15, 3, sx + 1.6, hy + 15, 3, sx - 3.3, hy + 7.5, 3, sx + 3.3, hy + 7.5, 3, sx - 5, hy, 3, sx + 3.3, hy + 7.5, 3, sx + 5, hy, 3, sx - 3.3, hy + 7.5, 3);
  scene.add(U.lines(hf, 0xf0c33c));
  const wheel = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 20), new THREE.MeshBasicMaterial({ color: 0xf0c33c })); wheel.position.set(sx, hy + 16.5, 3); scene.add(wheel);
  U.keyLights(scene, { sun: 1.6, hemi: 1.0 });
  U.celLight(new THREE.Vector3(-0.4, 0.55, 0.75), [1.0, 0.96, 0.9]);
  r.render(scene, cam);

  U.overlay().innerHTML = '';
  const at = (x, y) => [(x + W / 2) / W * innerWidth, (top - y) / H * innerHeight];
  const say = (x, y, html, extra = '') => { const [X, Y] = at(x, y); U.panel(html, X, Y, 'font-size:13px;padding:4px 9px;' + extra); };
  say(-116, 26, '<b style="font-size:16px">THE CUT</b> &nbsp;side view of the ground under your base');
  say(-64, 7, 'Pit → shaft head');
  say(-116, -13.2, 'loose ground', 'opacity:.85'); say(-116, -42, 'basalt', 'opacity:.85'); say(-116, -52.5, 'ilmenite-rich flow', 'border-color:#f0a040'); say(-116, -71, 'old buried soil', 'border-color:#d8c27a');
  say(-24, -31.4, '<b>L1 · −20 m</b> &nbsp;home · farm · labs · data · parts');
  say(-2, -50.6, '<b>L2 · −45 m</b> &nbsp;mining and smelting');
  say(-24, -87.6, '<b>L3 · −80 m</b> &nbsp;power and deep finds');
  say(50, -77, 'natural void', 'border-color:#8fa8ff');
  say(85.5, -22.5, '+ build here', 'border-style:dashed');
  return true;
}

/* ───────── U3: sounded hollows ───────── */

export function renderHollows() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05080e);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 6000);
  // the ghosted surface: a survey grid with contour rings
  const hAt = (x, z) => Math.sin(x * 0.031) * 2.2 + Math.cos(z * 0.043) * 1.8;
  const grid = [];
  for (let x = -120; x <= 120; x += 8) for (let z = -80; z < 80; z += 8) grid.push(x, hAt(x, z), z, x, hAt(x, z + 8), z + 8);
  for (let z = -80; z <= 80; z += 8) for (let x = -120; x < 120; x += 8) grid.push(x, hAt(x, z), z, x + 8, hAt(x + 8, z), z);
  scene.add(U.lines(grid, 0x2b5576, 0.55));
  const ringL = (x, z, rr, y, color, o = 1) => { const p = []; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, b = (k + 1) / 48 * Math.PI * 2; p.push(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, x + Math.cos(b) * rr, y, z + Math.sin(b) * rr); } scene.add(U.lines(p, color, o)); };
  for (let i = 0; i < 5; i++) ringL(-46, 8, 26 - i * 4.4, 3 - i * 2.4, 0xe59a35);
  const put = (id, x, y, z, o = {}) => scene.add(U.building(id, x, y, z, { maxH: 13, scale: 1.3, ...o }));
  put('lander', -78, hAt(-78, -30), -30, { lit: 0 }); put('solar', -96, hAt(-96, -6), -6, { lit: 0 }); put('solar', -94, hAt(-94, -34), -34, { lit: 0 }); put('smelter', -18, hAt(-18, -38), -38, { lit: 0 });
  // half tubes (open on top) and bowls, seen from above
  const trough = (pts, rad, color, inner) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const N = 80, M = 12, pos = [], idx = [], rims = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = curve.getPoint(t), d = curve.getTangent(t), side = new THREE.Vector3(-d.z, 0, d.x).normalize();
      for (let j = 0; j <= M; j++) { const a = Math.PI * j / M; const k = 1 + (U.hash(i, j, 41) - 0.5) * 0.16;
        const q = p.clone().addScaledVector(side, Math.cos(a) * rad * k); q.y -= Math.sin(a) * rad * 0.75 * k; pos.push(q.x, q.y, q.z); if (j === 0 || j === M) rims.push(q); }
      if (i < N) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, U.toon({ color, side: THREE.DoubleSide })));
    const floor = []; const fp = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = curve.getPoint(t), d = curve.getTangent(t), s = new THREE.Vector3(-d.z, 0, d.x).normalize(); const y = p.y - rad * 0.55; fp.push([p.x + s.x * rad * 0.62, y, p.z + s.z * rad * 0.62], [p.x - s.x * rad * 0.62, y, p.z - s.z * rad * 0.62]); }
    for (let i = 0; i < N; i++) { const a = fp[i * 2], b = fp[i * 2 + 1], c = fp[i * 2 + 2], e = fp[i * 2 + 3]; floor.push(...a, ...b, ...c, ...b, ...e, ...c); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(floor, 3)); fg.computeVertexNormals();
    scene.add(new THREE.Mesh(fg, U.toon({ color: inner, side: THREE.DoubleSide })));
    const l = []; for (let i = 0; i < N; i++) { const a = rims[i * 2], b = rims[i * 2 + 2], c = rims[i * 2 + 1], e = rims[i * 2 + 3]; l.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, e.x, e.y, e.z); }
    scene.add(U.lines(l, 0x9fd4ff, 0.85));
  };
  const bowl = (x, y, z, rad, color, inner) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 30, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), U.toon({ color, side: THREE.DoubleSide }));
    m.scale.y = 0.6; m.position.set(x, y, z); scene.add(m);
    const f = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.82, 30), U.toon({ color: inner })); f.rotation.x = -Math.PI / 2; f.position.set(x, y - rad * 0.34, z); scene.add(f);
    ringL(x, z, rad, y, 0x9fd4ff, 0.85);
  };
  // the natural tube, two caverns
  trough([[-60, -44, 58], [-26, -46, 34], [8, -44, 30], [44, -47, 2], [86, -45, -12], [118, -46, -48]], 13, 0x4a4652, 0x6b6470);
  bowl(12, -30, -30, 24, 0x57504a, 0x8d7c66);
  bowl(74, -34, 40, 19, 0x46535a, 0x56708a);
  // drifts: built, straight
  const sh = [-46, -13, 8];
  trough([[-46, -30, 8], [-12, -30, -30]], 4.2, 0x7d828b, 0xaeb4be);
  trough([[-46, -30, 8], [2, -44, 30]], 4.2, 0x7d828b, 0xaeb4be);
  trough([[36, -34, -28], [66, -34, 26]], 4.2, 0x7d828b, 0xaeb4be);
  for (const [dx, dz] of [[-2.5, 2.5], [2.5, 2.5], [2.5, -2.5], [-2.5, -2.5]]) scene.add(U.lines([sh[0] + dx, -12, sh[2] + dz, sh[0] + dx, -33, sh[2] + dz], 0xf0c33c));
  // modules in the hollows
  put('habitat', 4, -38, -34, { scale: 1.6 }); put('habitat', 20, -38, -22, { scale: 1.6 }); put('lab', 20, -38, -42, { scale: 1.4 });
  put('hydroponics', 74, -40.5, 40, { scale: 1.6 });
  put('serverMonolith', 30, -53.5, 14, { cold: true, scale: 1.1 }); put('serverMonolith', 40, -53.5, 6, { cold: true, scale: 1.1 }); put('storageYard', 0, -51.5, 30, { scale: 1.2 });
  // ore lenses, one sounded, one only guessed
  const lens = (x, y, z, sx, solid) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const m = new THREE.Mesh(g, solid ? U.toon({ color: 0xd9772b, emissive: 0x4a2408 }) : new THREE.MeshBasicMaterial({ color: 0xd9772b, wireframe: true, transparent: true, opacity: 0.4 }));
    m.scale.set(sx, sx * 0.22, sx * 0.6); m.position.set(x, y, z); scene.add(m); if (solid) scene.add(edges(m, 0x1a0f06, 10));
  };
  lens(-60, -44, -34, 20, true); lens(100, -40, 44, 14, false); lens(-92, -50, 34, 17, false);
  trough([[-46, -30, 8], [-56, -42, -24]], 3.6, 0x7d828b, 0xaeb4be);
  U.keyLights(scene, { sun: 1.9, hemi: 1.0 });
  for (const [x, y, z, c] of [[12, -20, -30, 0xffc682], [74, -22, 40, 0x9dff6a], [36, -34, 10, 0x5fb4ff]]) { const l = new THREE.PointLight(c, 500, 60, 1.3); l.position.set(x, y, z); scene.add(l); }
  U.orbit(cam, [2, -28, 6], 560, 39, Math.PI / 2 + 0.28);
  r.render(scene, cam);
  U.overlay().innerHTML = '';
  U.panel('<b style="font-size:16px">SOUNDED HOLLOWS</b> &nbsp;see-through view: what the survey has found under you', 22, 18, 'font-size:14px');
  U.tag(cam, [-46, 3, -18], 'PIT AND SHAFT', 78, '#f0c33c');
  U.tag(cam, [12, -30, -54], 'CAVERN A · HOMES<small>natural chamber, lined</small>', 40);
  U.tag(cam, [74, -34, 59], 'CAVERN B · FARM', -34);
  U.tag(cam, [-26, -46, 46], 'LAVA TUBE<small>follow it for data halls and stores</small>', -52, '#8fa8ff');
  U.tag(cam, [-74, -42, -34], 'ILMENITE LENS<small>sounded · mine it</small>', 40, '#f0a040');
  U.tag(cam, [100, -36, 44], '? ECHO<small>not yet sounded</small>', 40, '#f0a040');
  U.tag(cam, [-24, -38, 20], 'PREFAB DRIFT<small>straight, bought by length</small>', -70);
  return true;
}

/* ───────── U4: free dig ───────── */

export function renderVoxel() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c10);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 6000);
  const NX = 40, NY = 18, NZ = 30, C = 4;
  const caves = [[26, 5, 22, 5.2, 2.6, 4.4], [33, 6, 17, 4.4, 2.2, 3.6], [22, 10, 21, 3.4, 2.4, 3.4], [30, 12, 24, 5.8, 2.8, 4.2], [18, 13, 22, 4, 2, 3], [36, 11, 20, 3.4, 3.4, 3]];
  const paths = [[[26, 5, 22], [33, 6, 17]], [[26, 5, 22], [22, 10, 21]], [[22, 10, 21], [30, 12, 24]], [[30, 12, 24], [18, 13, 22]], [[33, 6, 17], [36, 11, 20]], [[26, 0, 20], [26, 5, 21]]];
  const distSeg = (p, a, b) => { const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i]); const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2))); return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t); };
  const solid = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) return false;
    if (x >= 17 && z >= 21 && !(y >= 15)) return false;                  // the quarter cut away
    if (x >= 17 && z >= 21) return false;
    const pit = Math.hypot(x - 10, z - 12) < 8 - y * 1.7; if (pit) return false;
    for (const [cx, cy, cz, rx, ry, rz] of caves) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1 + (U.hash(x, y, z) - 0.5) * 0.35) return false;
    for (const [a, b] of paths) if (distSeg([x, y, z], a, b) < 1.25) return false;
    return true;
  };
  const shade = (y) => (y < 1 ? 0xa49c8e : y < 3 ? 0x8d8578 : y < 4 ? 0x70513a : y < 9 ? 0x5a5860 : y < 10 ? 0x9a5a2a : y < 14 ? 0x46454e : 0x383741);
  const cells = [];
  for (let x = 0; x < NX; x++) for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) {
    if (!solid(x, y, z)) continue;
    if (solid(x - 1, y, z) && solid(x + 1, y, z) && solid(x, y - 1, z) && solid(x, y + 1, z) && solid(x, y, z - 1) && solid(x, y, z + 1)) continue;
    cells.push([x, y, z]);
  }
  const geo = new THREE.BoxGeometry(C, C, C);
  const inst = new THREE.InstancedMesh(geo, U.toon({ color: 0xffffff }), cells.length);
  const m = new THREE.Matrix4(), ink = [];
  const at = (x, y, z) => [(x - NX / 2) * C, -y * C, (z - NZ / 2) * C];
  cells.forEach(([x, y, z], i) => {
    const p = at(x, y, z); m.makeTranslation(...p); inst.setMatrixAt(i, m);
    inst.setColorAt(i, col(shade(y), 0.9 + 0.2 * U.hash(x, y, z + 5)));
    // ink only where a block face turns a corner
    const h = C / 2;
    for (const [a, b, u, v] of [[[1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, -1, 0]], [[1, 0, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, -1]]].map((q) => [q[0], q[1], 0, 0])) {
      const open = (n) => !solid(x + n[0], y - n[1], z + n[2]);
      if (!(open(a) && open(b))) continue;
      const t = [0, 1, 2].map((k) => 1 - Math.abs(a[k]) - Math.abs(b[k]));
      const e = [0, 1, 2].map((k) => p[k] + (a[k] + b[k]) * (h + 0.03));
      ink.push(e[0] - t[0] * h, e[1] - t[1] * h, e[2] - t[2] * h, e[0] + t[0] * h, e[1] + t[1] * h, e[2] + t[2] * h);
    }
  });
  scene.add(inst, U.lines(ink, 0x0b0b0d));
  const put = (id, x, y, z, o = {}) => { const p = at(x, y, z); scene.add(U.building(id, p[0], p[1], p[2], { maxH: 9, ...o })); };
  put('lander', 22, -0.5, 7, { lit: 0 }); put('solar', 31, -0.5, 6, { lit: 0 }); put('solar', 35, -0.5, 9, { lit: 0 }); put('smelter', 4, -0.5, 24, { lit: 0 });
  shaftHead(scene, ...at(26, -0.5, 19), 0.8);
  U.keyLights(scene, { sun: 1.9, hemi: 0.85 });
  for (const [cx, cy, cz] of caves) {
    const z0 = Math.min(20, Math.round(cz));
    const l = new THREE.PointLight(0xffc070, 300, 40, 1.4); l.position.set(...at(cx, cy - 0.5, z0)); scene.add(l);
    let n = 0;
    for (let dx = -3; dx <= 3 && n < 3; dx += 2) for (let z = 20; z >= 18 && n < 3; z--) {
      const x = Math.round(cx) + dx;
      let y = Math.round(cy);
      if (solid(x, y, z)) continue;
      while (y < NY - 1 && !solid(x, y + 1, z)) y++;
      const q = at(x, y, z); scene.add(U.person(q[0], q[1] - 2 * 1, q[2] + 1.2, [0xf2efe6, 0xff9d3c, 0x8fd0ff][n])); n++;
      break;
    }
  }
  U.orbit(cam, [6, -28, 4], 540, 30, Math.PI / 2 - 0.62);
  r.render(scene, cam);
  U.overlay().innerHTML = '';
  U.panel('<b style="font-size:16px">FREE DIG</b> &nbsp;any block, any direction (front corner cut away to show it)', 22, 18, 'font-size:14px');
  return true;
}
