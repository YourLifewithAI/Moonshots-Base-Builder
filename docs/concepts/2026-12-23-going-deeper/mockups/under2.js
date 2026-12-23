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

/* ───────── overlay: u-level's panels, labels, buttons and pointer, sized for a picture shown at two thirds ───────── */

function ov() {
  let o = document.getElementById('uc-overlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'uc-overlay'; o.className = 'u2o';
    o.style.cssText = 'position:fixed;inset:0;z-index:10001;pointer-events:none;visibility:visible !important;font-family:"Segoe UI",system-ui,sans-serif;color:#e9edf2';
    document.body.appendChild(o);
  }
  if (!document.getElementById('u2-style')) {
    const st = document.createElement('style'); st.id = 'u2-style';
    st.textContent = `#uc-overlay.u2o, #uc-overlay.u2o * { visibility: visible !important; box-sizing: border-box; }
      #uc-overlay.u2o .p { position:absolute; background:rgba(30,33,38,.94); border:1px solid #0c0e11; box-shadow:0 0 0 1px rgba(255,255,255,.08) inset; padding:8px 13px; font-size:22px; line-height:28px; letter-spacing:.02em; white-space:nowrap; }
      #uc-overlay.u2o .p small { display:block; font-size:20px; line-height:25px; letter-spacing:0; color:#c3ccd9; }
      #uc-overlay.u2o .tag { position:absolute; transform:translate(-50%,-100%); background:rgba(17,20,25,.95); border:2px solid #6d7684; padding:5px 11px; font-size:22px; line-height:26px; font-weight:700; letter-spacing:.04em; white-space:nowrap; text-align:center; }
      #uc-overlay.u2o .tag small { display:block; font-weight:400; font-size:20px; line-height:25px; letter-spacing:0; color:#c3ccd9; }
      #uc-overlay.u2o .stem { position:absolute; width:2px; margin-left:-1px; background:#e9edf2; box-shadow:0 0 0 1.5px rgba(0,0,0,.7); }
      #uc-overlay.u2o .lead { position:absolute; height:2px; margin-top:-1px; box-shadow:0 0 0 1.5px rgba(0,0,0,.7); }
      #uc-overlay.u2o .dot { position:absolute; width:11px; height:11px; margin:-5.5px 0 0 -5.5px; border-radius:6px; border:1px solid #000; }
      #uc-overlay.u2o .cur { position:absolute; margin:-2px 0 0 -2px; }
      #uc-overlay.u2o .bar { position:absolute; display:flex; gap:8px; transform:translateX(-50%); }
      #uc-overlay.u2o .bar .p { position:static; }
      #uc-overlay.u2o .on { background:#f2f2ee; color:#14161a; font-weight:700; }
      #uc-overlay.u2o .on small { color:#3a3f46; }
      #uc-overlay.u2o .txt { position:absolute; white-space:nowrap; }`;
    document.head.appendChild(st);
  }
  return o;
}
function el(cls, css, html = '') {
  const d = document.createElement('div'); d.className = cls; d.style.cssText = css; d.innerHTML = html;
  ov().appendChild(d); return d;
}
const panel = (html, x, y, extra = '') => el('p', `left:${x}px;top:${y}px;${extra}`, html);
const bar = (items, x, y) => el('bar', `left:${x}px;top:${y}px`, items.map(([t, on]) => `<div class="p ${on ? 'on' : ''}">${t}</div>`).join(''));
/** The pointer that is doing the thing shown, with its tip at (x, y). */
const cursor = (x, y) => el('cur', `left:${x}px;top:${y}px`, '<svg width="40" height="54" viewBox="-2 -2 40 54" style="display:block"><path d="M0 0l0 40l10 -9l8 18l11 -5l-8 -17l14 -1z" fill="#fff" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/></svg>');
const scr = (cam, p) => { const v = new THREE.Vector3(...p).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
/** A label pinned to a world point; a negative lift hangs it below; dx slides it sideways. */
function tag(cam, p, html, lift = 30, color = null, dx = 0) {
  const [x, y] = scr(cam, p);
  el('stem', `left:${x}px;top:${lift >= 0 ? y - lift : y}px;height:${Math.abs(lift)}px` + (color ? `;background:${color}` : ''));
  el('dot', `left:${x}px;top:${y}px;background:${color ?? '#e9edf2'}`);
  return el('tag', `left:${x + dx}px;top:${y - lift}px;` + (lift < 0 ? 'transform:translate(-50%,0);' : '') + (color ? `border-color:${color};` : ''), html);
}

/** Zoom and shift a perspective camera so the given world points fill a screen rectangle. */
function fit(cam, pts, [x0, y0, x1, y1]) {
  cam.clearViewOffset(); cam.zoom = 1; cam.updateProjectionMatrix();
  const bounds = () => { const s = pts.map((p) => scr(cam, p)); return [Math.min(...s.map((q) => q[0])), Math.min(...s.map((q) => q[1])), Math.max(...s.map((q) => q[0])), Math.max(...s.map((q) => q[1]))]; };
  let [a, b, c, d] = bounds();
  cam.zoom = Math.min((x1 - x0) / (c - a), (y1 - y0) / (d - b)); cam.updateProjectionMatrix();
  [a, b, c, d] = bounds();
  cam.setViewOffset(innerWidth, innerHeight, (a + c) / 2 - (x0 + x1) / 2, (b + d) / 2 - (y0 + y1) / 2, innerWidth, innerHeight);
  return bounds();
}

/** A solid rod between two points (under.js). */
const rod = (...a) => U.rod(...a);
function dashed(scene, a, b, t, color, dash = 4, gap = 3, opacity = 1) {
  const p = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(p), L = v.length(); v.normalize();
  for (let s = 0; s < L; s += dash + gap) rod(scene, p.clone().addScaledVector(v, s).toArray(), p.clone().addScaledVector(v, Math.min(L, s + dash)).toArray(), t, color, opacity);
}

/* ───────── U1: the base as stacked floors ───────── */

function levelTwo() {
  const g = Array.from({ length: U.D }, () => new Array(U.W).fill('#'));
  const fill = (x0, z0, x1, z1, ch) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (g[z]?.[x] !== undefined) g[z][x] = ch; };
  fill(4, 14, 43, 15, '.'); fill(22, 6, 23, 24, '.');
  for (const x of [8, 14, 30, 36]) { fill(x, 6, x + 1, 13, '.'); fill(x, 16, x + 1, 23, '.'); }   // room-and-pillar headings
  fill(8, 9, 15, 10, '.'); fill(30, 19, 37, 20, '.');
  fill(16, 17, 20, 22, 'W'); fill(17, 16, 18, 16, '.');
  fill(25, 7, 28, 12, 'S'); fill(26, 13, 27, 13, '.');
  fill(20, 12, 25, 17, '.');                                                             // the shaft station
  for (let z = 0; z < U.D; z++) for (let x = 0; x < U.W; x++) if (g[z][x] === '#' && Math.abs((z - 4) - (x - 8) * 0.45) < 2.2 + U.hash(x, z)) g[z][x] = 'o';
  return g;
}

const TUBE_R = 2.7;     // cells
/** The natural tube's centre line on level 3, west edge to east edge. */
function tubePath() {
  return new THREE.CatmullRomCurve3([[-2, 22.5], [7, 19], [14, 11.5], [22, 7], [30, 7.5], [38, 6], [47, 3.5]].map(([x, z]) => new THREE.Vector3(U.cellX(x), 0, U.cellZ(z))));
}

function levelThree() {
  const g = Array.from({ length: U.D }, () => new Array(U.W).fill('#'));
  const fill = (x0, z0, x1, z1, ch) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (g[z]?.[x] !== undefined) g[z][x] = ch; };
  fill(20, 12, 25, 17, '.');                                   // the shaft station
  fill(16, 14, 27, 15, '.');
  const line = tubePath().getSpacedPoints(300);
  for (let z = 0; z < U.D; z++) for (let x = 0; x < U.W; x++) {
    const cx = U.cellX(x + 0.5), cz = U.cellZ(z + 0.5);
    if (line.some((p) => Math.hypot(p.x - cx, p.z - cz) < (TUBE_R - 0.2) * U.C)) g[z][x] = 'V';
  }
  return g;
}

/** Level 3's rock tops with the lava tube cut out of them, the tube itself (a rough grey half-round with
 *  the roof off, dark at the bottom), and the old soil. */
