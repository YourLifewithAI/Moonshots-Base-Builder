// MOCK-UP, not game code: the Moon as a territory map. Everything is drawn here from code.
// Real: the 34 prospect positions, the faction names, glyphs and trim colours, the three home sites (imported from src/data).
// Made up: the 31 areas, what each pays, who stands where, the volley counts.
//   ?view=desk (1600x900) | tall (390x844) | wide (844x390)   &sel=<area id>   &side=near|far|pole
import { PROSPECTS, PROSPECT_IDS } from '/src/data/lunarMap.ts';
import { FACTIONS, FACTION_ORDER } from '/src/data/factions.ts';
import { SITES } from '/src/data/sites.ts';
import { claimCost, prospectClass } from '/src/core/exploration.ts';

const Q = new URLSearchParams(location.search);
const VIEW = Q.get('view') ?? 'desk';
const SEL = Q.get('sel') ?? 'fraMauro';
const SIDE = Q.get('side') ?? 'near';
const PLAIN = Q.has('plain'); // tuning only: the bare surface
const RAD = Math.PI / 180;
const TX = '\uFE0E';
const ME = 'robots';
const COL = Object.fromEntries(FACTION_ORDER.map((f) => [f, FACTIONS[f].livery.trim]));
const GLY = Object.fromEntries(FACTION_ORDER.map((f) => [f, FACTIONS[f].glyph + TX]));
const NAME = Object.fromEntries(FACTION_ORDER.map((f) => [f, FACTIONS[f].short]));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const RGB = Object.fromEntries(FACTION_ORDER.map((f) => [f, rgb(COL[f])]));

// ─────────────────────────── the areas (our own design) ───────────────────────────
const YIELD = {
  metal: { word: 'Metal', line: '+6 metal a minute' },
  silicon: { word: 'Silicon', line: '+5 silicon a minute' },
  water: { word: 'Water', line: '+4 water a minute' },
  oxygen: { word: 'Oxygen', line: '+6 oxygen a minute' },
  power: { word: 'Power', line: '+3 kW of power' },
  data: { word: 'Data', line: '+9 data a minute' },
};
// id, name, seed lat, lon, size weight (degrees), yield
const A = (id, name, lat, lon, w, y) => ({ id, name, lat, lon, w, y });
const AREAS = [
  A('tranq', 'Tranquillity', -1, 20, 0, 'metal'),
  A('maskelyne', 'Maskelyne', 7, 36, 0, 'metal'),
  A('serenity', 'Serenity', 27, 24, 1, 'oxygen'),
  A('apennine', 'Apennines', 21, 2, 0, 'silicon'),
  A('imbrium', 'Imbrium', 40, -16, 3, 'metal'),
  A('copernicus', 'Copernicus', 9, -21, 0, 'silicon'),
  A('fraMauro', 'Fra Mauro', -7, -19, 0, 'power'),
  A('nubium', 'Nubium', -25, -28, 3, 'metal'),
  A('marius', 'Marius Hills', 11, -60, 0, 'power'),
  A('aristarchus', 'Aristarchus', 24, -44, -1, 'oxygen'),
  A('rumker', 'Rümker', 42, -51, 2, 'power'),
  A('descartes', 'Descartes', -14, 14, 1, 'silicon'),
  A('fecund', 'Fecunditas', -10, 50, 1, 'metal'),
  A('crisium', 'Crisium', 19, 62, 1, 'oxygen'),
  A('tycho', 'Tycho', -46, -13, 4, 'silicon'),
  A('nectar', 'Maurolycus', -42, 30, 3, 'silicon'),
  A('orientale', 'Orientale', -18, -90, 4, 'silicon'),
  A('australe', 'Australe', -38, 88, 4, 'data'),
  A('marginis', 'Marginis', 26, 100, 1, 'data'),
  A('hermite', 'North Pole', 80, -80, 6, 'water'),
  A('haworth', 'Haworth', -83.5, -16, 0, 'water'),
  A('cabeus', 'Cabeus', -82.5, -78, 1, 'water'),
  A('shoemaker', 'Shoemaker', -83, 60, 0.5, 'water'),
  A('schrodinger', 'Schrödinger', -68, 140, 1, 'oxygen'),
  A('compton', 'Compton', 52, 118, 4, 'silicon'),
  A('moscow', 'Moscoviense', 27, 148, 2, 'metal'),
  A('hertz', 'Hertzsprung', 18, -138, 9, 'silicon'),
  A('daedalus', 'Daedalus', -6, 180, 2, 'data'),
  A('ingenii', 'Ingenii', -28, 154, -1, 'data'),
  A('karman', 'Von Kármán', -52, 184, 0, 'metal'),
  A('apollo', 'Apollo', -30, -148, 4, 'metal'),
  // the pole cap itself: the Vanguard's home (never chosen by nearest seed)
  A('shackleton', 'Shackleton Rim', -90, 0, 0, 'power'),
];
const IDX = Object.fromEntries(AREAS.map((a, i) => [a.id, i]));
const CAP = IDX.shackleton;
const CAP_DEG = 1.2;
const HOME = { tranq: 'robots', shackleton: 'accelerationists', marius: 'solarpunks' };
const HOME_SITE = { robots: 'mare', accelerationists: 'southpole', solarpunks: 'lavatube' };

// ─────────────────────────── a made-up late-game state ───────────────────────────
// outposts are today's claims on real prospects (3 slots each at most); beacons are the new marker (one per area per program, 9 at most)
const OUTPOSTS = {
  moltke: 'robots', tranqRegolith: 'robots',
  shackletonFloor: 'accelerationists', haworth: 'accelerationists', moscoviense: 'accelerationists',
  gruithuisen: 'solarpunks', cabeus: 'solarpunks', descartes: 'solarpunks',
};
const SURVEYED_BY_ME = new Set(['tranquilityBase', 'moltke', 'maskelyne', 'tranqRegolith', 'tranqPit', 'descartes', 'taurusLittrow',
  'ina', 'fraMauro', 'copernicus', 'hadley', 'aristarchus', 'moscoviense', 'haworth', 'cabeus', 'daedalus']);
const BEACONS = {
  robots: ['maskelyne', 'serenity', 'apennine', 'crisium', 'fecund', 'descartes', 'fraMauro', 'aristarchus', 'daedalus'],
  accelerationists: ['schrodinger', 'shoemaker', 'karman', 'apollo', 'ingenii', 'australe', 'nectar', 'tycho', 'compton'],
  solarpunks: ['aristarchus', 'rumker', 'imbrium', 'copernicus', 'fraMauro', 'nubium', 'orientale', 'hertz'],
};
const VOLLEYS = { robots: 24, accelerationists: 21, solarpunks: 17 };
const CLOSE_AT = 70;

// ─────────────────────────── maths ───────────────────────────
const vec = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 3D value noise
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

