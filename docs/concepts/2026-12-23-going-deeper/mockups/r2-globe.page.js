// MOCK-UP, not game code: the Moon as a real 3D globe, painted entirely by code (no image files).
// Real: the features in r2-globe-data.js, the home sites and outpost places (src/data), faction names, glyphs and trim colours.
// Same as the flat mock-up (r2-moon-map.js): the 32 areas, how their borders are bent, and who holds each one (passed in).
// Made up: every shade and tone, the sea outlines, the small craters, the ray directions, the mountain arcs, the strip mines.
//   ?pic=near | strip
import * as THREE from 'three';
import { FEATURES, MOON_RADIUS_KM } from './r2-globe-data.js';
import { FACTIONS, FACTION_ORDER } from '/src/data/factions.ts';
import { SITES } from '/src/data/sites.ts';
import { PROSPECTS } from '/src/data/lunarMap.ts';

const Q = new URLSearchParams(location.search);
const PIC = Q.get('pic') ?? 'near';
const FLAT = window.__flat; // { state: { areaId: { kind, who } }, held: {...} } read from the flat mock-up
const RAD = Math.PI / 180;
const TX = '\uFE0E';
const W = 1600, H = 900, SS = 2;
const COL = Object.fromEntries(FACTION_ORDER.map((f) => [f, FACTIONS[f].livery.trim]));
const GLY = Object.fromEntries(FACTION_ORDER.map((f) => [f, FACTIONS[f].glyph + TX]));
const NAME = Object.fromEntries(FACTION_ORDER.map((f) => [f, FACTIONS[f].short]));

// ─────────────────────────── the areas (copied from r2-moon-map.js) ───────────────────────────
const A = (id, name, lat, lon, w) => ({ id, name, lat, lon, w });
const AREAS = [
  A('tranq', 'Tranquillity', -1, 20, 0), A('maskelyne', 'Maskelyne', 7, 36, 0), A('serenity', 'Serenity', 27, 24, 1),
  A('apennine', 'Apennines', 21, 2, 0), A('imbrium', 'Imbrium', 40, -16, 3), A('copernicus', 'Copernicus', 9, -21, 0),
  A('fraMauro', 'Fra Mauro', -7, -19, 0), A('nubium', 'Nubium', -25, -28, 3), A('marius', 'Marius Hills', 11, -60, 0),
  A('aristarchus', 'Aristarchus', 24, -44, -1), A('rumker', 'Rümker', 42, -51, 2), A('descartes', 'Descartes', -14, 14, 1),
  A('fecund', 'Fecunditas', -10, 50, 1), A('crisium', 'Crisium', 19, 62, 1), A('tycho', 'Tycho', -46, -13, 4),
  A('nectar', 'Maurolycus', -42, 30, 3), A('orientale', 'Orientale', -18, -90, 4), A('australe', 'Australe', -38, 88, 4),
  A('marginis', 'Marginis', 26, 100, 1), A('hermite', 'North Pole', 80, -80, 6), A('haworth', 'Haworth', -83.5, -16, 0),
  A('cabeus', 'Cabeus', -82.5, -78, 1), A('shoemaker', 'Shoemaker', -83, 60, 0.5), A('schrodinger', 'Schrödinger', -68, 140, 1),
  A('compton', 'Compton', 52, 118, 4), A('moscow', 'Moscoviense', 27, 148, 2), A('hertz', 'Hertzsprung', 18, -138, 9),
  A('daedalus', 'Daedalus', -6, 180, 2), A('ingenii', 'Ingenii', -28, 154, -1), A('karman', 'Von Kármán', -52, 184, 0),
  A('apollo', 'Apollo', -30, -148, 4), A('shackleton', 'Shackleton Rim', -90, 0, 0),
];
const CAP = AREAS.findIndex((a) => a.id === 'shackleton');
const CAP_DEG = 1.2;

// ─────────────────────────── maths (z is north, x faces the Earth) ───────────────────────────
const vec = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PERM = (() => { const r = mulberry(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return Uint8Array.from([...p, ...p]); })();
const hv = (x, y, z) => PERM[PERM[PERM[x & 255] + (y & 255)] + (z & 255)] / 255;
function noise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hv(xi, yi, zi), hv(xi + 1, yi, zi), u), l(hv(xi, yi + 1, zi), hv(xi + 1, yi + 1, zi), u), v),
    l(l(hv(xi, yi, zi + 1), hv(xi + 1, yi, zi + 1), u), l(hv(xi, yi + 1, zi + 1), hv(xi + 1, yi + 1, zi + 1), u), v), w) * 2 - 1;
}
const fbm = (p, f, oct = 3) => { let s = 0, a = 0.55, k = f; for (let i = 0; i < oct; i++) { s += a * noise(p[0] * k + i * 17.1, p[1] * k + i * 5.3, p[2] * k + i * 11.7); a *= 0.55; k *= 2.13; } return s; };
const SEEDS = AREAS.map((a) => vec(a.lat, a.lon));
function areaAt(p) {
  if (p[2] < -Math.cos(CAP_DEG * RAD)) return CAP;
  const t = clamp((p[2] + 0.9) / (-0.09));
  const calm = 1 - 0.7 * t * t * (3 - 2 * t);
  let x = p[0] + calm * 0.075 * fbm(p, 4.1, 3), y = p[1] + calm * 0.075 * fbm([p[1], p[2], p[0]], 4.1, 3), z = p[2] + calm * 0.075 * fbm([p[2], p[0], p[1]], 4.1, 3);
  const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
  let best = 0, bd = 1e9;
  for (let i = 0; i < AREAS.length; i++) {
    if (i === CAP) continue;
    const s = SEEDS[i];
    const d = Math.acos(clamp(x * s[0] + y * s[1] + z * s[2], -1, 1)) - AREAS[i].w * RAD;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const holding = (i) => FLAT.state[AREAS[i].id];

// ─────────────────────────── the strip mines (made up) ───────────────────────────
// [lat, lon, size in km (the design's three: 100, 200, 300), turn in degrees]
const PITS = PIC === 'strip' ? [
  // three big ones side by side, with walls between (the game's pits never join)
  [19.5, 3.0, 300, 4], [25.5, 14.5, 300, 4], [12.0, 14.0, 300, 4],
  // on their own, in the design's three sizes
  [20.0, 57.5, 300, 0], [-9.0, 48.0, 200, 10], [7.0, 40.0, 200, 16], [37.0, 30.0, 100, 0], [-16.0, 56.0, 100, 8], [10.0, 68.0, 100, 2],
] : [];
const PIT_DEPTH = 0.03; // of the radius: about 52 km
const pitGeo = PITS.map(([lat, lon, km, turn]) => ({ c: vec(lat, lon), ap: (km / 2 / MOON_RADIUS_KM) * Math.cos(Math.PI / 8), turn: turn * RAD, lat, lon, km }));
function pitQ(p, g) {
  if (dot(p, g.c) < Math.cos(g.ap * 2.5)) return { q: 9 };
  const c = g.c, l = Math.hypot(c[0], c[1]), e = [-c[1] / l, c[0] / l, 0], n = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]];
  const x = dot(p, e), y = dot(p, n);
  let q = 0;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + g.turn; q = Math.max(q, x * Math.cos(a) + y * Math.sin(a)); }
  return { q: q / g.ap };
}
/** every strip mine lies on ground its digger holds, and on nobody's base (checked, and reported to the runner) */
const pitCheck = pitGeo.map((g) => {
  const c = g.c, l = Math.hypot(c[0], c[1]), e = [-c[1] / l, c[0] / l, 0], n = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]];
  const bad = new Set();
  const r = g.km / 2 / MOON_RADIUS_KM;
  for (let i = 0; i <= 10; i++) for (let j = 0; j < 48; j++) {
    const th = r * i / 10, a = j / 48 * 2 * Math.PI;
    const p = [0, 1, 2].map((k) => c[k] * Math.cos(th) + (e[k] * Math.cos(a) + n[k] * Math.sin(a)) * Math.sin(th));
    const s = holding(areaAt(p));
    if (!(s.kind === 'held' && s.who[0] === 'robots')) bad.add(AREAS[areaAt(p)].id);
  }
  return { at: [g.lat, g.lon], km: g.km, outside: [...bad] };
});