function deepFloor(scene, g, y, f) {
  const C = U.C, R = TUBE_R * C, H = U.WALL;
  // cross-sections along the path: M + 1 points from the far lip (j = 0), under, to the near lip (j = M)
  const M = 8, N = 150, path = tubePath();
  const rough = (i, j) => { const a = Math.floor(i / 4), t = i / 4 - a; return 1 + (U.hash(a, j, 41) * (1 - t) + U.hash(a + 1, j, 41) * t - 0.5) * 0.3; };
  const secs = [], mids = [];
  for (let i = 0; i <= N; i++) {
    const p = path.getPointAt(i / N), d = path.getTangentAt(i / N), side = new THREE.Vector3(d.z, 0, -d.x).normalize();
    mids.push(p);
    secs.push(Array.from({ length: M + 1 }, (_, j) => {
      const a = Math.PI * j / M, k = rough(i, j), q = p.clone().addScaledVector(side, Math.cos(a) * R * k);
      q.y = y + H - Math.sin(a) * (H - 0.1);
      return q;
    }));
  }
  // rock tops, masked: the station and drifts cell by cell, the tube as the shape between its two lips
  const cv = document.createElement('canvas'); cv.width = U.W * 24; cv.height = U.D * 24;
  const c2 = cv.getContext('2d');
  const X = (x) => (x - U.cellX(0)) / C * 24, Z = (z) => (z - U.cellZ(0)) / C * 24;
  c2.fillStyle = '#fff'; c2.fillRect(0, 0, cv.width, cv.height);
  c2.fillStyle = '#000';
  g.forEach((row, z) => row.forEach((ch, x) => { if (ch === '.') c2.fillRect(x * 24, z * 24, 24, 24); }));
  c2.beginPath();
  [...secs.map((s) => s[0]), ...secs.map((s) => s[M]).reverse()].forEach((p, i) => c2[i ? 'lineTo' : 'moveTo'](X(p.x), Z(p.z)));
  c2.closePath(); c2.fill();
  const pos = [], cols = [], uv = [];
  for (let z = 1; z <= 26; z++) for (let x = 0; x <= 44; x++) {
    const c = col(U.known(g, x, z) ? 0x3d3a3a : 0x1f2026, 0.92 + 0.16 * U.hash(x, z, 9));
    const x0 = U.cellX(x), x1 = x0 + C, z0 = U.cellZ(z), z1 = z0 + C;
    for (const [px, pz] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) {
      pos.push(px, y + H, pz); cols.push(c.r, c.g, c.b); uv.push(X(px) / cv.width, 1 - Z(pz) / cv.height);
    }
  }
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cap.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  cap.computeVertexNormals();
  scene.add(new THREE.Mesh(cap, U.toon({ vertexColors: true, side: THREE.DoubleSide, alphaMap: new THREE.CanvasTexture(cv), alphaTest: 0.5 })));

  // the tube, cut off cleanly at the sides of the block
  const planes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -f.x0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), f.x1), new THREE.Plane(new THREE.Vector3(0, 0, 1), -f.z0)];
  const cut = (m) => { m.material.clippingPlanes = planes; return m; };
  const rock = [0x8c847a, 0x7b746d, 0x5d5860, 0x35323b, 0x35323b, 0x5d5860, 0x7b746d, 0x8c847a];
  const soup = new U.Soup(), ink = [];
  const mid = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = secs[i][j], b = secs[i + 1][j], c = secs[i + 1][j + 1], d = secs[i][j + 1];
      mid.copy(a).add(b).add(c).add(d).multiplyScalar(0.25);
      n.set(mids[i].x - mid.x, y + H - mid.y, mids[i].z - mid.z).normalize();
      soup.quad(a.toArray(), b.toArray(), c.toArray(), d.toArray(), col(rock[j], 0.88 + 0.24 * U.hash(Math.floor(i / 3), j, 47)), n.toArray());
    }
    for (const j of [0, M]) {
      cut(rod(scene, secs[i][j].toArray(), secs[i + 1][j].toArray(), 0.55, 0xaaa298));
      ink.push(...secs[i][j].toArray(), ...secs[i + 1][j].toArray());
    }
  }
  // old flow ledges: rings across the inside, so that it reads as a round tunnel
  for (let i = 4; i < N; i += 9) for (let j = 0; j < M; j++) ink.push(...secs[i][j].toArray(), ...secs[i][j + 1].toArray());
  cut(scene.add(soup.mesh(U.toon({ vertexColors: true, side: THREE.DoubleSide }))).children.at(-1));
  cut(scene.add(U.lines(ink, 0x0b0b0d)).children.at(-1));
  // rocks fallen from the roof
  for (let i = 0; i < 16; i++) {
    const t = 0.06 + 0.87 * (i + U.hash(i, 91) * 0.6) / 16, p = path.getPointAt(t), r = 0.9 + U.hash(i, 92) * 1.3;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), U.toon({ color: 0x6a645e }));
    m.position.set(p.x + (U.hash(i, 93) - 0.5) * R * 0.8, y + r * 0.5, p.z + (U.hash(i, 94) - 0.5) * R * 0.8); m.rotation.set(i, i * 2.3, 0);
    scene.add(m, edges(m, 0x0b0b0d, 20));
  }
  // its mouth in the west side of the block: the same cross-section, dark, with a closed rock rim
  const mouth = Array.from({ length: M + 1 }, (_, j) => {
    const i = secs.findIndex((s) => s[j].x >= f.x0), a = secs[i - 1][j], b = secs[i][j];
    const q = a.clone().lerp(b, (f.x0 - a.x) / (b.x - a.x)); q.x = f.x0 - 0.3; return q;
  });
  const fan = [];
  for (let j = 1; j < M; j++) fan.push(...mouth[0].toArray(), ...mouth[j].toArray(), ...mouth[j + 1].toArray());
  const hole = new THREE.BufferGeometry(); hole.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3));
  scene.add(new THREE.Mesh(hole, new THREE.MeshBasicMaterial({ color: 0x07070a, side: THREE.DoubleSide })));
  mouth.forEach((p, j) => rod(scene, p.toArray(), mouth[(j + 1) % mouth.length].toArray(), 0.6, 0xaaa298));

  // old buried soil: one plain brown patch
  const soil = [];
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2, k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5);
    soil.push(new THREE.Vector2(U.cellX(36) + Math.cos(a) * 6 * C * k, -(U.cellZ(20.5) + Math.sin(a) * 4 * C * k)));
  }
  const patch = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(soil)), new THREE.MeshBasicMaterial({ color: 0x74492a }));
  patch.rotation.x = -Math.PI / 2; patch.position.y = y + H + 0.1; scene.add(patch);
  soil.forEach((p, i) => { const q = soil[(i + 1) % soil.length]; rod(scene, [p.x, y + H + 0.15, -p.y], [q.x, y + H + 0.15, -q.y], 0.7, 0xb5865c); });
}

/** The cut edges of one floor's block: its own ground colour, a thin ore band, dark rock below.
 *  `top` carries the sides up to the rock tops of a floor, so the block is closed from floor to rim. */
function slabBase(scene, y, thick, tint, f, top = 0) {
  const w = f.x1 - f.x0, d = f.z1 - f.z0, cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2;
  const face = (px, pz, ww, rotY, s) => {
    const bands = [[0, 0.45, tint], [0.45, 0.6, 0x7a5a34], [0.6, 1, 0x34333a]];
    for (const [a, b, c] of bands) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, (b - a) * thick), new THREE.MeshBasicMaterial({ color: col(c, s) }));
      m.position.set(px, y - (a + b) / 2 * thick, pz); m.rotation.y = rotY; scene.add(m);
    }
    if (top) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, top), new THREE.MeshBasicMaterial({ color: col(0x2c2a30, s) }));
      m.position.set(px, y + top / 2, pz); m.rotation.y = rotY; scene.add(m);
    }
  };
  face(cx, f.z1, w, 0, 1); face(f.x1, cz, d, Math.PI / 2, 0.72); face(f.x0, cz, d, -Math.PI / 2, 0.72);
  const P = [[f.x0, f.z0], [f.x0, f.z1], [f.x1, f.z1], [f.x1, f.z0]], l = [];
  for (let i = 0; i < 3; i++) for (const yy of [y + top, y - thick]) l.push(P[i][0], yy, P[i][1], P[i + 1][0], yy, P[i + 1][1]);
  for (const [x, z] of P.slice(0, 3)) l.push(x, y + top, z, x, y - thick, z);
  scene.add(U.lines(l, 0x0b0b0d));
}

/** A crater seen from above as a shaded dip: the wall facing the sun light, the near wall dark. */
function dipTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(52, 6, 76, 122);              // dark under the far lip, light on the near wall
  g.addColorStop(0, 'rgba(44,39,32,.6)'); g.addColorStop(0.55, 'rgba(92,85,74,.25)'); g.addColorStop(1, 'rgba(226,218,202,.55)');
  c.fillStyle = g; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** The surface tier: ground, a terraced pit, the shaft head on its floor, a few buildings. */