// ─────────────────────────── the surface: maria, craters, rays ───────────────────────────
// [lat, lon, east radius, north radius (degrees), turn, darkness]
const MARIA = [
  [33, -17, 19, 16, 0, 1], [36, -5, 9, 8, 0, 1],                                   // Imbrium
  [27, 18, 11.5, 11, 0, 1],                                                          // Serenitatis
  [9, 30, 13, 11, 25, 0.96], [1, 24, 8, 7, 0, 0.9], [13, 39, 6, 6, 0, 0.9],          // Tranquillitatis
  [17, 59, 9.5, 7.5, 0, 1.05],                                                       // Crisium
  [-5, 52, 10, 13, -15, 0.92], [-15, 35, 6, 6.5, 0, 0.9],                            // Fecunditatis, Nectaris
  [13, 4, 5, 4.5, 0, 0.85], [8, -2, 6, 5, 0, 0.7], [2, -8, 5, 4, 0, 0.6],            // Vaporum, Aestuum
  [20, -55, 15, 22, 10, 0.93], [3, -45, 15, 12, 0, 0.88], [34, -52, 11, 12, 0, 0.85], [-6, -36, 10, 9, 0, 0.8], [10, -30, 9, 8, 0, 0.7], // Procellarum
  [-10, -23, 9, 7, 0, 0.85], [-21, -16, 12, 9, 0, 0.9], [-24, -39, 7, 6.5, 0, 0.98],  // Cognitum, Nubium, Humorum
  [56, -30, 16, 4.5, 8, 0.82], [57, 0, 17, 4, 0, 0.82], [55, 28, 15, 4.5, -10, 0.75], // Frigoris
  [46, -28, 8, 5, 30, 0.8],                                                          // Sinus Iridum
  [1, 87, 6.5, 6.5, 0, 0.75], [13, 86, 7, 6, 0, 0.7],                                // Smythii, Marginis
  [-20, -93, 6, 6, 0, 0.9], [27, 148, 5.5, 4.5, 0, 0.92],                            // Orientale, Moscoviense
  [-34, 163, 5.5, 4.5, 0, 0.75], [-20.4, 129, 3.6, 3.4, 0, 1.05],                    // Ingenii, Tsiolkovsky
  [-39, 92, 6, 5, 0, 0.55], [-46, 96, 5, 4, 0, 0.5], [-48, 86, 4, 4, 0, 0.45],       // Australe
  [-36, -152, 5, 4, 0, 0.55], [-42, -160, 4, 3, 0, 0.5], [-56, -178, 7, 5, 0, 0.45], [6, -157, 3, 3, 0, 0.35], // far-side dark floors
].map(([lat, lon, rx, ry, turn, k]) => {
  const c = vec(lat, lon);
  const e = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0];
  const n = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
  return { c, e, n, rx: rx * RAD, ry: ry * RAD, cos: Math.cos(turn * RAD), sin: Math.sin(turn * RAD), k, reach: Math.cos(Math.min(1.5, Math.max(rx, ry) * RAD * 1.5)) };
});

const RAYED = [ // lat, lon, radius deg, ray length deg, strength
  [-43.3, -11.4, 1.9, 75, 1], [9.6, -20.1, 1.9, 24, 0.8], [8.1, -38, 0.9, 15, 0.75], [23.7, -47.4, 0.9, 11, 1.1],
  [16.1, 46.8, 0.6, 13, 0.8], [-8.9, 61, 1.9, 14, 0.5], [35.9, 102.8, 0.6, 38, 0.8], [22.4, -163, 1.5, 36, 0.75], [-32, -157, 0.5, 6, 0.7],
].map(([lat, lon, r, len, s], i) => {
  const c = vec(lat, lon);
  const e = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0];
  const n = [-Math.sin(lat * RAD) * Math.cos(lon * RAD), -Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD)];
  return { c, e, n, r: r * RAD, len: len * RAD, s, i };
});

// craters in a 3D grid, so each pixel only looks at the ones near it
const G = 28;
const grid = new Map();
const cellKey = (i, j, k) => i + G * (j + G * k);
const cellOf = (v) => Math.min(G - 1, Math.max(0, Math.floor((v + 1) * 0.5 * G)));
function addCrater(c, r, depth, bright) {
  const reach = r * 1.35;
  const cr = { c, r, depth, bright, cos: Math.cos(reach) };
  const lo = [0, 1, 2].map((a) => cellOf(c[a] - reach)), hi = [0, 1, 2].map((a) => cellOf(c[a] + reach));
  for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
    const key = cellKey(i, j, k);
    let l = grid.get(key);
    if (!l) grid.set(key, (l = []));
    l.push(cr);
  }
}
{
  const r = mulberry(1337);
  const rnd = () => { const z = 2 * r() - 1, a = 2 * Math.PI * r(), q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; };
  for (let i = 0; i < 7600; i++) {
    const u = r();
    const size = (0.34 + 3.6 * u ** 12 + 0.85 * u ** 4) * RAD;
    addCrater(rnd(), size, 0.5 + r() * 0.5, r() < 0.07 ? 0.7 : r() * 0.25);
  }
  // large named floors
  for (const [lat, lon, d] of [[-58.4, -14, 3.6], [-9.3, -1.9, 2.4], [-13.4, -2.8, 1.9], [-42, 14, 2.6], [51.6, -9.4, 1.7], [50.2, 17.4, 1.5], [-5.5, -68.3, 2.9], [-44, 60, 2.4], [-33, 25, 2], [61, 100, 1], [-4, -157, 7], [2, -129, 9], [58, -146, 6], [-75, 132, 5.2], [-6, 179.4, 1.5], [5, 141, 4], [-56, -110, 5], [34, -110, 4.5], [-25, 120, 3.5]]) {
    addCrater(vec(lat, lon), d * RAD, 0.85, 0.15);
  }
}