// ─────────────────────────── the features, packed for the painter ───────────────────────────
const km = (v) => v / MOON_RADIUS_KM;
const by = (kind) => FEATURES.filter((f) => f.kind === kind);
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);

// seas: every ellipse of every sea. The last number is how ragged the coast is.
const RAGGED = { 'Mare Crisium': 0.55, 'Mare Serenitatis': 0.62, 'Mare Imbrium': 0.72, 'Mare Humorum': 1.0, 'Mare Nectaris': 1.15, 'Mare Moscoviense': 0.8, 'Mare Orientale': 0.8, 'Oceanus Procellarum': 1.35, 'Mare Frigoris': 2.3, 'Mare Tranquillitatis': 0.9, 'Mare Vaporum': 1.5, 'Sinus Aestuum': 1.6, 'Mare Cognitum': 1.4, 'Mare Insularum': 1.5, 'Mare Nubium': 1.1 };
const seaA = [], seaB = [], seaC = [];
for (const f of by('mare')) {
  const blobs = f.blobs ?? [[f.lat, f.lon, f.r, f.r, 0]];
  for (const [lat, lon, rx, ry, turn] of blobs) {
    const c = vec(lat, lon);
    seaA.push(v4(c[0], c[1], c[2], f.dark));
    seaB.push(v4(km(rx), km(ry), Math.cos(turn * RAD), Math.sin(turn * RAD)));
    seaC.push(v4(RAGGED[f.name] ?? 0.9, Math.cos(Math.min(3, km(Math.max(rx, ry)) * 1.7)), f.name === 'Mare Tranquillitatis' ? 1 : 0, 0));
  }
}
// craters with rims: the named ones, and the dark-floored ones
const PEAKS = new Set(['Theophilus', 'Petavius', 'Tsiolkovskiy', 'Humboldt', 'Compton', 'Langrenus']);
const craterA = [], craterB = [];
for (const f of [...by('crater'), ...by('darkCrater')]) {
  const c = vec(f.lat, f.lon);
  craterA.push(v4(c[0], c[1], c[2], km(f.r)));
  craterB.push(v4(f.bright ?? 0, f.kind === 'darkCrater' ? f.dark : 0, PEAKS.has(f.name) ? 1 : 0, f.name === 'Apollo' ? 0.5 : 1));
}
// ray craters, with each ray written out: [angle from east (deg), length km, half-width km, strength]
const RAYS = {
  // Tycho's best-known streaks, roughly: the long one over Serenity, a pair to the north-west, others all round
  Tycho: [[61, 2150, 27, 1], [70, 1250, 17, 0.8], [143, 1500, 30, 1], [153, 1350, 17, 1], [178, 1150, 18, 0.7], [196, 800, 14, 0.6], [228, 1000, 20, 0.8],
    [262, 700, 16, 0.6], [303, 900, 18, 0.7], [338, 1500, 22, 0.95], [8, 1200, 15, 0.8], [32, 800, 12, 0.55], [98, 1100, 13, 0.65], [120, 700, 12, 0.5], [352, 700, 30, 0.45], [215, 600, 30, 0.4]],
};
const rayA = [], rayB = [], rays = [];
{
  const r = mulberry(4242);
  for (const f of by('rayed')) {
    let list = RAYS[f.name];
    if (!list) {
      const n = f.name === 'Copernicus' ? 26 : f.r >= 30 ? 13 : 11;
      list = [];
      for (let i = 0; i < n; i++) {
        const az = (i + r() * 1.7 - 0.35) * 360 / n;
        const len = f.rayKm * (0.22 + 0.78 * r() ** 1.4);
        list.push([az, len, f.name === 'Copernicus' ? 6 + 24 * r() ** 2 : 4 + 9 * r(), 0.3 + 0.7 * r()]);
      }
    }
    const c = vec(f.lat, f.lon);
    const max = Math.max(...list.map((x) => x[1]));
    rayA.push(v4(c[0], c[1], c[2], km(f.r)));
    rayB.push(v4(f.bright, km(max), rays.length, list.length));
    for (const [az, len, wid, s] of list) rays.push(v4(az * RAD, km(len), km(wid), s));
  }
}
// mountain arcs round Imbrium (made up to help the eye; not in the data file): [lat, lon] pairs, width km
const ARCS = [
  [[27.5, 0.5], [22.5, -0.5], [18.8, -4], [16.5, -9], [15.5, -13.5]], // Apennines
  [[47, -3], [46, 1.5], [42.5, 5], [39, 9]],                          // Alps and Caucasus
  [[47, -37], [49, -32.5], [48.3, -27], [45.5, -25]],                 // Jura, round Iridum
  [[14, -16], [14.5, -23], [15.5, -28]],                              // Carpathians
];
const arcSeg = [];
for (const a of ARCS) for (let i = 0; i + 1 < a.length; i++) arcSeg.push([v3(vec(...a[i])), v3(vec(...a[i + 1]))]);

const patch = FEATURES.find((f) => f.kind === 'patch');
const spa = FEATURES.find((f) => f.kind === 'basin');
const rings = FEATURES.find((f) => f.kind === 'rings');
const swirl = FEATURES.find((f) => f.kind === 'swirl');
const at = (f) => { const c = vec(f.lat, f.lon); return v4(c[0], c[1], c[2], km(f.r)); };

const holder = AREAS.map((a) => {
  const s = FLAT.state[a.id];
  const i = s.who.map((f) => FACTION_ORDER.indexOf(f));
  return v4(s.kind === 'free' ? 0 : s.kind === 'held' ? 1 : 2, i[0] ?? 0, i[1] ?? i[0] ?? 0, 0);
});

const permTex = new THREE.DataTexture(PERM, 512, 1, THREE.RedFormat, THREE.UnsignedByteType);
permTex.minFilter = permTex.magFilter = THREE.NearestFilter;
permTex.needsUpdate = true;

const pad = (arr, n, make) => { const a = arr.slice(); while (a.length < n) a.push(make()); return a; };
const zero4 = () => new THREE.Vector4(), zero3 = () => new THREE.Vector3();
const hex = (h) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
const NSEA = seaA.length, NCRATER = craterA.length, NRAYED = rayA.length, NRAY = rays.length, NARC = arcSeg.length, NPIT = 16;