function surfaceTier(scene, y, f) {
  const px = U.cellX(23), pz = U.cellZ(15);       // the pit sits over the shaft
  const benches = 4, step = 1.6;
  const radius = (i) => 36 - i * 4;
  const shape = new THREE.Shape();
  shape.moveTo(f.x0, -f.z0); shape.lineTo(f.x1, -f.z0); shape.lineTo(f.x1, -f.z1); shape.lineTo(f.x0, -f.z1); shape.lineTo(f.x0, -f.z0);
  const ring = (r) => { const pts = []; for (let k = 0; k < 20; k++) { const a = -k / 20 * Math.PI * 2; pts.push(new THREE.Vector2(px + Math.cos(a) * r, -(pz + Math.sin(a) * r * 0.82))); } return pts; };
  shape.holes.push(new THREE.Path(ring(radius(0))));
  const flat = (s, color, yy) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), U.toon({ color, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = yy; scene.add(m); return m; };
  flat(shape, 0x9d968a, y);
  for (let i = 0; i < benches; i++) {
    const s = new THREE.Shape(ring(radius(i)));
    if (i < benches - 1) s.holes.push(new THREE.Path(ring(radius(i + 1))));
    const yy = y - (i + 1) * step;
    flat(s, i === benches - 1 ? 0x8f8b84 : i % 2 ? 0xa8823f : 0xc29a63, yy);
    const r = ring(radius(i)), pos = [];
    for (let k = 0; k < r.length; k++) {
      const a = r[k], b = r[(k + 1) % r.length];
      pos.push(a.x, yy, -a.y, b.x, yy, -b.y, b.x, yy + step, -b.y, a.x, yy, -a.y, b.x, yy + step, -b.y, a.x, yy + step, -a.y);
      scene.add(U.lines([a.x, yy + step, -a.y, b.x, yy + step, -b.y], 0x2a2116));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, U.toon({ color: 0x8a6a38, side: THREE.DoubleSide })));
  }
  // small craters on the plain, clear of the pit and the buildings
  const spots = [[-68, 2, 5], [-30, 24, 3.4], [-66, 22, 2.6], [30, -40, 4.6], [72, -44, 3], [36, 14, 3.2], [72, 30, 5.2], [14, 38, 3.6], [-14, 40, 2.4], [76, -14, 2.4], [-20, -44, 2.8], [-70, -46, 3.6]];
  const tex = dipTexture();
  for (const [x, z, r] of spots) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.08, z); scene.add(m);
  }
  const put = (id, x, z, o = {}) => scene.add(U.building(id, x, y, z, { lit: 0, scale: 1.25, ...o }));
  put('lander', -52, 12, { scale: 1.2 });
  put('solar', -76, -22); put('solar', -62, -30); put('solar', -46, -36); put('battery', -40, -16);
  put('smelter', 54, -24); put('refinery', 62, 6); put('storageYard', 50, 30); put('relayMast', -76, 30);
  put('roboticsBay', -40, 34); put('massDriver', 6, -44, { scale: 1.1 });
  // shaft head on the pit floor
  shaftHead(scene, px, y - benches * step, pz, 1);
  slabBase(scene, y, 9, 0x8f877a, f);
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
  r.localClippingEnabled = true;                  // the lava tube is cut off at the sides of its floor
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c10);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 6000);
  const gap = 70;
  // the floors are trimmed to the part in use, so what is in them draws larger
  const f = { x0: U.cellX(0), x1: U.cellX(45), z0: U.cellZ(1), z1: U.cellZ(27) };      // west to cell 0: the void reaches it
  const clip = (x, z) => x >= 0 && x <= 44 && z >= 1 && z <= 26;
  surfaceTier(scene, 0, f);
  // floor 1 is the play view's: the same plan, void and doors
  const g1 = U.withVoid();
  // no tunnel is being placed here, so the cells planned for one are still unbroken ore
  for (const row of g1) row.forEach((ch, x) => { if (ch === 'G') row[x] = 'o'; });
  U.buildLevel(scene, g1, { y: -gap, fog: true, clip, cavity: U.VOID_BLOCK, floorColors: { D: 0x4a4e57 } }); U.furnish(scene, g1, { y: -gap, lights: false, people: true, hallLight: 0x97a3ba, voidPeople: false, shaft: false });
  U.station(scene, -gap);
  U.naturalVoid(scene, g1, { y: -gap });
  U.bulkheads(scene, { y: -gap });
  slabBase(scene, -gap, 7, 0x59524c, f, U.WALL);
  const g2 = levelTwo();
  U.buildLevel(scene, g2, { y: -2 * gap, clip }); slabBase(scene, -2 * gap, 7, 0x4a4448, f, U.WALL);
  U.station(scene, -2 * gap);
  const put2 = (id, x, z, o = {}) => scene.add(U.building(id, U.cellX(x), -2 * gap, U.cellZ(z), { maxH: 9, ...o }));
  put2('smelter', 18.5, 20); put2('storageYard', 27, 10);
  // each digger's wheel to the face of its heading: north, south, north
  put2('excavator', 9, 8, { scale: 1.2, rot: Math.PI / 2 }); put2('excavator', 36.5, 21, { scale: 1.2, rot: -Math.PI / 2 }); put2('excavator', 15, 7, { scale: 1.2, rot: Math.PI / 2 });
  [[10, 9], [16.5, 8], [31, 20], [37.5, 19], [20, 18.5], [28, 14.5]].forEach(([x, z], i) => scene.add(U.person(U.cellX(x), -2 * gap, U.cellZ(z), [0xff9d3c, 0xf2efe6][i % 2], 1.7)));
  const g3 = levelThree();
  U.buildLevel(scene, g3, { y: -3 * gap, clip, cavity: { x0: 0, z0: 0, x1: U.W - 1, z1: U.D - 1 } });
  deepFloor(scene, g3, -3 * gap, f);
  slabBase(scene, -3 * gap, 7, 0x3c3a42, f, U.WALL);
  U.station(scene, -3 * gap);
  // the shaft: each run starts under one floor and ends on the next floor's cage
  const sx = U.cellX(23), sz = U.cellZ(15);
  for (const [a, b] of [[-9, -gap + U.CAGE], [-gap - 7, -2 * gap + U.CAGE], [-2 * gap - 7, -3 * gap + U.CAGE]]) {
    for (const [dx, dz] of [[-2.6, 2.6], [2.6, 2.6], [2.6, -2.6], [-2.6, -2.6]]) rod(scene, [sx + dx, a, sz + dz], [sx + dx, b, sz + dz], 0.7, 0xf0c33c);
    const m = new THREE.Mesh(new THREE.BoxGeometry(5.2, a - b, 5.2), new THREE.MeshBasicMaterial({ color: 0xf0c33c, transparent: true, opacity: 0.32, depthWrite: false }));
    m.position.set(sx, (a + b) / 2, sz); scene.add(m);
  }
  U.keyLights(scene, { sun: 1.7, hemi: 0.95 });
  for (const [x, z, c, y] of [[11, 10, 0xffc682, -gap], [31, 10, 0x97a3ba, -gap], [10, 20, 0x9dff6a, -gap], [18, 20, 0xffa040, -2 * gap], [23, 15, 0xffd070, -3 * gap], [5, 20, 0x8d877e, -3 * gap], [14, 11, 0x8d877e, -3 * gap], [32, 7, 0x8d877e, -3 * gap], [42, 5, 0x8d877e, -3 * gap]]) {
    const l = new THREE.PointLight(c, 220, 50, 1.3); l.position.set(U.cellX(x), y + 14, U.cellZ(z)); scene.add(l);
  }
  U.orbit(cam, [0, -1.5 * gap, -4], 1150, 29, Math.PI / 2 + 0.3);
  const pts = [[6, 12, -46]];
  for (const y of [0, -3 * gap - 7]) for (const x of [f.x0, f.x1]) for (const z of [f.z0, f.z1]) pts.push([x, y, z]);
  const bb = fit(cam, pts, [440, 24, 1400, 1080]);
  // keep the stack next to its labels, so that the empty part falls at the right and is cropped off (crop 0,0,1320,1100)
  cam.setViewOffset(innerWidth, innerHeight, cam.view.offsetX + bb[0] - 462, cam.view.offsetY, innerWidth, innerHeight);
  r.render(scene, cam);

  ov().innerHTML = '';
  panel('<b>DEEP LEVELS</b><small>One shaft, three floors. You dig<br>one floor at a time.<br>Keys ' + U.keyCap('[') + ' and ' + U.keyCap(']') + ' change floor.</small>', 18, 20, 'width:404px');
  const left = (y, html, c) => {
    const a = scr(cam, [f.x0, y, f.z0]), b = scr(cam, [f.x0, y, f.z1]);
    const X = a[0] + (b[0] - a[0]) * 0.5, Y = a[1] + (b[1] - a[1]) * 0.5 + 3;
    const d = panel(html, 18, 0, `width:404px;white-space:normal;border-left:6px solid ${c};padding:10px 14px`);
    d.style.top = Y - d.offsetHeight / 2 + 'px';
    el('lead', `left:422px;top:${Y}px;width:${X - 422}px;background:${c}`);
    el('dot', `left:${X}px;top:${Y}px;background:${c}`);
  };
  left(0, '<b>SURFACE</b><small>The pit reaches rock. A shaft head goes on its floor.</small>', '#c29a63');
  left(-gap, '<b>LEVEL 1 · −20 m</b><small>Live here: homes, farm, data hall, workshop. Safe from flares.</small>', '#8fe07a');
  left(-2 * gap, '<b>LEVEL 2 · −45 m</b><small>Mine here: tunnels follow the orange ore (ilmenite), pillars hold the roof.</small>', '#f0a040');
  left(-3 * gap, '<b>LEVEL 3 · −80 m</b><small>Deep finds: a lava tube (an empty tunnel left by old lava) and old buried soil. Unlocked late.</small>', '#8fa8ff');
  return true;
}