const LIGHT = (() => { const l = [-0.55, 0.55]; const m = Math.hypot(...l); return [l[0] / m, l[1] / m]; })();
/** albedo (0..1) at point p; `east` and `north` are the local screen axes, for the relief shading */
function surface(p, east, north, relief = 1) {
  let a = 0.72 + 0.07 * fbm(p, 2.6, 3) + 0.08 * fbm(p, 9, 4) + 0.05 * noise(p[0] * 44, p[1] * 44, p[2] * 44) + 0.035 * noise(p[0] * 90, p[1] * 90, p[2] * 90);
  // South Pole-Aitken: a wide faint dark floor
  const spa = dot(p, vec(-53, -169));
  a -= 0.075 * smooth(Math.cos(46 * RAD), Math.cos(30 * RAD), spa + 0.05 * fbm(p, 5, 2));
  let m = 0, k = 0;
  const warp = 0.36 * fbm(p, 6.5, 4) + 0.12 * fbm(p, 18, 2);
  for (const s of MARIA) {
    if (dot(p, s.c) < s.reach) continue;
    const x = dot(p, s.e), y = dot(p, s.n);
    const u = (x * s.cos + y * s.sin) / s.rx, v = (-x * s.sin + y * s.cos) / s.ry;
    const d = Math.sqrt(u * u + v * v) + warp;
    const w = smooth(1.08, 0.9, d) * s.k;
    if (w > m) { m = w; k = s.k; }
  }
  const sea = 0.265 + 0.07 * fbm(p, 8, 3) + 0.04 * fbm(p, 24, 2);
  a = a + (sea - a) * Math.min(1, m);
  const list = grid.get(cellKey(cellOf(p[0]), cellOf(p[1]), cellOf(p[2])));
  let shade = 0;
  if (list) {
    for (const c of list) {
      const cd = dot(p, c.c);
      if (cd < c.cos) continue;
      const dx = p[0] - c.c[0], dy = p[1] - c.c[1], dz = p[2] - c.c[2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const d = dist / c.r;
      if (d > 1.35) continue;
      const sea2 = 1 - 0.55 * m;
      // rim brighter, floor a touch darker, fresh ones splash
      const rim = Math.exp(-((d - 1) * (d - 1)) * 28);
      a += (0.035 * rim - 0.018 * smooth(0.9, 0.3, d)) * c.depth * sea2 + c.bright * 0.12 * smooth(1.35, 0.3, d) * (1 - 0.35 * m);
      // relief: inner wall away from the light is lit, the near wall is in shade
      const inv = dist > 1e-6 ? 1 / dist : 0;
      const rx = (dx * east[0] + dy * east[1] + dz * east[2]) * inv, ry = (dx * north[0] + dy * north[1] + dz * north[2]) * inv;
      const slope = d < 1 ? smooth(0.35, 0.95, d) : -0.6 * smooth(1.35, 1.0, d);
      shade += -(rx * LIGHT[0] + ry * LIGHT[1]) * slope * 0.062 * c.depth * sea2;
    }
  }
  for (const R of RAYED) {
    const cd = dot(p, R.c);
    if (cd < Math.cos(R.len)) continue;
    const th = Math.acos(clamp(cd, -1, 1));
    const az = Math.atan2(dot(p, R.n), dot(p, R.e));
    const near = smooth(R.r * 2.6, R.r * 0.7, th);
    const streak = Math.max(0, noise(az * 11 + R.i * 9.7, R.i * 3.1, 0.5) * 0.9 + noise(az * 29 + R.i, 2.2, th * 9) * 0.6 - 0.08);
    const ray = streak * Math.pow(1 - th / R.len, 1.15) * smooth(R.r, R.r * 2.5, th);
    a += R.s * (0.24 * near + 0.34 * ray);
    if (th < R.r) a += R.s * 0.12;
  }
  return clamp(a + shade * relief, 0.14, 0.98);
}

// ─────────────────────────── whose ground a point is ───────────────────────────
const SEEDS = AREAS.map((a) => vec(a.lat, a.lon));
function areaAt(p) {
  if (p[2] < -Math.cos(CAP_DEG * RAD)) return CAP;
  // bend the borders, less near the south pole so the small polar areas keep their shape
  const calm = 1 - 0.7 * smooth(-0.9, -0.99, p[2]);
  let x = p[0] + calm * (0.075 * fbm(p, 4.1, 3)), y = p[1] + calm * (0.075 * fbm([p[1], p[2], p[0]], 4.1, 3)), z = p[2] + calm * (0.075 * fbm([p[2], p[0], p[1]], 4.1, 3));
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

// which areas touch (sampled over the whole sphere)
const ADJ = (() => {
  const ids = [], step = 0.75, nLat = Math.round(180 / step), nLon = Math.round(360 / step);
  for (let j = 0; j <= nLat; j++) { const row = []; for (let i = 0; i < nLon; i++) row.push(areaAt(vec(-90 + j * step, -180 + i * step))); ids.push(row); }
  const count = new Map();
  const hit = (a, b) => { if (a === b) return; const k = a < b ? `${a}-${b}` : `${b}-${a}`; count.set(k, (count.get(k) ?? 0) + 1); };
  for (let j = 0; j <= nLat; j++) for (let i = 0; i < nLon; i++) { hit(ids[j][i], ids[j][(i + 1) % nLon]); if (j < nLat) hit(ids[j][i], ids[j + 1][i]); }
  const adj = AREAS.map(() => new Set());
  for (const [k, n] of count) if (n >= 4) { const [a, b] = k.split('-').map(Number); adj[a].add(b); adj[b].add(a); }
  return adj;
})();

// ─────────────────────────── the rules ───────────────────────────
// beacon 1 · outpost 3 · neighbours +1 (only where you already stand) · most points holds · a tie is contested · home is always yours
const areaOfProspect = Object.fromEntries(PROSPECT_IDS.map((id) => [id, areaAt(vec(PROSPECTS[id].lat, PROSPECTS[id].lon))]));
const presence = Object.fromEntries(FACTION_ORDER.map((f) => [f, new Set([
  ...BEACONS[f].map((id) => IDX[id]),
  ...Object.entries(OUTPOSTS).filter(([, who]) => who === f).map(([pid]) => areaOfProspect[pid]),
  ...Object.entries(HOME).filter(([, who]) => who === f).map(([id]) => IDX[id]),
])]));
const STATE = AREAS.map((area, i) => {
  const pts = {};
  const parts = {};
  for (const f of FACTION_ORDER) {
    const beacon = BEACONS[f].includes(area.id) ? 1 : 0;
    const outpost = 3 * Object.entries(OUTPOSTS).filter(([pid, who]) => who === f && areaOfProspect[pid] === i).length;
    const home = HOME[area.id] === f;
    const near = (beacon || outpost) && [...ADJ[i]].filter((j) => presence[f].has(j)).length >= 2 ? 1 : 0;
    parts[f] = { beacon, outpost, near, home };
    pts[f] = beacon + outpost + near;
  }
  if (HOME[area.id]) return { kind: 'held', who: [HOME[area.id]], home: true, pts, parts };
  const max = Math.max(...Object.values(pts));
  if (max === 0) return { kind: 'free', who: [], pts, parts };
  const who = FACTION_ORDER.filter((f) => pts[f] === max);
  return { kind: who.length > 1 ? 'contested' : 'held', who, pts, parts };
});
const held = Object.fromEntries(FACTION_ORDER.map((f) => [f, STATE.filter((s) => s.kind === 'held' && s.who[0] === f).length]));
const bonus = Object.fromEntries(FACTION_ORDER.map((f) => [f, held[f] * 2])); // the beacon limit caps it
const weighted = Object.fromEntries(FACTION_ORDER.map((f) => [f, VOLLEYS[f] * (1 + bonus[f] / 100)]));
const total = FACTION_ORDER.reduce((n, f) => n + weighted[f], 0);
const SHARE = (() => { // whole percent that adds to 100 (largest remainders first)
  const exact = FACTION_ORDER.map((f) => [f, (100 * weighted[f]) / total]);
  const out = Object.fromEntries(exact.map(([f, v]) => [f, Math.floor(v)]));
  let left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  for (const [f] of [...exact].sort((a, b) => (b[1] % 1) - (a[1] % 1))) { if (left-- <= 0) break; out[f]++; }
  return out;
})();
const nContested = STATE.filter((s) => s.kind === 'contested').length;
const nFree = STATE.filter((s) => s.kind === 'free').length;
const flown = FACTION_ORDER.reduce((n, f) => n + VOLLEYS[f], 0);

window.__mock = {
  areas: AREAS.length, held, contested: nContested, free: nFree, share: SHARE, bonus,
  state: Object.fromEntries(AREAS.map((a, i) => [a.id, { kind: STATE[i].kind, who: STATE[i].who, pts: STATE[i].pts, touches: [...ADJ[i]].map((j) => AREAS[j].id), prospects: PROSPECT_IDS.filter((p) => areaOfProspect[p] === i) }])),
  outpostsBy: Object.fromEntries(FACTION_ORDER.map((f) => [f, Object.values(OUTPOSTS).filter((w) => w === f).length])),
  beaconsBy: Object.fromEntries(FACTION_ORDER.map((f) => [f, BEACONS[f].length])),
};

// ─────────────────────────── projections ───────────────────────────
/** an orthographic disc looking at (0, lon0): centre (cx, cy), radius R, in CSS px */
function disc(cx, cy, R, lon0) {
  const v = vec(0, lon0), e = [-Math.sin(lon0 * RAD), Math.cos(lon0 * RAD), 0], n = [0, 0, 1];
  return {
    cx, cy, R,
    inv(x, y) {
      const nx = (x - cx) / R, ny = (cy - y) / R, r2 = nx * nx + ny * ny;
      if (r2 > 1) return null;
      const nz = Math.sqrt(1 - r2);
      const p = [nz * v[0] + nx * e[0], nz * v[1] + nx * e[1], ny];
      // local screen axes on the sphere, for the relief shading
      return { p, limb: nz, east: e, north: [-ny * v[0], -ny * v[1], nz] };
    },
    fwd(lat, lon) {
      const p = vec(lat, lon);
      if (dot(p, v) < -0.02) return null;
      return [cx + R * dot(p, e), cy - R * dot(p, n)];
    },
  };
}
/** the south pole from below, near side up, stretched near the pole so the cap can be read */
function polar(cx, cy, R, maxDeg = 22, pow = 0.6) {
  return {
    cx, cy, R, polar: true,
    inv(x, y) {
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
      if (r > R) return null;
      const th = maxDeg * Math.pow(r / R, 1 / pow) * RAD, lon = Math.atan2(dx, -dy);
      const p = [Math.sin(th) * Math.cos(lon), Math.sin(th) * Math.sin(lon), -Math.cos(th)];
      const east = [-Math.sin(lon), Math.cos(lon), 0];
      const north = [-Math.cos(lon), -Math.sin(lon), 0];
      return { p, limb: 0.9, east, north };
    },
    fwd(lat, lon) {
      const th = 90 + lat;
      if (th > maxDeg) return null;
      const r = R * Math.pow(th / maxDeg, pow);
      return [cx + r * Math.sin(lon * RAD), cy - r * Math.cos(lon * RAD)];
    },
  };
}

// ─────────────────────────── drawing ───────────────────────────
const SS = 2; // canvas pixels per CSS px
function drawMoon(host, P, opts = {}) {
  const pad = 8;
  const W = Math.ceil((P.R + pad) * 2) * SS;
  const x0 = P.cx - P.R - pad, y0 = P.cy - P.R - pad;
  const cv = document.createElement('canvas');
  cv.width = cv.height = W;
  Object.assign(cv.style, { left: `${x0}px`, top: `${y0}px`, width: `${W / SS}px`, height: `${W / SS}px` });
  host.appendChild(cv);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, W);
  const ids = new Int16Array(W * W).fill(-1);
  const alb = new Float32Array(W * W);
  const limb = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const hit = P.inv(x0 + (i + 0.5) / SS, y0 + (j + 0.5) / SS);
    if (!hit) continue;
    const k = j * W + i;
    ids[k] = areaAt(hit.p);
    alb[k] = surface(hit.p, hit.east, hit.north, P.polar ? 0.4 : 1);
    limb[k] = hit.limb;
  }
  const sel = IDX[SEL];
  const edge = (k, i, j, d) => {
    const me = ids[k];
    if (i >= d && ids[k - d] >= 0 && ids[k - d] !== me) return ids[k - d];
    if (i < W - d && ids[k + d] >= 0 && ids[k + d] !== me) return ids[k + d];
    if (j >= d && ids[k - d * W] >= 0 && ids[k - d * W] !== me) return ids[k - d * W];
    if (j < W - d && ids[k + d * W] >= 0 && ids[k + d * W] !== me) return ids[k + d * W];
    return -1;
  };
  const ring = opts.small ? 5 : 8, line = opts.small ? 2 : 2, stripe = opts.small ? 13 : 20;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    const id = ids[k];
    if (id < 0) continue;
    const s = STATE[id];
    const a = alb[k];
    const g = Math.pow(a, 1.12);
    let r = g * 0.985, gg = g * 0.975, b = g * 0.955;
    if (PLAIN) { /* bare */ } else if (s.kind !== 'free') {
      let f = s.who[0];
      if (s.kind === 'contested') f = s.who[Math.floor((i + j) / stripe) % s.who.length];
      const c = RGB[f];
      const lum = -0.02 + 1.45 * a;
      const t = 0.56;
      r = r * (1 - t) + c[0] * lum * t; gg = gg * (1 - t) + c[1] * lum * t; b = b * (1 - t) + c[2] * lum * t;
    } else {
      r *= 0.88; gg *= 0.88; b *= 0.89;
    }
    // the holder's colour, solid, just inside the area's edge
    if (s.kind === 'held' && edge(k, i, j, ring) >= 0) { const c = RGB[s.who[0]]; r = r * 0.12 + c[0] * 0.95; gg = gg * 0.12 + c[1] * 0.95; b = b * 0.12 + c[2] * 0.95; }
    // borders between areas
    if (edge(k, i, j, line) >= 0) { r = 0.05; gg = 0.055; b = 0.065; }
    else if (edge(k, i, j, line + 1) >= 0 && s.kind === 'free') { r = r * 0.6 + 0.3; gg = gg * 0.6 + 0.3; b = b * 0.6 + 0.3; }
    // the tapped area: a white edge
    if (id === sel && edge(k, i, j, opts.small ? 5 : 6) >= 0) { r = gg = b = 1; }
    const sh = P.polar ? 0.98 : 0.66 + 0.4 * Math.pow(limb[k], 0.55);
    const o = k * 4;
    img.data[o] = clamp(r * sh) * 255; img.data[o + 1] = clamp(gg * sh) * 255; img.data[o + 2] = clamp(b * sh) * 255; img.data[o + 3] = 255;
  }
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = W;
  tmp.getContext('2d').putImageData(img, 0, 0);
  // a soft halo, then the face, clipped round for a smooth limb
  ctx.save();
  ctx.shadowColor = 'rgba(190,205,230,0.35)'; ctx.shadowBlur = 14 * SS;
  ctx.beginPath(); ctx.arc(W / 2, W / 2, P.R * SS - 1, 0, 7); ctx.fillStyle = '#15171b'; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(W / 2, W / 2, P.R * SS - 0.5, 0, 7); ctx.clip();
  ctx.drawImage(tmp, 0, 0);
  ctx.restore();
  return { ids, W, x0, y0 };
}