const uniforms = {
  uPerm: { value: permTex },
  uSeaA: { value: seaA }, uSeaB: { value: seaB }, uSeaC: { value: seaC }, uNSea: { value: NSEA },
  uCraterA: { value: craterA }, uCraterB: { value: craterB }, uNCrater: { value: NCRATER },
  uRayA: { value: rayA }, uRayB: { value: rayB }, uRay: { value: rays }, uNRayed: { value: NRAYED },
  uArcA: { value: arcSeg.map((s) => s[0]) }, uArcB: { value: arcSeg.map((s) => s[1]) }, uNArc: { value: NARC },
  uPatch: { value: at(patch) }, uSpa: { value: at(spa) }, uRings: { value: at(rings) }, uRingR: { value: new THREE.Vector2(km(rings.rings[0]), km(rings.rings[1])) }, uSwirl: { value: at(swirl) },
  uSeed: { value: AREAS.map((a) => { const s = vec(a.lat, a.lon); return v4(s[0], s[1], s[2], a.w * RAD); }) },
  uHold: { value: holder },
  uFac: { value: FACTION_ORDER.map((f) => hex(COL[f])) },
  uPitA: { value: pad(pitGeo.map((g) => v4(g.c[0], g.c[1], g.c[2], g.ap)), NPIT, zero4) },
  uPitB: { value: pad(pitGeo.map((g) => v4(Math.cos(g.turn), Math.sin(g.turn), g.turn, 0)), NPIT, zero4) },
  uNPit: { value: pitGeo.length },
  uDepth: { value: PIT_DEPTH },
  uTerr: { value: 1 },
  uLight: { value: new THREE.Vector3(1, 0, 0) },
  uPx: { value: 0.001 },      // radians of Moon per canvas pixel at the middle of the globe
  uView: { value: new THREE.Vector3(1, 0, 0) },
};

// ─────────────────────────── shaders ───────────────────────────
const PIT_GLSL = /* glsl */`
uniform vec4 uPitA[${NPIT}];
uniform vec4 uPitB[${NPIT}];
uniform int uNPit;
uniform float uDepth;
void frameAt(vec3 c, out vec3 e, out vec3 n) { e = normalize(vec3(-c.y, c.x, 0.0)); n = cross(c, e); }
// the strip mine this point is deepest inside: q = 1 at its rim, 0 at its middle; dir = which way its nearest wall faces outward
float pitAt(vec3 p, out vec3 dir, out float apOut) {
  float best = 9.0; dir = vec3(0.0); apOut = 0.08;
  for (int i = 0; i < uNPit; i++) {
    vec3 c = uPitA[i].xyz; float ap = uPitA[i].w;
    if (dot(p, c) < cos(ap * 2.5)) continue;
    vec3 e, n; frameAt(c, e, n);
    float x = dot(p, e), y = dot(p, n), q = -9.0, ang = 0.0;
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 0.78539816 + uPitB[i].z;
      float v = x * cos(a) + y * sin(a);
      if (v > q) { q = v; ang = a; }
    }
    q /= ap;
    if (q < best) { best = q; dir = e * cos(ang) + n * sin(ang); apOut = ap; }
  }
  return best;
}
`;

const VERT = /* glsl */`
varying vec3 vP;
${PIT_GLSL}
void main() {
  vec3 n = normalize(position);
  vec3 p = vec3(n.z, n.x, n.y);
  vP = p;
  vec3 dir; float ap_;
  float q = pitAt(p, dir, ap_);
  float depth = 0.0;
  for (int k = 0; k < 4; k++) depth += 0.25 * (1.0 - smoothstep(1.0 - 0.2 * float(k) - 0.05, 1.0 - 0.2 * float(k), q));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(n * (1.0 - depth * uDepth), 1.0);
}
`;