/* ───────── U2: the cut (side section) ───────── */

export function renderCut() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060a);
  const W = 232, H = W * innerHeight / innerWidth, top = 28;
  const cam = new THREE.OrthographicCamera(-W / 2, W / 2, top, top - H, 1, 2000);
  cam.position.set(0, 0, 600); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const flat = (pts, color, z = 0, opacity = 1) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity })); m.position.z = z; scene.add(m); return m;
  };
  const rect = (x0, y0, x1, y1, color, z = 0, opacity = 1) => flat([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color, z, opacity);
  const line = (pts, color, z = 0.5) => { const p = []; for (let i = 0; i + 1 < pts.length; i++) p.push(pts[i][0], pts[i][1], z, pts[i + 1][0], pts[i + 1][1], z); scene.add(U.lines(p, color)); };
  const thick = (a, b, w, color, z = 3) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2;
    flat([[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], color, z);
  };
  const dash = (a, b, w, color, z = 8, on = 2.6, off = 1.7) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let s = 0; s < L; s += on + off) { const e = Math.min(L, s + on); thick([a[0] + u[0] * s, a[1] + u[1] * s], [a[0] + u[0] * e, a[1] + u[1] * e], w, color, z); }
  };
  const dashBox = (x0, y0, x1, y1, color, w = 0.55, z = 8) => { dash([x0, y1], [x1, y1], w, color, z); dash([x0, y0], [x1, y0], w, color, z); dash([x0, y0], [x0, y1], w, color, z); dash([x1, y0], [x1, y1], w, color, z); };
  // the ground surface with the pit on the left
  const pit = [[-86, 0], [-80, -2], [-76, -2], [-72, -4.5], [-68, -4.5], [-64, -7], [-60, -7], [-56, -9.5], [-52, -9.5], [-48, -12.5], [-26, -12.5], [-22, -9], [-14, -5], [-8, 0]];
  const surf = [[-118, 0], ...pit, [118, 0]];
  const wavy = (y, a, k) => { const pts = []; for (let x = -118; x <= 118; x += 4) pts.push([x, y + Math.sin(x * k) * a + (U.hash(x, y) - 0.5) * a * 0.7]); return pts; };
  flat([...surf, [118, -110], [-118, -110]], 0xaa9878);                   // loose ground
  const layer = (y, a, k, color, z) => flat([...wavy(y, a, k), [118, -110], [-118, -110]], color, z);
  layer(-14.4, 1.0, 0.11, 0x55535a, 0.02);         // fractured basalt
  layer(-36, 2.2, 0.07, 0x45444c, 0.03);           // basalt flow
  layer(-43.5, 1.4, 0.05, 0x9a5a2a, 0.04);         // ore layer (ilmenite), where level 2 runs
  layer(-54, 1.6, 0.05, 0x3a3941, 0.05);
  layer(-70.5, 1.4, 0.09, 0x6d5434, 0.06);         // buried soil
  layer(-75.5, 1.4, 0.09, 0x2e2e37, 0.07);
  for (let i = 0; i < 520; i++) {                  // stones and cracks
    const x = (U.hash(i, 11) - 0.5) * 230, y = -3 - U.hash(i, 12) * 100, s = 0.3 + U.hash(i, 13) ** 4 * 2.2;
    if (x > -88 && x < -6 && y > -15) continue;
    flat([[x, y], [x + s, y + s * 0.3], [x + s * 0.7, y + s], [x - s * 0.2, y + s * 0.6]], U.hash(i, 14) > 0.5 ? (y > -13 ? 0x8d7d62 : 0x26262c) : (y > -13 ? 0xcbbd9c : 0x6a6870), 0.1);
  }
  line(surf, 0x17140f, 0.6);
  for (let i = 1; i < 6; i++) line([[pit[i * 2 - 1][0], pit[i * 2 - 1][1]], [pit[i * 2][0], pit[i * 2][1]]], 0x4a3a20, 0.6);
  // carved space
  const cave = (x, y, w, h, color = 0x17171d, z = 1) => {
    rect(x, y, x + w, y + h, color, z);
    rect(x, y - 0.9, x + w, y, 0x8b8f96, z + 0.1);
    line([[x, y - 0.9], [x + w, y - 0.9], [x + w, y + h], [x, y + h], [x, y - 0.9]], 0x08080a, z + 0.3);
  };
  const sx = -37;
  cave(sx - 3, -86, 6, 73.5, 0x1c1b22);
  for (let y = -84; y < -14; y += 3) line([[sx - 3, y], [sx + 3, y]], 0x4b4a52, 1.6);
  thick([sx - 2.2, -86], [sx - 2.2, -12.5], 0.45, 0xf0c33c, 1.8); thick([sx + 2.2, -86], [sx + 2.2, -12.5], 0.45, 0xf0c33c, 1.8);
  rect(sx - 2.6, -30, sx + 2.6, -24.8, 0xc89622, 2);
  const gallery = (y, x0, x1) => cave(x0, y, x1 - x0, 3.6, 0x2a2931, 1.2);
  gallery(-30, -100, 84); gallery(-49, -74, 70); gallery(-86, -37, 66);
  const room = (id, x, y, w, h, color, o = {}) => {
    cave(x, y, w, h, color, 1.4);
    if (id) { const b = U.building(id, x + w / 2, y, 4, { maxH: h - 1.2, ...o }); scene.add(b); }
  };
  // level 1: home
  room('habitat', -98, -30, 18, 11, 0x4a3b2c); room('habitat', -77, -30, 18, 11, 0x4a3b2c);
  room('hydroponics', -24, -30, 26, 11, 0x1f3319, { rot: Math.PI / 2 });
  for (let i = 0; i < 6; i++) for (const yy of [-29.6, -27.6]) if (i < 2 || i > 3) { flat([[-23 + i * 4, yy], [-20 + i * 4, yy], [-20 + i * 4, yy + 0.7], [-23 + i * 4, yy + 0.7]], 0x3f4a35, 6); flat([[-22.8 + i * 4, yy + 0.7], [-20.2 + i * 4, yy + 0.7], [-20.8 + i * 4, yy + 1.6], [-22.2 + i * 4, yy + 1.6]], 0x86d147, 6); }
  room('lab', 6, -30, 19, 11, 0x3a3326, { mounted: false });
  for (const x0 of [29, 41.5]) {                    // data rooms: a row of three racks in each
    room(null, x0, -30, 11, 11, 0x1a2540);
    for (let i = 0; i < 3; i++) {
      const a = x0 + 0.9 + i * 3.3;
      rect(a, -30, a + 2.6, -22, 0x0b0f18, 6);
      line([[a, -30], [a, -22], [a + 2.6, -22], [a + 2.6, -30]], 0xaec2e4, 6.2);
      for (let k = 0; k < 6; k++) rect(a + 0.45, -29.2 + k * 1.2, a + 2.15, -28.7 + k * 1.2, k % 2 ? 0x62d8ff : 0x3f86e0, 6.1);
    }
  }
  room('partsFab', 58, -30, 22, 11, 0x2e2938);
  dashBox(84, -30.6, 104, -19, 0xc9d2de, 0.4);
  // level 2: make, with the east face being dug
  room('smelter', 18, -49, 26, 12, 0x3a2416); room('storageYard', -2, -49, 16, 10, 0x2a2830); room('excavator', -74, -49, 15, 9, 0x241a12, { rot: Math.PI });
  room('excavator', 56, -49, 13, 8, 0x241a12);
  // the planned extension: a blue ghost with a dashed edge, with rubble at the face being dug
  rect(70, -49.9, 106, -45.4, 0x45b4ff, 7, 0.6);
  dashBox(70, -49.9, 106, -45.4, 0x8fdcff, 0.65);
  for (let i = 0; i < 9; i++) rect(70.6 + U.hash(i, 71) * 4, -49.5 + U.hash(i, 72) * 1.6, 71.6 + U.hash(i, 71) * 4, -48.7 + U.hash(i, 72) * 1.6, 0x9b948a, 7.4);
  // level 3: a void and the deep soil
  const blob = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; const k = 1 + (U.hash(i, 31) - 0.5) * 0.35; blob.push([80 + Math.cos(a) * 22 * k, -84.2 + Math.sin(a) * 9 * k]); }
  flat(blob, 0x121219, 1.7); line([...blob, blob[0]], 0x8fa8ff, 2);
  room('reactor', -26, -86, 20, 13, 0x302619);
  // where the shaft would go next
  rect(sx - 3, -100, sx + 3, -86.9, 0x45b4ff, 7, 0.22);
  dashBox(sx - 3, -100, sx + 3, -86.9, 0x8fdcff, 0.5);
  // people
  [[-93, -30], [-84, -30], [-65, -30], [-21.5, -30], [-0.5, -30], [9, -30], [21.5, -30], [62, -30], [76, -30], [21, -49], [40, -49], [-60.5, -49], [58, -49], [-23, -86], [-9, -86]]
    .forEach(([x, y], i) => scene.add(U.person(x, y, 9, [0xf2efe6, 0xff9d3c, 0x8fd0ff][i % 3], 1.9)));
  // surface models; this view is level, so the wings stand well up to show their cells
  const s = (id, x, k = 1, o = {}) => scene.add(U.building(id, x, 0.3, 4, { lit: 0, scale: k, tilt: 1.15, ...o }));
  s('solar', -105, 0.9); s('lander', 14, 0.95); s('smelter', 40, 1.0); s('solar', 64, 0.9); s('solar', 77, 0.9); s('relayMast', 96, 1.0);
  // shaft head on the pit floor
  const hy = -12.5, yel = 0xf0c33c;
  rect(sx + 6, hy, sx + 10.6, hy + 4.6, 0xd8d4ca, 3); rect(sx + 5.7, hy + 4.6, sx + 10.9, hy + 5.6, 0xd9772b, 3.1);
  line([[sx + 6, hy], [sx + 6, hy + 4.6], [sx + 10.6, hy + 4.6], [sx + 10.6, hy]], 0x17140f, 3.3);
  line([[sx, hy + 18.3], [sx + 8.4, hy + 5.6]], 0x8b8f96, 2.8);
  for (const d of [-1, 1]) thick([sx + d * 5, hy], [sx + d * 1.6, hy + 15], 0.8, yel, 3.5);
  thick([sx - 3.4, hy + 7.2], [sx + 3.4, hy + 7.2], 0.6, yel, 3.5); thick([sx - 2.1, hy + 15], [sx + 2.1, hy + 15], 0.8, yel, 3.5);
  thick([sx - 5, hy + 0.3], [sx + 3.4, hy + 7.2], 0.35, yel, 3.4); thick([sx + 5, hy + 0.3], [sx - 3.4, hy + 7.2], 0.35, yel, 3.4);
  const wheel = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.2, 24), new THREE.MeshBasicMaterial({ color: yel })); wheel.position.set(sx, hy + 16.8, 3.6); scene.add(wheel);
  rect(sx - 2.6, hy, sx + 2.6, hy + 3.6, 0xc9ccd1, 4); rect(sx - 1.1, hy, sx + 1.1, hy + 2.8, 0x2b2f36, 4.1);
  U.keyLights(scene, { sun: 1.6, hemi: 1.0 });
  U.celLight(new THREE.Vector3(-0.4, 0.55, 0.75), [1.0, 0.96, 0.9]);
  r.render(scene, cam);

  ov().innerHTML = '';
  const at = (x, y) => [(x + W / 2) / W * innerWidth, (top - y) / H * innerHeight];
  const say = (x, y, html, extra = '') => { const [X, Y] = at(x, y); return panel(html, X, Y, extra); };
  /** centred on a world point */
  const mid = (x, y, html, extra = '') => say(x, y, html, 'transform:translate(-50%,-50%);' + extra);
  say(-115.5, 25.6, '<b>THE CUT</b> &nbsp;side view of the ground under your base');
  tag(cam, [sx, -12.5 + 19, 3.6], 'Shaft head on the pit floor', 30, '#f0c33c');
  say(-115.5, -4.2, 'loose ground', 'background:rgba(48,40,28,.94);border-color:#d9c79e');
  say(-115.5, -36.6, 'basalt'); say(-115.5, -45.6, 'ore layer (ilmenite)', 'border-color:#f0a040'); say(-115.5, -70, 'old buried soil', 'border-color:#d8c27a');
  mid(23, -33.7, '<b>L1 · −20 m</b> &nbsp;home · farm · labs · data · parts');
  mid(14, -54.6, '<b>L2 · −45 m</b> &nbsp;mining and smelting');
  mid(8, -92.5, '<b>L3 · −80 m</b> &nbsp;power and deep finds');
  mid(80, -84.2, 'natural void', 'border-color:#8fa8ff');
  const [hx, hy2] = at(94, -24.8); el('txt', `left:${hx}px;top:${hy2}px;transform:translate(-50%,-50%);font-size:21px;font-weight:600`, '+ build here');
  mid(92, -39, '<b>EXTEND PASSAGE · +36 m</b><small>100◆ · about 2 min</small>', 'border:2px solid #8fdcff;text-align:center');
  cursor(...at(105, -47.4));
  const [bx, by] = at(sx - 5.5, -93.4);
  panel('<b>▼ DEEPEN SHAFT</b><small>to −110 m · 240◆</small>', bx, by, 'transform:translate(-100%,-50%);background:#f2f2ee;color:#14161a;text-align:center').querySelector('small').style.color = '#3a3f46';
  return true;
}