const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
const H = (parent, tag, cls, style, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (style) e.style.cssText = style; if (html !== undefined) e.innerHTML = html; parent.appendChild(e); return e; };

/** a disc: the face, then prospects, homes and labels on an SVG over it */
function moonWithMarks(host, P, o) {
  const face = drawMoon(host, P, o);
  const svg = S('svg', { class: 'ov', width: host.clientWidth || 100, height: host.clientHeight || 100 });
  svg.style.left = '0'; svg.style.top = '0';
  host.appendChild(svg);
  const obstacles = [];
  const homes = [];
  // homes
  for (const f of FACTION_ORDER) {
    const h = SITES[HOME_SITE[f]].home;
    if (!P.polar && Math.abs(h.lat) > 80) continue; // the pole home is shown in the pole view
    const u = P.fwd(h.lat, h.lon);
    if (u) homes.push({ f, u });
  }
  // prospects
  for (const pid of PROSPECT_IDS) {
    const d = PROSPECTS[pid];
    if (!P.polar && d.lat < -80 && !o.polesOnDisc) continue;
    let u = P.fwd(d.lat, d.lon);
    if (!u) continue;
    const who = OUTPOSTS[pid];
    const nothing = d.kind === 'heritage' || d.kind === 'anomaly';
    // the far disc keeps only far-side ground: |lon| > 90
    if (!P.polar && o.farOnly !== undefined && (Math.abs(d.lon) > 90) !== o.farOnly) continue;
    // a prospect under a home badge steps aside
    for (const h of homes) {
      const dx = u[0] - h.u[0], dy = u[1] - h.u[1], dist = Math.hypot(dx, dy), min = o.small ? 15 : 21;
      if (dist < min) { const k = dist < 1 ? [1, 0] : [dx / dist, dy / dist]; u = [h.u[0] + k[0] * min, h.u[1] + k[1] * min]; }
    }
    const [x, y] = u;
    const g = S('g', { 'data-p': pid });
    if (who) {
      const z = o.small ? 5 : 6.5;
      g.appendChild(S('rect', { x: x - z, y: y - z, width: 2 * z, height: 2 * z, fill: COL[who], stroke: '#fff', 'stroke-width': 1.8 }));
      g.appendChild(S('circle', { cx: x, cy: y, r: 1.8, fill: '#fff' }));
    } else if (nothing) {
      g.appendChild(S('circle', { cx: x, cy: y, r: o.small ? 1.8 : 2.2, fill: '#fff', stroke: '#0e0f11', 'stroke-width': 1, opacity: 0.85 }));
    } else {
      const z = o.small ? 4.4 : 5.4;
      g.appendChild(S('path', { d: `M${x} ${y - z}L${x + z} ${y}L${x} ${y + z}L${x - z} ${y}Z`, fill: SURVEYED_BY_ME.has(pid) ? '#fff' : '#0e0f11', stroke: SURVEYED_BY_ME.has(pid) ? '#0e0f11' : '#fff', 'stroke-width': 1.4 }));
    }
    svg.appendChild(g);
    obstacles.push({ x, y, r: nothing ? 4 : 9, pid });
  }
  for (const h of homes) {
    const [x, y] = h.u, r = o.small ? 10 : 13;
    svg.appendChild(S('circle', { cx: x, cy: y, r: r + 2.5, fill: '#0e0f11' }));
    svg.appendChild(S('circle', { cx: x, cy: y, r, fill: COL[h.f], stroke: '#fff', 'stroke-width': 2 }));
    svg.appendChild(S('text', { x, y: y + (o.small ? 4.2 : 5), 'text-anchor': 'middle', 'font-size': o.small ? 12 : 15, fill: '#fff', 'font-weight': 700 }, GLY[h.f]));
    obstacles.push({ x, y, r: r + 3 });
    if (h.f !== ME) {
      const ty = P.polar ? y + P.R * Math.pow(CAP_DEG / 22, 0.6) + (P.R < 150 ? 29 : 11) : y - r - 6;
      svg.appendChild(S('text', { x, y: ty, 'text-anchor': 'middle', 'font-size': o.small ? 9.5 : 10.5, 'font-weight': 800, fill: '#fff', stroke: '#0e0f11', 'stroke-width': 3.2, 'paint-order': 'stroke', 'letter-spacing': '.06em' }, P.polar ? `${NAME[h.f].toUpperCase()} HOME` : 'HOME'));
      obstacles.push({ x, y: ty - 4, r: P.polar ? 12 : 16 }, { x: x - 26, y: ty - 4, r: P.polar ? 10 : 1 }, { x: x + 26, y: ty - 4, r: P.polar ? 10 : 1 });
    }
    if (h.f === ME) {
      const ty = y - r - 6;
      svg.appendChild(S('text', { x, y: ty, 'text-anchor': 'middle', 'font-size': o.small ? 11 : 12, 'font-weight': 800, fill: '#fff', stroke: '#0e0f11', 'stroke-width': 3.5, 'paint-order': 'stroke', 'letter-spacing': '.1em' }, 'YOU'));
      obstacles.push({ x, y: ty - 4, r: 20 }, { x: x - 14, y: ty - 4, r: 11 }, { x: x + 14, y: ty - 4, r: 11 });
    }
  }
  return { svg, face, P, o, obstacles };
}
const pixels = (face, id) => { let n = 0; for (let k = 0; k < face.ids.length; k += 7) if (face.ids[k] === id) n++; return n; };
/** name every area once: in the view where the most of it shows */
function labelViews(views) {
  const best = AREAS.map((a, i) => { let b = 0, at = -1; views.forEach((v, j) => { if (v.o.skip?.(a)) return; const n = pixels(v.face, i); if (n > b) { b = n; at = j; } }); return at; });
  views.forEach((v, j) => labels(v.svg, v.face, v.P, { ...v.o, skip: (a) => v.o.skip?.(a) || (views.length > 1 && best[IDX[a.id]] !== j) }, v.obstacles));
}