const FRAG = /* glsl */`
precision highp float;
precision highp int;
varying vec3 vP;
uniform highp sampler2D uPerm;
uniform vec4 uSeaA[${NSEA}], uSeaB[${NSEA}], uSeaC[${NSEA}];
uniform int uNSea;
uniform vec4 uCraterA[${NCRATER}], uCraterB[${NCRATER}];
uniform int uNCrater;
uniform vec4 uRayA[${NRAYED}], uRayB[${NRAYED}], uRay[${NRAY}];
uniform int uNRayed;
uniform vec3 uArcA[${NARC}], uArcB[${NARC}];
uniform int uNArc;
uniform vec4 uPatch, uSpa, uRings, uSwirl;
uniform vec2 uRingR;
uniform vec4 uSeed[32], uHold[32];
uniform vec3 uFac[3];
uniform float uTerr, uPx;
uniform vec3 uLight, uView;
${PIT_GLSL}

int perm(int i) { return int(texelFetch(uPerm, ivec2(i, 0), 0).r * 255.0 + 0.5); }
float hv(int x, int y, int z) { return float(perm(perm(perm(x & 255) + (y & 255)) + (z & 255))) / 255.0; }
float noise(vec3 q) {
  ivec3 i = ivec3(floor(q));
  vec3 f = q - floor(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hv(i.x, i.y, i.z), hv(i.x + 1, i.y, i.z), f.x), mix(hv(i.x, i.y + 1, i.z), hv(i.x + 1, i.y + 1, i.z), f.x), f.y),
    mix(mix(hv(i.x, i.y, i.z + 1), hv(i.x + 1, i.y, i.z + 1), f.x), mix(hv(i.x, i.y + 1, i.z + 1), hv(i.x + 1, i.y + 1, i.z + 1), f.x), f.y), f.z) * 2.0 - 1.0;
}
float fbm(vec3 p, float f, int oct) {
  float s = 0.0, a = 0.55, k = f;
  for (int i = 0; i < oct; i++) { s += a * noise(p * k + float(i) * vec3(17.1, 5.3, 11.7)); a *= 0.55; k *= 2.13; }
  return s;
}
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 rnd3(ivec3 c, int salt) { return vec3(pcg(uvec3(c + 4096 + salt * 131)) >> 8u) / 16777216.0; }

float win(float d, float a, float b, float e) { return smoothstep(a - e, a + e, d) * (1.0 - smoothstep(b - e, b + e, d)); }

// one crater, drawn as a bowl with a raised rim: tilts the surface and brightens the rim
void bowl(vec3 p, vec3 c, float r, float d, float depth, float rimLight, inout vec3 col, inout vec3 tilt) {
  float aa = uPx / r;
  vec3 u = normalize(p - c * dot(p, c) + 1e-7);
  vec3 t = -u * 0.85 * depth * win(d, 0.60, 1.0, aa) + u * 0.34 * depth * win(d, 1.0, 1.28, aa);
  if (d < 1.04) tilt = t; else if (d < 1.3) tilt += t;
  col += rimLight * win(d, 0.90, 1.12, aa);
  col *= 1.0 - 0.035 * depth * (1.0 - smoothstep(0.55, 0.65, d));
}

// small craters scattered in cells of space, three sizes
void scatter(vec3 p, float cell, float rmin, float rmax, float prob, float sea, int salt, inout vec3 col, inout vec3 tilt) {
  ivec3 base = ivec3(floor(p / cell));
  for (int k = 0; k < 27; k++) {
    ivec3 g = base + ivec3(k % 3, (k / 3) % 3, k / 9) - 1;
    vec3 h = rnd3(g, salt);
    if (h.x > prob * (1.0 - 0.82 * sea)) continue;
    vec3 c = (vec3(g) + 0.15 + 0.7 * rnd3(g, salt + 7)) * cell;
    if (abs(length(c) - 1.0) > 0.5 * cell) continue;
    c = normalize(c);
    float r = mix(rmin, rmax, h.y * h.y);
    float d = length(p - c) / r;
    if (d > 2.6) continue;
    bool fresh = h.z < 0.045;
    if (fresh) col = mix(col, vec3(0.90, 0.89, 0.86), 0.55 * (1.0 - smoothstep(1.0, 2.5, d + 0.5 * noise(p * 90.0))) * (1.0 - 0.3 * sea));
    if (d > 1.35) continue;
    d += 0.08 * noise(p * (1.6 / r));
    bowl(p, c, r, d, (0.55 + 0.45 * h.z) * (1.0 - 0.4 * sea), 0.050 * (1.0 - 0.5 * sea), col, tilt);
  }
}

/** the Moon's own colour at p, and how the ground there leans */
vec3 moon(vec3 p, out vec3 tilt, out float seaMask) {
  tilt = vec3(0.0);
  float aa = uPx;
  // highlands: pale warm grey in flat cel patches
  vec3 col = vec3(0.725, 0.710, 0.680);
  float n1 = fbm(p, 2.7, 4), n2 = fbm(p + 3.1, 10.0, 4);
  col += 0.075 * n1;
  col += 0.042 * smoothstep(0.10, 0.125, n2) - 0.040 * smoothstep(0.11, 0.135, -n2);
  // the South Pole-Aitken basin
  float spaM = smoothstep(cos(0.82), cos(0.52), dot(p, uSpa.xyz) + 0.05 * fbm(p, 5.0, 2));
  col *= 1.0 - 0.17 * spaM;

  // the seas
  float warp = 0.36 * fbm(p, 6.5, 4) + 0.13 * fbm(p, 19.0, 3) + 0.05 * fbm(p, 57.0, 2);
  float edge = 9.0, mask = 0.0, dark = 0.0, blue = 0.0;
  for (int i = 0; i < uNSea; i++) {
    vec3 c = uSeaA[i].xyz;
    if (dot(p, c) < uSeaC[i].y) continue;
    vec3 e, n; frameAt(c, e, n);
    float x = dot(p, e), y = dot(p, n);
    float u = (x * uSeaB[i].z + y * uSeaB[i].w) / uSeaB[i].x, v = (-x * uSeaB[i].w + y * uSeaB[i].z) / uSeaB[i].y;
    float d = sqrt(u * u + v * v) + warp * uSeaC[i].x;
    float ed = (d - 1.0) * min(uSeaB[i].x, uSeaB[i].y);
    float m = 1.0 - smoothstep(-aa, aa, ed);
    edge = min(edge, ed);
    if (m > 0.0) {
      float k = uSeaA[i].w;
      mask = max(mask, m);
      dark = max(dark, k * m);
      blue = max(blue, uSeaC[i].z * m);
    }
  }
  seaMask = mask;
  if (mask > 0.0) {
    float k = clamp(dark / mask, 0.0, 1.0);
    vec3 sea = mix(vec3(0.595, 0.585, 0.575), vec3(0.345, 0.362, 0.405), smoothstep(0.3, 1.0, k));
    sea = mix(sea, vec3(0.315, 0.355, 0.430), 0.55 * blue);
    float q = fbm(p + 11.0, 9.0, 4);
    sea += 0.055 * smoothstep(0.07, 0.09, q) - 0.040 * smoothstep(0.09, 0.11, -q);
    sea += 0.035 * smoothstep(0.20, 0.24, fbm(p + 4.0, 17.0, 3));
    sea += 0.045 * fbm(p + 7.0, 3.5, 3);
    // a thin paler shore just inside the coast
    sea += 0.030 * (1.0 - smoothstep(0.004, 0.010, -edge));
    col = mix(col, sea, mask);
  }

  // the Aristarchus plateau: a tawny patch
  float pd = length(p - uPatch.xyz) / uPatch.w + 0.5 * fbm(p, 30.0, 3);
  col = mix(col, vec3(0.560, 0.505, 0.425), 0.60 * (1.0 - smoothstep(0.85, 1.10, pd)));

  // mountain arcs
  for (int i = 0; i < uNArc; i++) {
    vec3 a = uArcA[i], ab = uArcB[i] - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    vec3 off = p - (a + ab * t);
    float d = length(off) + 0.011 * noise(p * 55.0) + 0.006 * noise(p * 130.0);
    float m = 1.0 - smoothstep(0.014, 0.020, d);
    if (m <= 0.0) continue;
    col = mix(col, vec3(0.775, 0.755, 0.715), 0.75 * m);
    tilt += normalize(off - p * dot(off, p) + 1e-7) * 0.55 * m * smoothstep(0.002, 0.008, d);
  }

  // the small craters
  float south = smoothstep(0.05, -0.55, p.z);
  scatter(p, 0.150, 0.022, 0.050, 0.34 + 0.34 * south, mask, 1, col, tilt);
  scatter(p, 0.068, 0.010, 0.024, 0.42 + 0.30 * south, mask, 2, col, tilt);
  scatter(p, 0.031, 0.0048, 0.011, 0.46 + 0.20 * south, mask, 3, col, tilt);

  // the named craters
  for (int i = 0; i < uNCrater; i++) {
    vec3 c = uCraterA[i].xyz; float r = uCraterA[i].w;
    if (dot(p, c) < cos(r * 1.45)) continue;
    float d = length(p - c) / r + 0.045 * noise(p * (2.2 / r)) + 0.025 * noise(p * (6.0 / r));
    if (d > 1.35) continue;
    float bright = uCraterB[i].x, floorDark = uCraterB[i].y, soft = uCraterB[i].w;
    if (d < 0.93) { tilt *= 0.25; col = mix(col, floorDark > 0.0 ? vec3(0.385, 0.395, 0.430) : col, floorDark * (1.0 - smoothstep(0.86, 0.93, d))); }
    bowl(p, c, r, d, (floorDark > 0.0 ? 0.75 : 1.0) * soft, (0.045 + 0.09 * bright) * soft, col, tilt);
    if (uCraterB[i].z > 0.5 && d < 0.2) {
      col += 0.09 * (1.0 - smoothstep(0.13, 0.19, d));
      tilt = normalize(p - c * dot(p, c) + 1e-7) * 0.6;
    }
  }

  // the ringed basin on the western edge
  float od = acos(clamp(dot(p, uRings.xyz), -1.0, 1.0)) + 0.012 * noise(p * 22.0);
  if (od < uRingR.x * 1.3) {
    vec3 u = normalize(p - uRings.xyz * dot(p, uRings.xyz) + 1e-7);
    for (int k = 0; k < 2; k++) {
      float R = k == 0 ? uRingR.x : uRingR.y;
      float s = (od - R) / 0.022;
      float m = (1.0 - smoothstep(0.6, 1.0, abs(s))) * smoothstep(-0.45, 0.1, noise(p * 11.0 + float(k) * 7.0));
      col += 0.075 * m;
      tilt += u * clamp(s * 1.6, -1.0, 1.0) * 0.5 * m;
    }
  }

  // ray craters: the streaks, the bright blanket, then the bowl
  for (int i = 0; i < uNRayed; i++) {
    vec3 c = uRayA[i].xyz; float r = uRayA[i].w, bright = uRayB[i].x, len = uRayB[i].y;
    float cd = dot(p, c);
    if (cd < cos(len * 1.05)) continue;
    float th = acos(clamp(cd, -1.0, 1.0));
    vec3 e, n; frameAt(c, e, n);
    float az = atan(dot(p, n), dot(p, e)) + 0.022 * noise(p * 14.0 + float(i));
    float ray = 0.0;
    int start = int(uRayB[i].z), count = int(uRayB[i].w);
    for (int k = start; k < start + count; k++) {
      vec4 R = uRay[k];
      float da = az - R.x;
      float along = th * cos(da);
      if (along <= 0.0 || along > R.y) continue;
      float w = R.z * mix(0.65, 1.7, along / R.y);
      float across = abs(asin(clamp(sin(th) * sin(da), -1.0, 1.0)) + R.z * 1.2 * noise(vec3(along * 24.0, float(k) * 7.3, 0.5)));
      float s = (1.0 - smoothstep(w * 0.35, w * 1.15 + aa, across)) * (1.0 - smoothstep(R.y * 0.45, R.y, along)) * smoothstep(r * 1.2, r * 2.7, along);
      s *= 0.45 + 0.75 * clamp(noise(vec3(along * 42.0, float(k) * 3.1, 1.7)) * 1.8 + 0.55, 0.0, 1.0);
      ray = max(ray, s * R.w);
    }
    ray *= clamp(0.80 + 0.65 * noise(p * 48.0) + 0.55 * noise(p * 17.0), 0.0, 1.2);
    bool tycho = r > 0.02 && uRayB[i].y > 0.8;
    float halo = 1.0 - smoothstep(r * 1.15, r * (tycho ? 1.75 : 2.9), th + 0.45 * r * noise(p * (3.0 / r)));
    if (tycho) col *= 1.0 - 0.17 * win(th / r + 0.25 * noise(p * 80.0), 1.75, 2.7, 0.25);
    // loose splashed ground round the bigger ones
    float splash = r > 0.01 && !tycho ? (1.0 - smoothstep(r * 1.4, r * 4.6, th)) * smoothstep(-0.02, 0.22, fbm(p, 55.0, 3)) : 0.0;
    col = mix(col, vec3(0.965, 0.955, 0.925), clamp(bright * (0.96 * ray + (tycho ? 0.82 : 0.62) * halo + 0.45 * splash), 0.0, 0.94));
    float d = th / r + 0.06 * noise(p * (2.5 / r));
    if (d < 1.35) {
      if (d < 0.95) tilt *= 0.2;
      bowl(p, c, r, d, 1.0, 0.11 * bright, col, tilt);
      if (d < 0.2 && r > 0.02) { col += 0.1; tilt = normalize(p - c * cd + 1e-7) * 0.6; }
    }
  }

  // the Reiner Gamma swirl: a pale curl on the ground
  float sd = length(p - uSwirl.xyz) / uSwirl.w;
  if (sd < 2.4) {
    vec3 e, n; frameAt(uSwirl.xyz, e, n);
    float x = dot(p, e) / uSwirl.w, y = dot(p, n) / uSwirl.w;
    float line = abs(y - 0.40 * x - 0.22 * sin(x * 2.6) + 0.25 * noise(p * 70.0));
    float m = (1.0 - smoothstep(0.10, 0.45, line)) * (1.0 - smoothstep(0.7, 1.8, abs(x)));
    m = max(m, 1.0 - smoothstep(0.20, 0.55, length(vec2(x + 0.3, y + 0.1))));
    col = mix(col, vec3(0.86, 0.85, 0.83), 0.55 * m);
  }
  return col;
}

float capEdge(vec3 p) { return acos(clamp(-p.z, -1.0, 1.0)) - ${(CAP_DEG * RAD).toFixed(6)}; }
int keyOf(vec4 h, int id) { return h.x < 0.5 ? 3 : h.x < 1.5 ? int(h.y) : 10 + id; }

/** whose ground: the area at p, the next nearest, and how far (radians) to the line between them */
void areaAt(vec3 p, out int id, out int next, out float margin) {
  float t = clamp((p.z + 0.9) / (-0.09), 0.0, 1.0);
  float calm = 1.0 - 0.7 * t * t * (3.0 - 2.0 * t);
  vec3 q = normalize(p + calm * 0.075 * vec3(fbm(p, 4.1, 3), fbm(p.yzx, 4.1, 3), fbm(p.zxy, 4.1, 3)));
  float d1 = 1e9, d2 = 1e9; int i1 = 0, i2 = 0;
  for (int i = 0; i < 32; i++) {
    if (i == ${CAP}) continue;
    float d = acos(clamp(dot(q, uSeed[i].xyz), -1.0, 1.0)) - uSeed[i].w;
    if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; }
    else if (d < d2) { d2 = d; i2 = i; }
  }
  vec3 u1 = normalize(uSeed[i1].xyz - q * dot(q, uSeed[i1].xyz) + 1e-7);
  vec3 u2 = normalize(uSeed[i2].xyz - q * dot(q, uSeed[i2].xyz) + 1e-7);
  id = i1; next = i2;
  margin = (d2 - d1) / max(length(u1 - u2), 0.15);
  float ce = capEdge(p);
  if (ce < 0.0) { next = i1; id = ${CAP}; margin = -ce; }
  else if (ce < margin) { next = ${CAP}; margin = ce; }
}

void main() {
  vec3 p = normalize(vP);
  vec3 tilt; float sea;
  vec3 col = moon(p, tilt, sea);

  // one canvas pixel, in radians of Moon, here (surfaces near the edge are seen aslant)
  float slant = max(dot(p, uView), 0.22);
  float px = uPx / slant;

  // whose ground
  if (uTerr > 0.5) {
    int id, next; float margin;
    areaAt(p, id, next, margin);
    vec4 h = uHold[id];
    float dist = margin / px / ${SS.toFixed(1)};            // picture pixels to the border
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 fc = uFac[int(h.y)];
    if (h.x > 1.5) {
      float s = mod(floor((gl_FragCoord.x + gl_FragCoord.y) / ${(11 * SS).toFixed(1)}), 2.0);
      if (s > 0.5) fc = uFac[int(h.z)];
    }
    if (h.x > 0.5) {
      vec3 tinted = fc * (0.20 + 1.22 * lum);
      // the white streaks keep most of their white, so Tycho and Copernicus still show through the colour
      col = mix(col, tinted, (h.x > 1.5 ? 0.54 : 0.32) * (1.0 - 0.75 * smoothstep(0.76, 0.93, lum) * step(sea, 2.0)));
    }
    bool differ = keyOf(h, id) != keyOf(uHold[next], next);
    if (h.x > 0.5 && h.x < 1.5 && differ) col = mix(col, fc * (0.70 + 0.45 * lum), 0.92 * (1.0 - smoothstep(4.0, 5.2, dist)));
    if (differ) col = mix(col, vec3(0.055, 0.060, 0.075), 1.0 - smoothstep(0.5, 1.3, dist));
    else col = mix(col, vec3(0.97, 0.98, 1.0), 0.30 * (1.0 - smoothstep(0.35, 1.0, dist)));
  }

  // the light: fixed, from the upper left, in flat cel steps with a soft edge to the night
  vec3 nrm = normalize(p + tilt);
  float flatL = dot(p, uLight);
  float delta = dot(nrm, uLight) - flatL;

  // strip mines: stepped eight-sided pits in the game's own pit colours, rimmed in the digger's colour
  vec3 dir; float ap; float q = pitAt(p, dir, ap);
  if (uNPit > 0 && q < 2.5) {
    float pq = px * ${SS.toFixed(1)};                       // one picture pixel, radians
    float rimW = 4.6 * pq;
    float out_ = (q - 1.0) * ap;                        // radians outside the rim
    if (q < 1.0) {
      int lv = 0;
      for (int k = 0; k < 4; k++) if (q < 1.0 - 0.2 * float(k)) lv = k + 1;
      vec3 tread = lv == 1 ? vec3(0.800, 0.640, 0.405) : lv == 2 ? vec3(0.705, 0.540, 0.285) : lv == 3 ? vec3(0.590, 0.445, 0.215) : vec3(0.470, 0.355, 0.200);
      float edgeQ = 1.0 - 0.2 * float(lv - 1);
      float into = edgeQ - q;
      vec3 wallN = normalize(p - dir * 1.15);
      float wd = dot(wallN, uLight) - flatL;
      col = tread;
      delta = 0.0;
      if (into < 0.085) col = wd > 0.02 ? vec3(0.945, 0.800, 0.545) : wd > -0.22 ? vec3(0.580, 0.440, 0.240) : vec3(0.420, 0.310, 0.170);
      float line = min(abs(into - 0.085), into) * ap;
      col = mix(col, vec3(0.10, 0.075, 0.045), 1.0 - smoothstep(0.4 * pq, 1.2 * pq, line));
      if (lv == 1) col = mix(col, vec3(0.08, 0.06, 0.04), 1.0 - smoothstep(0.7 * pq, 1.7 * pq, (1.0 - q) * ap));
    } else if (out_ < rimW + 1.4 * pq) {
      col = out_ < rimW ? uFac[0] : vec3(0.05, 0.05, 0.06);
      if (out_ < 1.0 * pq) col = vec3(0.08, 0.06, 0.04);
      delta = 0.0;
    }
  }

  float shade = 1.0 - 0.215 * smoothstep(0.10, 0.14, -delta) - 0.10 * smoothstep(0.30, 0.36, -delta) + 0.135 * smoothstep(0.07, 0.11, delta);
  float lit = 0.255;
  lit = mix(lit, 0.550, smoothstep(-0.13, 0.01, flatL));
  lit = mix(lit, 0.770, smoothstep(0.06, 0.13, flatL));
  lit = mix(lit, 0.915, smoothstep(0.25, 0.30, flatL));
  lit = mix(lit, 1.035, smoothstep(0.55, 0.60, flatL));
  vec3 tint = mix(vec3(0.74, 0.83, 1.18), vec3(1.0, 0.995, 0.975), smoothstep(-0.08, 0.30, flatL));
  col *= tint * lit * mix(1.0, shade, smoothstep(-0.12, 0.08, flatL));
  // a thin cool edge of light where the ball turns away
  float facing = dot(p, uView);
  col += vec3(0.055, 0.075, 0.115) * (1.0 - smoothstep(0.0, 0.22, facing));
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// ─────────────────────────── the scene ───────────────────────────
const app = document.getElementById('app');
const NS = 'http://www.w3.org/2000/svg';
const S = (parent, tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
const Hh = (parent, tag, cls, style, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (style) e.style.cssText = style; if (html !== undefined) e.innerHTML = html; parent.appendChild(e); return e; };

/** where the globe sits on the screen and which point of the Moon faces us */
const VIEWS = {
  near: { lat: -5, lon: 0, cx: 604, cy: 458, R: 418 },
  strip: { lat: 10, lon: 37, cx: 592, cy: 484, R: 566 },
};
const INSET = { lat: -5, lon: 0, cx: 1376, cy: 698, R: 134 };
// picture 2's second look at the same ball, side-on, so the big dig sits on the outline
const SIDE_ON = { lat: 12, lon: 104, R: 790, box: { x: 1216, y: 502, w: 364, h: 384 }, on: [18, 10] };
const V = window.__view ?? VIEWS[PIC];

function basis(view) {
  const f = vec(view.lat, view.lon);
  const e = [-Math.sin(view.lon * RAD), Math.cos(view.lon * RAD), 0];
  const n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]];
  return { f, e, n };
}
const three = (p) => new THREE.Vector3(p[1], p[2], p[0]);
const LIGHT_VIEW = (() => { const l = [-0.40, 0.40, 0.82], m = Math.hypot(...l); return l.map((x) => x / m); })();

// stars
{
  const cv = Hh(app, 'canvas');
  cv.width = W * SS; cv.height = H * SS;
  const c = cv.getContext('2d');
  c.scale(SS, SS);
  c.fillStyle = '#06070a'; c.fillRect(0, 0, W, H);
  const r = mulberry(PIC === 'near' ? 99 : 101);
  for (let i = 0; i < 1500; i++) {
    const x = r() * W, y = r() * H, b = r();
    const s = b > 0.992 ? 1.7 : b > 0.93 ? 1.1 : 0.6;
    const t = r();
    c.fillStyle = `rgba(${t < 0.15 ? '255,226,196' : t < 0.35 ? '186,206,255' : '232,238,250'},${0.2 + 0.7 * r() ** 2})`;
    c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
    if (b > 0.996) {
      c.strokeStyle = 'rgba(214,226,255,0.55)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke();
    }
  }
  // a soft glow round the ball
  const g = c.createRadialGradient(V.cx, V.cy, V.R * 0.96, V.cx, V.cy, V.R * 1.07);
  g.addColorStop(0, 'rgba(120,150,210,0.20)'); g.addColorStop(1, 'rgba(120,150,210,0)');
  c.fillStyle = g; c.beginPath(); c.arc(V.cx, V.cy, V.R * 1.07, 0, Math.PI * 2); c.fill();
}

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(SS);
renderer.setSize(W, H, false);
renderer.setClearColor(0x000000, 0);
renderer.debug.checkShaderErrors = true;
app.appendChild(renderer.domElement);
const geometry = new THREE.SphereGeometry(1, 1440, 720);
const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
const mesh = new THREE.Mesh(geometry, material);
mesh.frustumCulled = false;
const scene = new THREE.Scene();
scene.add(mesh);

function drawGlobe(view) {
  const { f, e, n } = basis(view);
  const cam = new THREE.OrthographicCamera(-view.cx / view.R, (W - view.cx) / view.R, view.cy / view.R, -(H - view.cy) / view.R, 0.1, 20);
  cam.position.copy(three(f)).multiplyScalar(6);
  cam.up.copy(three(n));
  cam.lookAt(0, 0, 0);
  const l = [0, 1, 2].map((i) => e[i] * LIGHT_VIEW[0] + n[i] * LIGHT_VIEW[1] + f[i] * LIGHT_VIEW[2]);
  uniforms.uLight.value.set(...l);
  uniforms.uView.value.set(...f);
  uniforms.uPx.value = 1 / (view.R * SS);
  renderer.render(scene, cam);
}

/** a point of the Moon on the screen; `facing` is 1 in the middle, 0 at the edge, below 0 behind */
function screen(lat, lon, view = V, up = 0) {
  const p = vec(lat, lon), { f, e, n } = basis(view);
  return { x: view.cx + view.R * (1 + up) * dot(p, e), y: view.cy - view.R * (1 + up) * dot(p, n), facing: dot(p, f) };
}

// ─────────────────────────── marks over the globe ───────────────────────────
let svg;
function overlay() { svg = S(app, 'svg', { class: 'ov', viewBox: `0 0 ${W} ${H}` }); return svg; }
const halo = (size, extra = {}) => ({ 'font-size': size, 'font-weight': 700, fill: '#fff', stroke: '#0b0c10', 'stroke-width': 4.2, 'stroke-linejoin': 'round', 'paint-order': 'stroke', ...extra });
const textWidth = (() => { const c = document.createElement('canvas').getContext('2d'); return (t, size, spacing = 0) => { c.font = `700 ${size}px "Helvetica Neue", Helvetica, Inter, Arial, sans-serif`; return c.measureText(t).width + spacing * t.length; }; })();

function badge(g, x, y, i, r = 12) {
  const s = holding(i);
  if (s.kind === 'free') return;
  S(g, 'circle', { cx: x, cy: y, r: r + 2, fill: '#0b0c10', opacity: 0.85 });
  if (s.kind === 'held') {
    S(g, 'circle', { cx: x, cy: y, r, fill: COL[s.who[0]], stroke: '#fff', 'stroke-width': 1.6 });
    S(g, 'text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#fff' }, GLY[s.who[0]]);
  } else {
    S(g, 'path', { d: `M${x} ${y - r}A${r} ${r} 0 0 0 ${x} ${y + r}Z`, fill: COL[s.who[0]] });
    S(g, 'path', { d: `M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}Z`, fill: COL[s.who[1]] });
    S(g, 'circle', { cx: x, cy: y, r, fill: 'none', stroke: '#fff', 'stroke-width': 1.6 });
  }
}

/** a base: a drop-shaped pin whose point is the spot */
function pin(g, x, y, f, big = true) {
  const r = big ? 17 : 12, h = big ? 36 : 26;
  S(g, 'ellipse', { cx: x + 3, cy: y + 1, rx: big ? 9 : 6, ry: big ? 3.6 : 2.6, fill: '#000', opacity: 0.4 });
  const cy = y - h;
  const a = Math.acos(r / h), sx = r * Math.sin(a), sy = r * Math.cos(a);
  S(g, 'path', { d: `M${x} ${y}L${x - sx} ${cy + sy}A${r} ${r} 0 1 1 ${x + sx} ${cy + sy}Z`, fill: COL[f], stroke: '#fff', 'stroke-width': big ? 2.6 : 2, 'stroke-linejoin': 'round' });
  S(g, 'text', { x, y: cy + (big ? 7 : 5), 'text-anchor': 'middle', 'font-size': big ? 19 : 14, 'font-weight': 700, fill: '#fff' }, GLY[f]);
  return { x, y: cy, r };
}
function outpost(g, x, y, f) {
  S(g, 'rect', { x: x - 8.5, y: y - 8.5, width: 17, height: 17, fill: '#0b0c10' });
  S(g, 'rect', { x: x - 6.5, y: y - 6.5, width: 13, height: 13, fill: COL[f], stroke: '#fff', 'stroke-width': 2 });
  S(g, 'circle', { cx: x, cy: y, r: 2, fill: '#fff' });
}
function chip(g, x, y, text, size = 15, anchor = 'middle') {
  const w = textWidth(text, size) + 18, left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  S(g, 'rect', { x: left, y: y - size / 2 - 7, width: w, height: size + 13, rx: 3, fill: '#f5f7f9', stroke: '#0b0c10', 'stroke-width': 1.2 });
  S(g, 'text', { x: left + w / 2, y: y + size / 2 - 2.5, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: '#0e0f11' }, text);
  return { x: left, y: y - size / 2 - 7, w, h: size + 13 };
}
const leader = (g, x1, y1, x2, y2) => {
  S(g, 'path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: '#0b0c10', 'stroke-width': 4.5, fill: 'none', 'stroke-linecap': 'round' });
  S(g, 'path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: '#fff', 'stroke-width': 1.8, fill: 'none', 'stroke-linecap': 'round' });
  S(g, 'circle', { cx: x2, cy: y2, r: 3.6, fill: '#fff', stroke: '#0b0c10', 'stroke-width': 1.5 });
};

/** a named place: its name with its holder's symbol under it, at the real spot */
function place(g, name, lat, lon, dx = 0, dy = 0, size = 17) {
  const u = screen(lat, lon);
  const x = u.x + dx, y = u.y + dy;
  S(g, 'text', { x, y: y - 3, 'text-anchor': 'middle', ...halo(size, { 'letter-spacing': '.02em' }) }, name);
  const i = areaAt(vec(lat, lon));
  badge(g, x, y + 16, i);
  return i;
}

// ─────────────────────────── picture 1: the near side ───────────────────────────
function near() {
  drawGlobe(V);
  uniforms.uTerr.value = 0;
  // the same ball, colours off, small: proof that the paint underneath is the Moon
  renderer.autoClear = false;
  renderer.setScissorTest(true);
  renderer.setScissor(INSET.cx - INSET.R - 6, H - (INSET.cy + INSET.R + 6), INSET.R * 2 + 12, INSET.R * 2 + 12);
  const panel = Hh(app, 'div', 'panel', 'left:1180px;top:76px;width:392px;height:766px');
  app.insertBefore(panel, renderer.domElement); // the small ball is drawn on top of the panel
  renderer.clearDepth();
  drawGlobe(INSET);
  renderer.setScissorTest(false);

  Hh(app, 'div', 'tagmock', '', 'MOCK-UP');
  Hh(app, 'div', 'abs', 'left:20px;top:54px', `<div style="font-size:30px;font-weight:800;letter-spacing:.12em;color:var(--paper)">THE MOON</div><div style="font-size:16px;color:var(--ink200);margin-top:4px">Near side: the face you see from Earth</div>`);

  const svg = overlay();
  const g = S(svg, 'g');
  const named = new Set();
  named.add(place(g, 'Imbrium', 36.0, -17));
  named.add(place(g, 'Serenity', 28.0, 18.5));
  named.add(place(g, 'Tranquillity', 9.0, 30.5, 14, -22));
  named.add(place(g, 'Crisium', 17.0, 59.0));
  named.add(place(g, 'Copernicus', 9.6, -20.1, 0, 34));
  named.add(place(g, 'Tycho', -43.3, -11.2, 0, 38));
  named.add(place(g, 'Ocean of Storms', 1, -49));
  // every other area that faces us: its holder's symbol
  const EXTRA = { tranq: null, nubium: [-22, -20], fecund: [-10, 51], nectar: [-40, 34], descartes: [-17, 15], fraMauro: [-7, -17], rumker: [44, -52], aristarchus: [27, -45], apennine: [19, 1], orientale: [-24, -76], australe: [-42, 76], hermite: null, marginis: null, shoemaker: null, haworth: null, cabeus: [-74, -55], maskelyne: null, marius: null, compton: null };
  AREAS.forEach((a, i) => {
    if (named.has(i) || EXTRA[a.id] === null) return;
    const [lat, lon] = EXTRA[a.id] ?? [a.lat, a.lon];
    const u = screen(lat, lon);
    if (u.facing < 0.16) return;
    badge(g, u.x, u.y, i);
  });

  // base pins
  const op = [['gruithuisen', 'solarpunks'], ['descartes', 'solarpunks'], ['maskelyne', 'robots']];
  for (const [id, f] of op) { const u = screen(PROSPECTS[id].lat, PROSPECTS[id].lon); if (u.facing > 0) outpost(g, u.x, u.y, f); }
  const home = (site, f, label, dx, dy, anchor) => {
    const h = SITES[site].home, u = screen(h.lat, h.lon);
    const head = pin(g, u.x, u.y, f);
    chip(g, head.x + dx, head.y + dy, label, 15, anchor);
  };
  home('mare', 'robots', 'Your base', -24, 0, 'end');
  home('lavatube', 'solarpunks', 'Commons base', -6, -36, 'middle');
  home('southpole', 'accelerationists', 'Vanguard base', 26, -6, 'start');

  // the side legend
  const held = FLAT.held;
  const nContested = Object.values(FLAT.state).filter((s) => s.kind === 'contested').length;
  const nFree = Object.values(FLAT.state).filter((s) => s.kind === 'free').length;
  const gb = (f) => `<span class="gbox" style="background:${COL[f]}">${GLY[f]}</span>`;
  const row = (icon, text, n = '') => `<div class="row"><span class="ic">${icon}</span><span>${text}</span><span class="n">${n}</span></div>`;
  const L = Hh(app, 'div', 'abs', 'left:1200px;top:94px;width:352px');
  L.innerHTML = `<div class="cap" style="font-size:14px;color:var(--paper);margin-bottom:8px">Who holds what</div>` +
    row(gb('robots'), 'Foundry (you)', `${held.robots} areas`) +
    row(gb('accelerationists'), 'Vanguard', `${held.accelerationists} areas`) +
    row(gb('solarpunks'), 'Commons', `${held.solarpunks} areas`) +
    row(`<span style="display:block;width:22px;height:22px;border-radius:50%;border:1.5px solid #fff;background:repeating-linear-gradient(45deg,${COL.robots} 0 5px,${COL.solarpunks} 5px 10px)"></span>`, 'Stripes: two are tied', `${nContested} area${nContested === 1 ? '' : 's'}`) +
    row(`<span style="display:block;width:22px;height:22px;border-radius:50%;background:#8d8b86"></span>`, 'No colour: nobody holds it', `${nFree} areas`) +
    `<div style="height:8px"></div>` +
    row(`<svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 23L6.5 13.5A7.5 7.5 0 1 1 17.5 13.5Z" fill="#8f969f" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`, 'Home base') +
    row(`<svg width="24" height="24"><rect x="5.5" y="5.5" width="13" height="13" fill="#8f969f" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="#fff"/></svg>`, 'Outpost') +
    `<div style="font-size:14px;line-height:20px;color:var(--ink300);margin-top:10px">A round symbol on an area shows who holds it.<br>Area counts include the far side.<br>Who holds what is made up.</div>`;
  Hh(app, 'div', 'abs', 'left:1200px;top:512px;width:352px;border-top:1px solid var(--hair);padding-top:12px',
    `<div class="cap" style="font-size:14px;color:var(--paper)">Colours off</div><div style="font-size:14px;color:var(--ink300);margin-top:4px">The bare Moon, painted by code. No photos.</div>`);
}