/* ───────── U3: sounded hollows ───────── */

export function renderHollows() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05080e);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 6000);
  const B = { x0: -112, x1: 118, z0: -72, z1: 70, y: -84 };
  const pitC = [-70, 24], pitR = [32, 26.5, 21], pitStep = 4, SQ = 0.86;
  const floorY = -pitStep * pitR.length;
  // the ground as a glass block: back and left walls with their layers and depth lines
  const wall = (pts, color, opacity) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => pts[i]), 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); scene.add(m); return m;
  };
  for (const [a, b, c, o] of [[0, -12, 0x7a6c52, 0.5], [-12, -54, 0x222a37, 0.62], [-54, -61, 0x7a4a26, 0.45], [-61, B.y, 0x1a202c, 0.7]]) {
    wall([[B.x0, a, B.z0], [B.x1, a, B.z0], [B.x1, b, B.z0], [B.x0, b, B.z0]], c, o);
    wall([[B.x0, a, B.z0], [B.x0, a, B.z1], [B.x0, b, B.z1], [B.x0, b, B.z0]], c, o * 0.82);
  }
  for (let y = -20; y > B.y; y -= 20) for (const [a, b] of [[[B.x0, y, B.z1], [B.x0, y, B.z0]], [[B.x0, y, B.z0], [B.x1, y, B.z0]]]) dashed(scene, a, b, 0.35, 0x6f8fae, 3, 3, 0.8);
  for (const [a, b] of [[[B.x0, 0, B.z1], [B.x0, B.y, B.z1]], [[B.x0, 0, B.z0], [B.x0, B.y, B.z0]], [[B.x1, 0, B.z0], [B.x1, B.y, B.z0]], [[B.x0, B.y, B.z1], [B.x0, B.y, B.z0]], [[B.x0, B.y, B.z0], [B.x1, B.y, B.z0]]]) rod(scene, a, b, 0.45, 0x6f8fae);
  // the near walls, front and right: barely tinted, with faint depth lines and clear edges down to the
  // bottom, so that everything under the surface is seen to be inside the ground
  wall([[B.x0, 0, B.z1], [B.x1, 0, B.z1], [B.x1, B.y, B.z1], [B.x0, B.y, B.z1]], 0x8fa3b8, 0.04);
  wall([[B.x1, 0, B.z0], [B.x1, 0, B.z1], [B.x1, B.y, B.z1], [B.x1, B.y, B.z0]], 0x8fa3b8, 0.09);
  for (let y = -20; y > B.y; y -= 20) for (const [a, b] of [[[B.x0, y, B.z1], [B.x1, y, B.z1]], [[B.x1, y, B.z1], [B.x1, y, B.z0]]]) dashed(scene, a, b, 0.3, 0x6f8fae, 3, 4, 0.4);
  for (const [a, b] of [[[B.x1, 0, B.z1], [B.x1, B.y, B.z1]], [[B.x0, B.y, B.z1], [B.x1, B.y, B.z1]], [[B.x1, B.y, B.z1], [B.x1, B.y, B.z0]]]) rod(scene, a, b, 0.45, 0x6f8fae);
  // the surface: a thin see-through sheet with a survey grid, holed by the pit
  const inPit = (x, z) => Math.hypot(x - pitC[0], (z - pitC[1]) / SQ) < pitR[0];
  // below ground, the pit's own surfaces show only through its mouth, as they would in solid rock
  const sunk = (mat) => {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunk;').replace('#include <project_vertex>', '#include <project_vertex>\nvSunk = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunk;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vSunk.y < -0.01) { vec3 ray = vSunk - cameraPosition; vec3 lip = cameraPosition - ray * (cameraPosition.y / ray.y); if (length(vec2(lip.x - (${pitC[0].toFixed(1)}), (lip.z - (${pitC[1].toFixed(1)})) / ${SQ})) > ${pitR[0].toFixed(1)}) discard; }`);
    };
    return mat;
  };
  const ringPts = (c, rr, n = 40) => Array.from({ length: n }, (_, k) => [c[0] + Math.cos(k / n * Math.PI * 2) * rr, c[1] + Math.sin(k / n * Math.PI * 2) * rr * SQ]);
  const sheet = new THREE.Shape([[B.x0, -B.z0], [B.x1, -B.z0], [B.x1, -B.z1], [B.x0, -B.z1]].map((p) => new THREE.Vector2(...p)));
  sheet.holes.push(new THREE.Path(ringPts(pitC, pitR[0]).map(([x, z]) => new THREE.Vector2(x, -z))));
  const sm = new THREE.Mesh(new THREE.ShapeGeometry(sheet), new THREE.MeshBasicMaterial({ color: 0x8fa3b8, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false }));
  sm.rotation.x = -Math.PI / 2; scene.add(sm);
  const grid = [];
  for (let x = B.x0; x <= B.x1; x += 23) for (let z = B.z0; z < B.z1; z += 2) if (!inPit(x, z + 1)) grid.push(x, 0, z, x, 0, Math.min(B.z1, z + 2));
  for (let z = B.z0; z <= B.z1; z += 23.66) for (let x = B.x0; x < B.x1; x += 2) if (!inPit(x + 1, z)) grid.push(x, 0, z, x + 2, 0, z);
  scene.add(U.lines(grid, 0x5b89ad, 0.5));
  for (const [a, b] of [[[B.x1, 0, B.z0], [B.x0, 0, B.z0]], [[B.x0, 0, B.z0], [B.x0, 0, B.z1]]]) rod(scene, a, b, 0.7, 0x9fc4e4);
  for (const [a, b] of [[[B.x0, 0, B.z1], [B.x1, 0, B.z1]], [[B.x1, 0, B.z1], [B.x1, 0, B.z0]]]) rod(scene, a, b, 0.4, 0x9fc4e4, 0.5);
  // the pit: a stepped bowl with a flat floor, and the shaft head standing on it
  const flatRing = (r0, r1, y, color) => {
    const s = new THREE.Shape(ringPts(pitC, r0).map(([x, z]) => new THREE.Vector2(x, -z)));
    if (r1) s.holes.push(new THREE.Path(ringPts(pitC, r1).map(([x, z]) => new THREE.Vector2(x, -z))));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 40), sunk(U.toon({ color, side: THREE.DoubleSide }))); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m);
  };
  const circle = (rr, y, color, t) => { const p = ringPts(pitC, rr); p.forEach(([x, z], i) => { const [x1, z1] = p[(i + 1) % p.length]; sunk(rod(scene, [x, y, z], [x1, y, z1], t, color).material); }); };
  pitR.forEach((rr, i) => {
    const y = -(i + 1) * pitStep, pts = ringPts(pitC, rr), pos = [];
    flatRing(rr, pitR[i + 1] ?? 0, y, i === pitR.length - 1 ? 0x9a948a : i % 2 ? 0xa8823f : 0xc29a63);
    pts.forEach(([x, z], k) => { const [x1, z1] = pts[(k + 1) % pts.length]; pos.push(x, y, z, x1, y, z1, x1, y + pitStep, z1, x, y, z, x1, y + pitStep, z1, x, y + pitStep, z); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, sunk(U.toon({ color: 0x80602f, side: THREE.DoubleSide }))));
    circle(rr, y + pitStep + 0.1, i ? 0x3a2c14 : 0xf0d49a, i ? 0.35 : 0.8);
  });
  shaftHead(scene, pitC[0] - 2.5, floorY, pitC[1], 0.95);
  // the shaft: one solid column from the pit floor down to the drifts
  const deep = -46;
  const column = box(scene, pitC[0] - 2.5, deep, pitC[1], 6.4, floorY - 0.4 - deep, 6.4, 0xe8b422);
  for (let y = floorY - 5; y > deep + 3; y -= 5) scene.add(U.lines([column.position.x - 3.3, y, pitC[1] + 3.3, column.position.x + 3.3, y, pitC[1] + 3.3, column.position.x + 3.3, y, pitC[1] + 3.3, column.position.x + 3.3, y, pitC[1] - 3.3], 0x4a3808));
  box(scene, pitC[0] - 2.5, deep - 3, pitC[1], 11, 6.5, 11, 0xc89622);
  const put = (id, x, y, z, o = {}) => scene.add(U.building(id, x, y, z, { maxH: 13, scale: 1.3, ...o }));
  put('lander', -9, 0, -58, { lit: 0 }); put('solar', 21, 0, -61, { lit: 0 }); put('solar', -74, 0, -52, { lit: 0 }); put('solar', -52, 0, -56, { lit: 0 }); put('smelter', 8, 0, -56, { lit: 0 }); put('relayMast', -24, 0, -62, { lit: 0 });   // at the back edge, over no cavern
  // half tubes (open on top) and bowls, seen from above
  /** `gap` leaves a stretch of the lip lines open. */
  const trough = (pts, rad, color, inner, gap = null) => {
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
    const l = []; for (let i = 0; i < N; i++) for (const e of [0, 1]) { const a = rims[i * 2 + e], b = rims[i * 2 + 2 + e]; if (!gap?.(a, b, e)) l.push(a.x, a.y, a.z, b.x, b.y, b.z); }
    scene.add(U.lines(l, 0x9fd4ff, 0.95));
  };
  const bowl = (x, y, z, rad, color, inner) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(rad, 30, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), U.toon({ color, side: THREE.DoubleSide }));
    m.scale.y = 0.6; m.position.set(x, y, z); scene.add(m);
    const f = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.82, 30), U.toon({ color: inner })); f.rotation.x = -Math.PI / 2; f.position.set(x, y - rad * 0.34, z); scene.add(f);
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, b = (k + 1) / 40 * Math.PI * 2; rod(scene, [x + Math.cos(a) * rad, y, z + Math.sin(a) * rad], [x + Math.cos(b) * rad, y, z + Math.sin(b) * rad], 0.7, 0x9fd4ff); }
    return y - rad * 0.34;
  };
  /** A dashed line straight down from a mark lying on the surface to the thing under it. */
  const drop = (x, y, z, color = 0xd6ecff) => {
    dashed(scene, [x, 0, z], [x, y, z], 0.65, color, 3.4, 2.2);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(x, 0.3, z); scene.add(disc);
  };
  const A = [-6, -36, -20], Bf = [50, -42, 12], C = [97, -48, -34];
  const tube = [[-64, -66, 50], [-30, -68, 40], [8, -66, 44], [44, -68, 52], [80, -66, 40], [112, -68, 40]];
  // the shaft's tunnel into the lava tube: each line along it ends on the lip of the tube's far wall
  const sh = [pitC[0] - 2.5, -43, pitC[1]];
  const tubeCurve = new THREE.CatmullRomCurve3(tube.map((p) => new THREE.Vector3(...p)));
  const farLip = Array.from({ length: 81 }, (_, i) => {           // the same points trough() gives that lip
    const p = tubeCurve.getPoint(i / 80), d = tubeCurve.getTangent(i / 80), side = new THREE.Vector3(-d.z, 0, d.x).normalize();
    return p.addScaledVector(side, -11.5 * (1 + (U.hash(i, 12, 41) - 0.5) * 0.16));
  });
  const way = new THREE.Vector3(-50 - sh[0], 0, 34 - sh[2]).normalize(), across = new THREE.Vector3(-way.z, 0, way.x), JR = 4.2;
  /** where a level line from `p`, heading `way`, reaches the lip */
  const onLip = (p) => {
    for (let i = 0; i < 80; i++) {
      const a = farLip[i], ex = farLip[i + 1].x - a.x, ez = farLip[i + 1].z - a.z, det = ex * way.z - ez * way.x;
      const t = (ex * (a.z - p.z) - ez * (a.x - p.x)) / det, u = (way.x * (a.z - p.z) - way.z * (a.x - p.x)) / det;
      if (t > 0 && u >= 0 && u <= 1) return new THREE.Vector3(p.x + way.x * t, a.y + (farLip[i + 1].y - a.y) * u, p.z + way.z * t);
    }
    throw new Error('the tunnel misses the tube');
  };
  /** a line along the tunnel, `off` metres to one side of its middle and `down` metres below */
  const along = (off, down) => {
    const a = new THREE.Vector3(...sh).addScaledVector(across, off), b = onLip(a);
    b.addScaledVector(way, -down * 0.8);        // lower down, stop short of the tube's rough wall
    a.y -= down; b.y -= down;
    return [a, b];
  };
  const join = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((j) => along(Math.cos(Math.PI * j / 8) * JR, Math.sin(Math.PI * j / 8) * JR * 0.75));
  const joinX = [join[0][1].x, join[8][1].x].sort((a, b) => a - b);
  trough(tube, 11.5, 0x4a4652, 0x6b6470, (a, b, far) => far === 1 && (a.x + b.x) / 2 > joinX[0] && (a.x + b.x) / 2 < joinX[1]);
  bowl(...A, 24, 0x57504a, 0x8d7c66);
  bowl(...Bf, 19, 0x46535a, 0x4f7446);
  bowl(...C, 15, 0x3b4150, 0x39414f);
  // drifts already bought: built, straight
  // every tunnel end runs on into the wall of what it joins
  trough([sh, [-23.5, -39, -8.4]], 4.2, 0x7d828b, 0xaeb4be);
  const skin = (strips, color) => {
    const pos = [];
    for (let j = 0; j + 1 < strips.length; j++) { const [a, b] = strips[j], [d, c] = strips[j + 1]; for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, U.toon({ color, side: THREE.DoubleSide })));
  };
  skin(join, 0x7d828b);
  skin([along(JR * 0.62, JR * 0.55), along(-JR * 0.62, JR * 0.55)], 0xaeb4be);
  scene.add(U.lines([join[0], join[8]].flatMap(([a, b]) => [a.x, a.y, a.z, b.x, b.y, b.z]), 0x9fd4ff, 0.95));
  trough([[9, -40, -11], [34.2, -45, 3]], 4.2, 0x7d828b, 0xaeb4be);
  // the drift being bought: a dashed ghost from the farm to the new chamber
  const d0 = [62.5, -46, -0.4], d1 = [89, -51, -26];
  const dv = [d1[0] - d0[0], d1[2] - d0[2]], dl = Math.hypot(...dv), side = [-dv[1] / dl * 4.6, dv[0] / dl * 4.6];
  wall([[d0[0] + side[0], d0[1], d0[2] + side[1]], [d1[0] + side[0], d1[1], d1[2] + side[1]], [d1[0] - side[0], d1[1], d1[2] - side[1]], [d0[0] - side[0], d0[1], d0[2] - side[1]]], 0x45b4ff, 0.3);
  for (const k of [-1, 1]) dashed(scene, [d0[0] + side[0] * k, d0[1], d0[2] + side[1] * k], [d1[0] + side[0] * k, d1[1], d1[2] + side[1] * k], 1.3, 0x8fdcff, 4.5, 3);
  // modules and people in the hollows
  const fa = A[1] - 24 * 0.34, fb = Bf[1] - 19 * 0.34;
  put('habitat', -16, fa, -24, { scale: 1.6 }); put('habitat', 3, fa, -12, { scale: 1.6 }); put('lab', 2, fa, -33, { scale: 1.4, mounted: false });
  put('hydroponics', 50, fb, 12, { scale: 1.5, maxH: 11 });
  const ft = -68 - 11.5 * 0.55;
  put('serverMonolith', 12, ft, 44, { cold: true, scale: 1.0, maxH: 9 }); put('serverMonolith', 23, ft, 46, { cold: true, scale: 1.0, maxH: 9 }); put('storageYard', 50, ft, 51, { scale: 1.1, maxH: 8 });
  [[-9, fa, -10], [-22, fa, -13], [11, fa, -23], [38, fb, 19], [61, fb, 18], [1, ft, 45], [35, ft, 50]].forEach(([x, y, z], i) => scene.add(U.person(x, y, z, [0xf2efe6, 0xff9d3c, 0x8fd0ff][i % 3], 2.1)));
  // ore lens, sounded; an echo, only guessed
  const lens = (x, y, z, sx, solid) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const m = new THREE.Mesh(g, solid ? U.toon({ color: 0xd9772b, emissive: 0x4a2408 }) : new THREE.MeshBasicMaterial({ color: 0xf0a040, wireframe: true, transparent: true, opacity: 0.65 }));
    m.scale.set(sx, sx * 0.26, sx * 0.7); m.position.set(x, y, z); scene.add(m); if (solid) scene.add(edges(m, 0x1a0f06, 10));
  };
  const ore = [-94, -58, 54], echo = [56, -66, -56];
  lens(...ore, 16, true); lens(...echo, 13, false);
  // drop lines: each hollow hangs straight below its mark on the surface
  drop(A[0], A[1], A[2] - 24); drop(Bf[0], Bf[1], Bf[2] - 19); drop(C[0], C[1], C[2] - 15);
  drop(-54, -66.5, 55); drop(ore[0], ore[1] + 4, ore[2], 0xf0a040); drop(echo[0], echo[1] + 3, echo[2], 0xf0a040);
  U.keyLights(scene, { sun: 1.9, hemi: 1.0 });
  for (const [x, y, z, c] of [[A[0], -22, A[2], 0xffc682], [Bf[0], -28, Bf[2], 0x9dff6a], [22, -56, 44, 0x5fb4ff]]) { const l = new THREE.PointLight(c, 500, 55, 1.3); l.position.set(x, y, z); scene.add(l); }
  U.orbit(cam, [0, -36, 0], 700, 31, Math.PI / 2 - 0.2);
  const pts = []; for (const y of [0, B.y]) for (const x of [B.x0, B.x1]) for (const z of [B.z0, B.z1]) pts.push([x, y, z]);
  fit(cam, pts, [24, 70, 1576, 832]);
  r.render(scene, cam);

  ov().innerHTML = '';
  panel('<b>HIDDEN HOLLOWS</b> &nbsp;see-through view: what the survey has found under you', 18, 16);
  tag(cam, [pitC[0] - 2.5, 3, pitC[1] - 14], 'PIT AND SHAFT<small>pit floor 12 m down</small>', 44, '#f0c33c', -40);
  /** a point on the near side of a bowl, a little under its rim: `a` is the bearing from due south, east positive */
  const onBowl = ([x, y, z], rad, a = 0) => [x + Math.sin(a) * rad * 0.92, y - rad * 0.6 * 0.39, z + Math.cos(a) * rad * 0.92];
  tag(cam, onBowl(A, 24, -0.35), 'CAVERN A · HOMES · 44 m<small>natural cave, walls sealed</small>', -62);
  tag(cam, onBowl(Bf, 19), 'CAVERN B · FARM · 49 m', -30, null, -112);   // short, to stay off the lava tube
  tag(cam, [-44, -76, 47], 'LAVA TUBE · 74 m<small>data halls and stores</small>', -18, '#8fa8ff', -100);
  tag(cam, onBowl(C, 15), 'CAVERN C · 53 m<small>surveyed · empty</small>', -56, null, 14);
  tag(cam, [ore[0] - 4, ore[1] + 3, ore[2] - 8], 'ILMENITE ORE · 58 m<small>surveyed · mine it</small>', 34, '#f0a040', -34);
  tag(cam, [echo[0], echo[1] + 3.4, echo[2]], '? SOMETHING DOWN THERE<small>about 66 m · not yet checked</small>', 62, '#f0a040', 16);
  const mid = [(d0[0] + d1[0]) / 2, (d0[1] + d1[1]) / 2, (d0[2] + d1[2]) / 2];
  tag(cam, [mid[0] + 2, mid[1], mid[2] + 3], 'NEW TUNNEL B → C · 33 m<small>95◆ · about 2 min</small>', -128, '#8fdcff', 92);
  cursor(...scr(cam, [d1[0] - 4, d1[1], d1[2] + 4]));
  bar([['BUY TUNNEL · 95◆', true], ['SURVEY', false]], 800, 846);
  return true;
}