/** one label an area: at the roomiest point of what this view shows of it */
function labels(svg, face, P, o, obstacles) {
  const { ids, W, x0, y0 } = face;
  const n = W / SS;
  const small = new Int16Array(n * n).fill(-1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) small[j * n + i] = ids[(j * SS) * W + i * SS];
  // distance to the nearest edge of the same area (two-pass chamfer)
  const dist = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, v = small[k];
    const border = v < 0 || i === 0 || j === 0 || i === n - 1 || j === n - 1 || small[k - 1] !== v || small[k + 1] !== v || small[k - n] !== v || small[k + n] !== v;
    dist[k] = border ? 0 : 1e6;
  }
  const relax = (k, q, c) => { if (dist[q] + c < dist[k]) dist[k] = dist[q] + c; };
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; relax(k, k - 1, 1); relax(k, k - n, 1); relax(k, k - n - 1, 1.41); relax(k, k - n + 1, 1.41); }
  for (let j = n - 2; j > 0; j--) for (let i = n - 2; i > 0; i--) { const k = j * n + i; relax(k, k + 1, 1); relax(k, k + n, 1); relax(k, k + n + 1, 1.41); relax(k, k + n - 1, 1.41); }
  const area = new Array(AREAS.length).fill(0);
  for (let k = 0; k < n * n; k++) if (small[k] >= 0) area[small[k]]++;
  const boxes = [];
  const hitBox = (b) => b.x < 5 || b.x + b.w > innerWidth - 5 || boxes.some((c) => b.x < c.x + c.w && c.x < b.x + b.w && b.y < c.y + c.h && c.y < b.y + b.h)
    || obstacles.some((q) => { const cx = clamp(q.x, b.x, b.x + b.w), cy = clamp(q.y, b.y, b.y + b.h); return Math.hypot(q.x - cx, q.y - cy) < q.r - 1; });
  const measure = document.createElement('canvas').getContext('2d');
  const fs = o.fs ?? 11.5;
  const order = [...AREAS.keys()].filter((i) => area[i] > 0).sort((a, b) => area[a] - area[b]);
  const missing = [];
  for (const id of order) {
    if (o.skip?.(AREAS[id])) continue;
    const s = STATE[id];
    const pills = s.home ? [] : s.who.map((f) => ({ f, text: `${GLY[f]} ${s.pts[f]}` }));
    const name = o.names === false ? '' : AREAS[id].name.toUpperCase();
    measure.font = `700 ${fs}px "Helvetica Neue", Arial, sans-serif`;
    const nameW = name ? measure.measureText(name).width + name.length * fs * 0.05 : 0;
    const pillW = pills.length * (o.small ? 25 : 30) + Math.max(0, pills.length - 1) * 2;
    const pillH = pills.length ? (o.small ? 14 : 16) : 0;
    const h = (name ? fs + 2 : 0) + pillH;
    const w = Math.max(nameW, pillW);
    if (!h) continue;
    const tries = [{ name, w, h }];
    if (name && pills.length) tries.push({ name: '', w: pillW, h: pillH });
    else if (name && o.pillsOnly) tries.push({ name: '', w: 0, h: 0 });
    // the roomiest points first, a little bias to the middle of the area
    let mx = 0, my = 0;
    for (let k = 0; k < n * n; k++) if (small[k] === id) { mx += k % n; my += (k / n) | 0; }
    mx /= area[id]; my /= area[id];
    const cand = [];
    for (let j = 2; j < n - 2; j += 2) for (let i = 2; i < n - 2; i += 2) {
      const k = j * n + i;
      if (small[k] !== id || dist[k] < 5) continue;
      cand.push([dist[k] - 0.16 * Math.hypot(i - mx, j - my), x0 + i, y0 + j]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    let done = false;
    for (const [t, loosest] of [[tries[0], false], [tries[0], true], ...tries.slice(1).map((t) => [t, false])]) {
      if (done || !t.h) continue;
      for (const [, x, y] of cand) {
        const box = { x: x - t.w / 2 - 2, y: y - t.h / 2 - 1, w: t.w + 4, h: t.h + 2 };
        if (hitBox(box)) continue;
        // the label's four corners and middle stay mostly inside its own area
        const at = (px, py) => { const i = Math.round(px - x0), j = Math.round(py - y0); return i >= 0 && j >= 0 && i < n && j < n && small[j * n + i] === id; };
        const inside = [[box.x + 3, box.y + 3], [box.x + box.w - 3, box.y + 3], [box.x + 3, box.y + box.h - 3], [box.x + box.w - 3, box.y + box.h - 3]].filter(([a, b]) => at(a, b)).length;
        if (inside < (o.loose || loosest ? 1 : 2)) continue;
        boxes.push(box);
        const g = S('g', { 'data-a': AREAS[id].id });
        let top = y - t.h / 2;
        if (t.name) {
          g.appendChild(S('text', { x, y: top + fs - 1, 'text-anchor': 'middle', 'font-size': fs, 'font-weight': 700, 'letter-spacing': '.05em', fill: '#fff', stroke: '#0e0f11', 'stroke-width': 3.4, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }, t.name));
          top += fs + 2;
        }
        const pw = o.small ? 25 : 30;
        let px = x - (pills.length * pw + (pills.length - 1) * 2) / 2;
        for (const p of pills) {
          g.appendChild(S('rect', { x: px, y: top, width: pw, height: pillH, rx: pillH / 2, fill: COL[p.f], stroke: '#fff', 'stroke-width': 1.3 }));
          g.appendChild(S('text', { x: px + pw / 2, y: top + pillH - (o.small ? 3.5 : 4), 'text-anchor': 'middle', 'font-size': o.small ? 10.5 : 11.5, 'font-weight': 800, fill: '#fff' }, p.text));
          px += pw + 2;
        }
        svg.appendChild(g);
        done = true;
        break;
      }
    }
    if (!done && area[id] > 500) missing.push(AREAS[id].id);
  }
  (window.__missing ??= []).push(...missing);
}

// ─────────────────────────── the words ───────────────────────────
const sw = (f) => `<span class="gbox" style="background:${COL[f]}">${GLY[f]}</span>`;
function shareBar(parent, style, o = {}) {
  const wrap = H(parent, 'div', 'abs', style);
  const bar = H(wrap, 'div', 'bar');
  for (const f of FACTION_ORDER) {
    H(bar, 'div', 'seg', `flex:${weighted[f]} 1 0;background:${COL[f]};${o.pad ?? ''}`,
      `<span style="font-size:${o.g ?? 16}px">${GLY[f]}</span><span class="pct" style="font-size:${o.pct ?? 22}px">${SHARE[f]}%</span>` +
      (o.who === false ? '' : `<span class="who">${f === ME ? 'You · ' : ''}${NAME[f]}</span>`));
  }
  return wrap;
}

const card = {
  name: () => AREAS[IDX[SEL]].name,
  build(parent, o = {}) {
    const i = IDX[SEL], area = AREAS[i], s = STATE[i];
    const pids = PROSPECT_IDS.filter((p) => areaOfProspect[p] === i);
    const status = s.kind === 'contested' ? `CONTESTED: nobody is paid` : s.kind === 'free' ? 'FREE: nobody stands here' : s.home ? `HOME of the ${NAME[s.who[0]]}: cannot be taken` : `HELD by ${s.who[0] === ME ? 'you' : 'the ' + NAME[s.who[0]]}`;
    const why = (f) => {
      const p = s.parts[f];
      return [p.outpost ? `outpost ${p.outpost}` : '', p.beacon ? 'beacon 1' : '', p.near ? 'neighbours 1' : ''].filter(Boolean).join(' + ') || 'nothing here';
    };
    let html = `<div class="row" style="justify-content:space-between"><div class="cap" style="font-size:${o.title ?? 22}px;font-weight:700;color:var(--paper)">${area.name}</div>` +
      (s.kind === 'contested' ? `<span class="sw stripes" style="width:28px;height:18px"></span>` : s.who[0] ? sw(s.who[0]) : '') + `</div>` +
      `<div style="font-size:12px;letter-spacing:.07em;font-weight:700;margin-top:3px;color:${s.kind === 'contested' ? '#f5d76e' : 'var(--ink200)'}">${status}</div>` +
      `<div style="margin-top:${o.gap ?? 10}px;font-size:${o.y ?? 17}px;color:var(--paper)"><span class="dim" style="font-size:12px">Holding it pays </span><b>${YIELD[area.y].line}</b><span class="dim" style="font-size:12px"> · volleys +2%</span></div>` +
      `<table class="pts" style="margin-top:${o.gap ?? 10}px">`;
    for (const f of FACTION_ORDER) {
      if (o.onlyWho && !s.pts[f]) continue;
      html += `<tr><td style="width:28px">${sw(f)}</td><td><div style="font-size:13px;color:var(--paper)">${f === ME ? 'You' : NAME[f]}</div><div class="dim" style="font-size:11.5px">${why(f)}</div></td><td class="n">${s.pts[f]}</td></tr>`;
    }
    html += `</table>`;
    const rows = FACTION_ORDER.filter((f) => !o.onlyWho || s.pts[f]).length;
    if ((!o.noPlaces || rows <= 1) && pids.length) {
      html += `<div class="dim cap" style="font-size:10.5px;margin-top:${o.gap ?? 10}px">Places inside</div>`;
      for (const p of pids) {
        const d = PROSPECTS[p], nothing = d.kind === 'heritage' || d.kind === 'anomaly';
        html += `<div style="font-size:12.5px;margin-top:3px;color:var(--paper)">${d.name.replace(/ \(.*\)$/, '')} <span class="dim">· ${nothing ? 'nothing to claim' : OUTPOSTS[p] ? 'outpost: ' + NAME[OUTPOSTS[p]] : 'free for an outpost'}</span></div>`;
      }
    }
    const free = pids.filter((p) => !OUTPOSTS[p] && !['heritage', 'anomaly'].includes(PROSPECTS[p].kind));
    const mine = Object.values(OUTPOSTS).filter((w) => w === ME).length;
    if (free.length && !s.home) {
      const after = s.pts[ME] + 3 + (!s.parts[ME].near && [...ADJ[i]].filter((j) => presence[ME].has(j)).length >= 2 ? 1 : 0);
      const theirs = Math.max(0, ...FACTION_ORDER.filter((f) => f !== ME).map((f) => s.pts[f]));
      const price = claimCost(prospectClass(HOME_SITE[ME], free[0]));
      html += `<div class="btn" style="margin-top:${o.gap ?? 12}px;height:${o.btn ?? 40}px;font-size:13px">CLAIM AN OUTPOST HERE</div>` +
        `<div style="font-size:12px;margin-top:6px;color:var(--ink200)">${price.metals} metal · ${price.parts} parts · ${price.chips} chips · ${mine === 2 ? 'your last outpost slot' : `slot ${mine + 1} of 3`}</div>` +
        `<div style="font-size:12px;margin-top:3px;color:var(--ink200)">You would have ${after} against ${theirs}${after > theirs ? ': the area becomes yours.' : after === theirs ? ': a tie.' : ': still not enough.'}</div>`;
    }
    if (!free.length && !s.home && s.who[0] && s.who[0] !== ME) {
      const mineNow = (BEACONS[ME].includes(area.id) ? 0 : 1) + ([...ADJ[i]].filter((j) => presence[ME].has(j)).length >= 2 ? 1 : 0);
      const theirs = Math.max(...FACTION_ORDER.filter((f) => f !== ME).map((f) => s.pts[f]));
      if (theirs > mineNow && pids.some((p) => OUTPOSTS[p] && OUTPOSTS[p] !== ME)) html += `<div style="font-size:12.5px;line-height:18px;margin-top:${o.gap ?? 12}px;color:var(--ink200)">You cannot take it today: the outpost place is theirs, and a beacon gives you ${mineNow} against ${theirs}. It opens if they stop paying its upkeep (a worn outpost counts 1).</div>`;
    }
    const d = H(parent, 'div', 'panel', o.style);
    d.innerHTML = html;
    return d;
  },
};

const legendItem = (parent, icon, text, st = '') => H(parent, 'div', 'row', `font-size:12px;${st}`, `${icon}<span>${text}</span>`);
const icOutpost = `<svg width="16" height="16"><rect x="2" y="2" width="12" height="12" fill="#8a9099" stroke="#fff" stroke-width="1.8"/><circle cx="8" cy="8" r="1.8" fill="#fff"/></svg>`;
const icFree = `<svg width="16" height="16"><path d="M8 2L14 8L8 14L2 8Z" fill="#fff" stroke="#0e0f11" stroke-width="1.4"/></svg>`;
const icHollow = `<svg width="16" height="16"><path d="M8 2.5L13.5 8L8 13.5L2.5 8Z" fill="#0e0f11" stroke="#fff" stroke-width="1.4"/></svg>`;
const icDot = `<svg width="16" height="16"><circle cx="8" cy="8" r="2.4" fill="#fff"/></svg>`;
const icPill = `<svg width="30" height="16"><rect x="1" y="1" width="28" height="14" rx="7" fill="#838a93" stroke="#fff" stroke-width="1.2"/><text x="15" y="11.6" font-size="10.5" font-weight="800" fill="#fff" text-anchor="middle">⚙&#xFE0E; 4</text></svg>`;

function stars(host, w, h, n) {
  const cv = document.createElement('canvas');
  cv.width = w * 2; cv.height = h * 2;
  Object.assign(cv.style, { left: 0, top: 0, width: `${w}px`, height: `${h}px` });
  host.appendChild(cv);
  const c = cv.getContext('2d'), r = mulberry(99);
  for (let i = 0; i < n; i++) { const a = 0.12 + 0.5 * r() ** 3; c.fillStyle = `rgba(220,228,245,${a})`; const s = r() < 0.05 ? 2.6 : 1.3; c.fillRect(r() * w * 2, r() * h * 2, s, s); }
}

// ─────────────────────────── the three screens ───────────────────────────
const app = document.getElementById('app');
const viewLabel = (host, x, y, text) => H(host, 'div', 'abs cap', `left:${x}px;top:${y}px;transform:translateX(-50%);font-size:11.5px;color:var(--ink300);font-weight:700;white-space:nowrap`, text);

function desktop() {
  stars(app, 1600, 900, 900);
  H(app, 'div', 'abs', 'left:24px;top:16px', `<div style="font-size:24px;font-weight:800;letter-spacing:.12em;color:var(--paper)">THE MOON</div><div class="dim" style="font-size:12.5px;margin-top:3px">Who holds what · day 28</div>`);
  H(app, 'div', 'abs cap', 'left:232px;top:12px;font-size:11.5px;font-weight:700;color:var(--ink200)', 'Share of the Dyson swarm');
  H(app, 'div', 'abs dim', 'left:232px;width:956px;top:12px;text-align:right;font-size:12px', `${flown} of ${CLOSE_AT} volleys flown · the race closes at ${CLOSE_AT}`);
  shareBar(app, 'left:232px;top:31px;width:956px;height:38px');
  const under = H(app, 'div', 'abs', 'left:232px;top:73px;width:956px;display:flex;gap:2px');
  for (const f of FACTION_ORDER) H(under, 'div', '', `flex:${weighted[f]} 1 0;font-size:12px;color:var(--ink200);padding-left:10px;white-space:nowrap`, `${VOLLEYS[f]} volleys · next one +${bonus[f]}% (${held[f]} areas)`);
  H(app, 'div', 'btn ghost abs', 'left:1496px;top:22px;width:80px;height:34px;font-size:12px', 'CLOSE [M]');
  H(app, 'div', 'tagmock', 'left:1208px;top:12px', 'MOCK-UP · made-up game state');

  const map = H(app, 'div', 'abs', 'left:0;top:0;width:1188px;height:900px');
  const R = 284;
  const near = disc(304, 422, R, 0), far = disc(886, 422, R, 180), pole = polar(595, 748, 126);
  const skipPolar = (a) => ['haworth', 'cabeus', 'shoemaker', 'shackleton'].includes(a.id);
  const views = [moonWithMarks(map, near, { farOnly: false, skip: skipPolar }), moonWithMarks(map, far, { farOnly: true, skip: skipPolar })];
  H(map, 'div', 'abs', `left:${595 - 140}px;top:${748 - 140}px;width:280px;height:280px;border-radius:50%;background:radial-gradient(circle, #0b0c0f 66%, rgba(11,12,15,0) 72%)`);
  views.push(moonWithMarks(map, pole, { small: true, fs: 10.5, loose: true, skip: (a) => !['haworth', 'cabeus', 'shoemaker', 'shackleton'].includes(a.id) }));
  labelViews(views);
  viewLabel(map, 80, 112, 'Near side');
  viewLabel(map, 1110, 112, 'Far side');
  viewLabel(map, 595, 878, 'South pole, seen from below · stretched');

  // the legend: bottom left and bottom right of the map
  const L = H(app, 'div', 'abs', 'left:24px;top:726px;width:420px;display:grid;grid-template-columns:190px 1fr;gap:6px 14px;align-content:start');
  legendItem(L, sw('robots'), 'Foundry (you)');
  legendItem(L, icOutpost, 'Outpost');
  legendItem(L, sw('accelerationists'), 'Vanguard');
  legendItem(L, icFree, 'Free place, surveyed');
  legendItem(L, sw('solarpunks'), 'Commons');
  legendItem(L, icHollow, 'Free place, not surveyed');
  legendItem(L, '<span class="sw stripes" style="width:20px"></span>', `Contested (${nContested})`);
  legendItem(L, icDot, 'Nothing to claim');
  legendItem(L, '<span class="sw" style="width:20px;background:#8b8a86"></span>', `Free (${nFree})`);
  legendItem(L, icPill, 'Holder and points');
  legendItem(L, sw('robots'), 'Home base (large badge)');

  const rules = H(app, 'div', 'panel abs', 'left:752px;top:738px;width:424px;padding:12px 14px');
  rules.innerHTML = `<div class="cap" style="font-size:11px;font-weight:700;color:var(--paper)">How an area is held</div>` +
    `<div style="font-size:12.5px;line-height:19px;margin-top:6px">Beacon <b>1</b> · Outpost <b>3</b> · Neighbours <b>+1</b> (you stand in 2 areas next to it)<br>Most points holds it. A tie is contested. Home is always yours.<br>Each area you hold pays you, and makes your volleys 2% bigger.<br>Nothing is ever destroyed.</div>`;

  card.build(app, { style: 'position:absolute;left:1208px;top:102px;width:368px;padding:14px 16px', gap: 9, btn: 36 });
  const pay = {};
  AREAS.forEach((a, i) => { if (STATE[i].kind === 'held' && STATE[i].who[0] === ME) { const [, n, unit] = YIELD[a.y].line.match(/^\+(\d+) (.*)$/); const k = unit.replace(' a minute', ''); pay[k] = (pay[k] ?? 0) + +n; } });
  const paid = H(app, 'div', 'panel abs', 'left:1208px;top:464px;width:368px;padding:12px 16px');
  paid.innerHTML = `<div class="cap" style="font-size:11px;font-weight:700;color:var(--paper)">Your areas pay you, every minute</div>` +
    `<div class="row" style="justify-content:space-between;margin-top:8px">` +
    Object.entries(pay).map(([k, v]) => `<div><div style="font-size:21px;font-weight:700;color:var(--paper)">+${v}</div><div class="dim" style="font-size:11.5px">${k}</div></div>`).join('') + `</div>`;
  const news = H(app, 'div', 'panel abs', 'left:1208px;top:570px;width:368px;padding:12px 16px');
  news.innerHTML = `<div class="cap" style="font-size:11px;font-weight:700;color:var(--paper)">Latest on the Moon</div>` +
    [['solarpunks', 'Commons put a beacon at Fra Mauro. It is now contested.'], ['solarpunks', 'Commons built an outpost at Descartes. It beats your beacon.'], ['accelerationists', 'Vanguard built an outpost at Moscoviense.']]
      .map(([f, t]) => `<div class="row" style="margin-top:8px;align-items:flex-start">${sw(f)}<div style="font-size:12.5px;line-height:17px;color:var(--ink100)">${t}</div></div>`).join('');
  const mine = H(app, 'div', 'panel abs', 'left:1208px;top:734px;width:368px;padding:14px 16px');
  mine.innerHTML = `<div class="cap" style="font-size:11px;font-weight:700;color:var(--paper)">Your ground</div>` +
    `<div class="row" style="justify-content:space-between;margin-top:8px">` +
    [['areas held', held[ME]], ['beacons', `${BEACONS[ME].length} of 9`], ['outposts', `${Object.values(OUTPOSTS).filter((w) => w === ME).length} of 3`]].map(([k, v]) => `<div><div style="font-size:21px;font-weight:700;color:var(--paper)">${v}</div><div class="dim" style="font-size:11.5px">${k}</div></div>`).join('') +
    `</div><div class="btn ghost" style="margin-top:12px;height:34px;font-size:12px">YOUR BASE · 1 km map</div>`;
}

function tall() {
  stars(app, 390, 844, 260);
  H(app, 'div', 'abs', 'left:14px;top:12px', `<div style="font-size:17px;font-weight:800;letter-spacing:.12em;color:var(--paper)">THE MOON</div>`);
  H(app, 'div', 'tagmock', 'left:142px;top:13px', 'MOCK-UP');
  H(app, 'div', 'btn ghost abs', 'left:332px;top:2px;width:56px;height:44px;font-size:18px', '✕');
  H(app, 'div', 'abs cap dim', 'left:14px;top:46px;font-size:10.5px;font-weight:700', `Share of the Dyson swarm · ${flown} of ${CLOSE_AT} volleys`);
  shareBar(app, 'left:12px;top:64px;width:366px;height:34px', { who: false, pct: 18, g: 14, pad: 'padding:0 8px;gap:5px;' });
  H(app, 'div', 'abs', 'left:14px;top:102px;width:362px;display:flex;justify-content:space-between;font-size:11.5px;color:var(--ink200)',
    FACTION_ORDER.map((f) => `<span>${f === ME ? 'You' : NAME[f]} · ${held[f]} areas</span>`).join(''));
  const tabs = H(app, 'div', 'abs', 'left:12px;top:124px;width:366px;display:flex;gap:4px');
  for (const [id, t] of [['near', 'NEAR SIDE'], ['far', 'FAR SIDE'], ['pole', 'SOUTH POLE']]) H(tabs, 'div', `btn ${id === SIDE ? '' : 'ghost'}`, 'flex:1;height:44px;font-size:12px', t);
  const map = H(app, 'div', 'abs', 'left:0;top:0;width:390px;height:844px');
  const P = SIDE === 'pole' ? polar(195, 362, 180) : disc(195, 362, 183, SIDE === 'far' ? 180 : 0);
  const skipPolar = (a) => ['haworth', 'cabeus', 'shoemaker', 'shackleton'].includes(a.id);
  labelViews([moonWithMarks(map, P, SIDE === 'pole'
    ? { small: true, fs: 11, loose: true, skip: (a) => !['haworth', 'cabeus', 'shoemaker', 'shackleton', 'schrodinger'].includes(a.id) }
    : { small: true, fs: 9.5, pillsOnly: true, farOnly: SIDE === 'far', skip: skipPolar })]);
  // the bottom sheet for the tapped area
  card.build(app, { style: 'position:absolute;left:0;top:556px;width:390px;height:288px;padding:12px 14px;border-radius:12px 12px 0 0;overflow:hidden', gap: 7, title: 18, y: 15, btn: 44, noPlaces: true, onlyWho: true });
}

function wide() {
  stars(app, 844, 390, 260);
  const map = H(app, 'div', 'abs', 'left:0;top:0;width:470px;height:390px');
  const P = SIDE === 'pole' ? polar(196, 196, 186) : disc(196, 196, 188, SIDE === 'far' ? 180 : 0);
  const skipPolar = (a) => ['haworth', 'cabeus', 'shoemaker', 'shackleton'].includes(a.id);
  labelViews([moonWithMarks(map, P, { small: true, fs: 9.5, pillsOnly: true, farOnly: SIDE === 'far', skip: skipPolar })]);
  const tabs = H(app, 'div', 'abs', 'left:392px;top:200px;width:80px;display:flex;flex-direction:column;gap:6px');
  for (const [id, t] of [['near', 'NEAR'], ['far', 'FAR'], ['pole', 'POLE']]) H(tabs, 'div', `btn ${id === SIDE ? '' : 'ghost'}`, 'height:44px;font-size:12px', t);
  H(app, 'div', 'tagmock', 'left:6px;top:6px', 'MOCK-UP');
  H(app, 'div', 'abs cap dim', 'left:482px;top:9px;font-size:10.5px;font-weight:700', `Share of the Dyson swarm`);
  H(app, 'div', 'btn ghost abs', 'left:792px;top:2px;width:46px;height:36px;font-size:16px', '✕');
  shareBar(app, 'left:480px;top:40px;width:356px;height:30px', { who: false, pct: 16, g: 13, pad: 'padding:0 7px;gap:4px;' });
  card.build(app, { style: 'position:absolute;left:480px;top:76px;width:356px;height:308px;padding:10px 12px;overflow:hidden', gap: 6, title: 16, y: 14, btn: 40, onlyWho: true });
}

({ desk: desktop, tall, wide })[VIEW]();
document.body.dataset.ready = '1';