// ─────────────────────────── picture 2: strip mines ───────────────────────────
function strip() {
  const COLUMN = 1196;
  const box = SIDE_ON.box;
  const column = Hh(app, 'div', 'abs', `left:${COLUMN}px;top:0;width:${W - COLUMN}px;height:${H}px;background:#16181b;border-left:1px solid var(--hair)`);
  app.insertBefore(column, renderer.domElement);
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, COLUMN, H);
  drawGlobe(V);
  renderer.autoClear = false;
  renderer.setScissorTest(false);

  const svg = overlay();
  const g = S(svg, 'g');

  Hh(app, 'div', 'tagmock', '', 'MOCK-UP');
  Hh(app, 'div', 'abs', 'left:20px;top:54px;padding:8px 14px 10px;background:rgba(10,11,14,.88);border-radius:3px',
    `<div style="font-size:30px;font-weight:800;letter-spacing:.12em;color:var(--paper)">STRIP MINES</div><div style="font-size:16px;color:var(--ink100);margin-top:4px">A globe of the Moon, zoomed in</div>`);

  // area names, to tie this picture to the first one
  place(g, 'Serenity', 29.0, 25.5);
  place(g, 'Crisium', 10.0, 56.5);
  place(g, 'Fecunditas', -13.0, 48.0);

  // your base, untouched
  const h = SITES.mare.home, hu = screen(h.lat, h.lon);
  const head = pin(g, hu.x, hu.y, 'robots');
  chip(g, head.x, hu.y + 26, 'Your base', 15);

  // the three sizes, each pointing at one pit
  const call = (lat, lon, text, lx, ly, anchor = 'middle') => {
    const t = screen(lat, lon);
    const c = { x: lx, y: ly };
    leader(g, c.x, c.y, t.x, t.y);
    chip(g, c.x, c.y, text, 16, anchor);
  };
  call(20.0, 57.5, 'Big pit', 920, 262);
  call(7.0, 40.0, 'Middle pit', 692, 590);
  call(37.0, 30.0, 'Small pit', 660, 150);
  call(12.0, 14.0, 'Pits side by side, never joined', 222, 676);

  // the side column
  const C = Hh(app, 'div', 'abs', `left:${box.x}px;top:22px;width:${box.w}px`);
  C.innerHTML = `
    <div style="background:#f5d76e;color:#0e0f11;border-radius:3px;padding:12px 14px;font-size:24px;line-height:30px;font-weight:800">Strip mines drawn far larger than life</div>
    <div class="row" style="margin-top:16px;align-items:flex-start"><span style="flex:none;width:28px;height:28px;margin-top:2px;background:#d3a866;border:4px solid ${COL.robots};border-radius:8px"></span><span style="font-size:15px;line-height:22px">These stepped pits are <b>yours (Foundry)</b>.<br>The rim colour shows who dug.<br>Pits go only on the digger's own ground.</span></div>
    <div style="border-top:1px solid var(--hair);margin-top:16px;padding-top:12px">
      <div class="cap" style="font-size:14px;color:var(--paper)">How small is your base?</div>
      <div style="display:flex;gap:16px;margin-top:12px;align-items:center">
        <svg width="96" height="96" style="flex:none"><rect x="1" y="1" width="94" height="94" fill="#8d8b86" stroke="#fff" stroke-width="2"/><rect x="37" y="37" width="${(94 / 4.34).toFixed(1)}" height="${(94 / 4.34).toFixed(1)}" fill="${COL.robots}" stroke="#fff" stroke-width="1.5"/></svg>
        <div style="font-size:15px;line-height:21px;color:var(--paper)">With the whole Moon on screen, your 1 km building site would be <b>a quarter of a pixel</b>.</div>
      </div>
      <div style="font-size:13px;line-height:18px;color:var(--ink200);margin-top:8px">Grey square: one pixel (one dot of the screen), made big. Orange: your site.</div>
    </div>`;
  window.__pos = PITS.map(([lat, lon]) => { const t = screen(lat, lon); return [lat, lon, Math.round(t.x), Math.round(t.y)]; });
}

// tuning only: ?bare draws the paint alone, large; &lat= &lon= &R= turn and zoom it
if (Q.has('bare')) {
  uniforms.uTerr.value = 0;
  drawGlobe({ lat: +(Q.get('lat') ?? -5), lon: +(Q.get('lon') ?? 0), cx: 800, cy: 450, R: +(Q.get('R') ?? 440) });
} else (PIC === 'near' ? near : strip)();
window.__info = { pos: window.__pos, pitCheck, NSEA, NCRATER, NRAYED, NRAY, programs: renderer.info.programs?.length, gl: renderer.getContext().getError() };
document.body.dataset.ready = '1';