/* ───────── U4: free dig ───────── */

export function renderVoxel() {
  const r = U.renderer();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c10);
  const cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 6000);
  const NX = 40, NY = 17, NZ = 30, C = 4;
  const XC = 13, ZC = 20;                      // the front right corner is cut away: x >= XC and z >= ZC
  const PX = 23, PZ = 17;                      // the pit, which the cut runs through
  const pitR = [10.2, 8.4, 6.6];               // cells, one radius per layer; the floor is the top of layer 3
  // what has been dug: [x0, x1, y0, y1, z0, z1] in blocks, y counted downward
  const dug = [
    [PX, PX, 3, 11, ZC - 1, ZC - 1],           // shaft, ending on the lowest floor
    [15, 21, 5, 7, ZC - 2, ZC - 1],            // homes
    [22, 22, 7, 7, ZC - 1, ZC - 1],
    [27, 33, 9, 11, ZC - 2, ZC - 1],           // farm
    [24, 26, 11, 11, ZC - 1, ZC - 1],
  ];
  const isDug = (x, y, z) => dug.some(([a, b, c, d, e, f]) => x >= a && x <= b && y >= c && y <= d && z >= e && z <= f);
  const solid = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) return false;
    if (x >= XC && z >= ZC) return false;
    if (y < pitR.length && Math.hypot(x - PX, z - PZ) < pitR[y]) return false;
    return !isDug(x, y, z);
  };
  const shade = (y) => (y < 1 ? 0xa49c8e : y < 3 ? 0x8d8578 : y < 8 ? 0x5a5860 : y < 9 ? 0x9a5a2a : y < 12 ? 0x4e4c56 : y < 13 ? 0x6d5434 : 0x41404a);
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
    inst.setColorAt(i, col(shade(y), 0.92 + 0.16 * U.hash(x, y, z + 5)));
    // ink only where a block face turns a corner
    const h = C / 2;
    for (const [a, b] of [[[1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, -1, 0]], [[1, 0, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, -1]]]) {
      const open = (n) => !solid(x + n[0], y - n[1], z + n[2]);
      if (!(open(a) && open(b))) continue;
      const t = [0, 1, 2].map((k) => 1 - Math.abs(a[k]) - Math.abs(b[k]));
      const e = [0, 1, 2].map((k) => p[k] + (a[k] + b[k]) * (h + 0.03));
      ink.push(e[0] - t[0] * h, e[1] - t[1] * h, e[2] - t[2] * h, e[0] + t[0] * h, e[1] + t[1] * h, e[2] + t[2] * h);
    }
  });
  scene.add(inst, U.lines(ink, 0x0b0b0d));

  // the face of the cut, and the edges of a dug box in metres
  const front = at(0, 0, ZC)[2] - C / 2;
  const span = ([a, b, c, d, e, f]) => ({ x0: at(a, 0, 0)[0] - C / 2, x1: at(b, 0, 0)[0] + C / 2, y1: -c * C + C / 2, y0: -d * C - C / 2, z0: at(0, 0, e)[2] - C / 2, z1: at(0, 0, f)[2] + C / 2 });
  const plane = (w, h, color, x, y, z, flat) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); if (flat) pl.rotation.x = -Math.PI / 2; pl.position.set(x, y, z); scene.add(pl); };
  const lit = (q, floor, back) => {
    const s = span(q), w = s.x1 - s.x0 - 0.2, cx = (s.x0 + s.x1) / 2;
    plane(w, s.z1 - s.z0, floor, cx, s.y0 + 0.08, (s.z0 + s.z1) / 2, true);
    plane(w, s.y1 - s.y0, back, cx, (s.y0 + s.y1) / 2, s.z0 + 0.08, false);
    for (let x = s.x0 + 4; x < s.x1; x += 8) plane(3.4, 0.7, 0xfff0c8, x, s.y1 - 1.2, s.z0 + 0.14, false);
    return s;
  };
  const homes = lit(dug[1], 0xc2ab86, 0x8f6c46), farm = lit(dug[3], 0x55703f, 0x2f4c29);
  for (const i of [2, 4]) { const s = span(dug[i]); for (let x = s.x0 + 2; x < s.x1; x += 8) plane(1.6, 0.6, 0xffd494, x, s.y1 - 0.8, s.z0 + 0.1, false); }
  const inRoom = (id, x, s, z, o = {}) => scene.add(U.building(id, x, s.y0 + 0.1, z, { maxH: 8.4, ...o }));
  inRoom('habitat', homes.x0 + 7, homes, front - 4.4); inRoom('habitat', homes.x0 + 19.5, homes, front - 4.4);
  inRoom('hydroponics', farm.x0 + 7, farm, front - 4.4); inRoom('hydroponics', farm.x0 + 17.5, farm, front - 4.4);
  for (let i = 0; i < 3; i++) { box(scene, farm.x0 + 24.8, farm.y0, front - 6.2 + i * 2.2, 3.4, 0.7, 1.5, 0x3f4a35); box(scene, farm.x0 + 24.8, farm.y0 + 0.7, front - 6.2 + i * 2.2, 3, 0.6, 1.2, 0x86d147, false); }
  [[homes.x0 + 13.2, homes, 2, 0xf2efe6], [homes.x0 + 25.4, homes, 2.5, 0xff9d3c], [homes.x0 + 1.8, homes, 1.5, 0x8fd0ff], [farm.x0 + 12.4, farm, 1.5, 0xf2efe6], [farm.x0 + 28.8, farm, 2.5, 0xff9d3c]]
    .forEach(([x, s, dz, c]) => scene.add(U.person(x, s.y0, front - dz, c, 1.9)));

  // surface: a few buildings, and the shaft head standing on the flat floor of the pit
  const put = (id, x, z, o = {}) => { const p = at(x, 0, z); scene.add(U.building(id, p[0], C / 2, p[2], { maxH: 11, lit: 0, scale: 1.2, ...o })); };
  put('lander', 9, 5); put('solar', 33, 4); put('solar', 36, 8); put('smelter', 5, 23); put('battery', 4, 11);
  const floorY = -pitR.length * C + C / 2;
  shaftHead(scene, at(PX, 0, 0)[0], floorY, front - 5.2, 0.9);

  // the lift in the shaft: two guide rails and a cage, so the head visibly leads down to the rooms
  const sx = at(PX, 0, 0)[0], shaftEnd = -11 * C - C / 2;
  for (const dx of [-1.35, 1.35]) rod(scene, [sx + dx, floorY, front - 2.2], [sx + dx, shaftEnd, front - 2.2], 0.5, 0xf0c33c);
  box(scene, sx, -30, front - 2.2, 3.2, 4, 3.2, 0xc89622);

  // the block selection being dug: 4 wide, 3 high and 2 deep, in uncut rock one block east of the farm,
  // drawn through the face of the cut so that both blocks of depth show
  const g = span([35, 38, 9, 11, ZC - 2, ZC - 1]);
  const gz = g.z1 + 0.2;
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(g.x1 - g.x0, g.y1 - g.y0, gz - g.z0), new THREE.MeshBasicMaterial({ color: 0x2aa8ff, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false }));
  ghost.position.set((g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2, (g.z0 + gz) / 2); ghost.renderOrder = 10; scene.add(ghost);
  const wire = (a, b) => { const m = rod(scene, a, b, 0.45, 0xd6f2ff, 0.999); m.material.depthTest = false; m.renderOrder = 11; };
  for (let x = g.x0; x <= g.x1 + 0.1; x += C) { wire([x, g.y0, gz], [x, g.y1, gz]); wire([x, g.y1, gz], [x, g.y1, g.z0]); }
  for (let y = g.y0; y <= g.y1 + 0.1; y += C) { wire([g.x0, y, gz], [g.x1, y, gz]); wire([g.x1, y, gz], [g.x1, y, g.z0]); }
  for (const z of [g.z0 + C, g.z0]) { wire([g.x0, g.y1, z], [g.x1, g.y1, z]); wire([g.x1, g.y0, z], [g.x1, g.y1, z]); }

  U.keyLights(scene, { sun: 1.9, hemi: 0.95 });
  for (const [s, c] of [[homes, 0xffc070], [farm, 0x9dff6a]]) { const l = new THREE.PointLight(c, 90, 17, 1.4); l.position.set((s.x0 + s.x1) / 2, s.y1 - 2, front - 4); scene.add(l); }
  U.orbit(cam, [6, -28, 4], 560, 25, Math.PI / 2 - 0.5);
  // every corner of the block that is left after the cut, top and bottom
  const X0 = at(0, 0, 0)[0] - 2, X1 = at(NX - 1, 0, 0)[0] + 2, Z0 = at(0, 0, 0)[2] - 2, Z1 = at(0, 0, NZ - 1)[2] + 2, Xc = at(XC, 0, 0)[0] - 2;
  const pts = []; for (const y of [C / 2, -NY * C + C / 2]) for (const [x, z] of [[X0, Z0], [X1, Z0], [X1, front], [Xc, front], [Xc, Z1], [X0, Z1]]) pts.push([x, y, z]);
  fit(cam, pts, [60, 72, 1540, 830]);
  r.render(scene, cam);

  ov().innerHTML = '';
  panel('<b>FREE DIG</b> &nbsp;any block, any direction (front corner cut away to show it)', 18, 16);
  tag(cam, [sx, floorY + 18.5, front - 5.2], 'SHAFT HEAD<small>on the floor of the pit</small>', 40, '#f0c33c');
  tag(cam, [homes.x0 + 8, homes.y0, front], 'HOMES', -30);
  tag(cam, [farm.x0 + 10, farm.y0, front], 'FARM', -30);
  tag(cam, [(g.x0 + g.x1) / 2 + 2, g.y1, gz], 'DIG 4 × 3 × 2 = 24 blocks<small>60◆ · about 2 min · roof OK</small>', 104, '#8fdcff', 20);
  cursor(...scr(cam, [g.x1 - 1.5, g.y0 + 2.5, gz]));
  bar([['DIG BLOCKS', true], ['ROOF SUPPORT', false], ['FILL', false]], 800, 846);
  return true;
}
