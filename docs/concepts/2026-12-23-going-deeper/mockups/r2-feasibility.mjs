// Throwaway numbers for the Deep Levels plan. Reads src, changes nothing in the game.
// Run from the repo root: node docs/concepts/2026-12-23-going-deeper/mockups/r2-feasibility.mjs <outDir>
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const outDir = process.argv[2];
const outfile = path.join(outDir, 'r2-hf.mjs');
await build({
  stdin: {
    contents: `export { Heightfield } from './src/terrain/heightfield.ts';
export { SITES } from './src/data/sites.ts';
export { HAUL, BUILDINGSX } from './r2-shim';`.replace("\nexport { HAUL, BUILDINGSX } from './r2-shim';", "\nexport { HAUL, MAP_M, CELL_M } from './src/data/balance.ts';"),
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'warning',
});
const { Heightfield, SITES, HAUL, MAP_M, CELL_M } = await import(pathToFileURL(outfile).href);

console.log('--- terrain: height range of the whole map, metres (20 seeds)');
for (const id of Object.keys(SITES)) {
  let lo = 1e9, hi = -1e9, worstRange = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const hf = new Heightfield(SITES[id], seed);
    let a = 1e9, b = -1e9;
    for (const v of hf.h) { if (v < a) a = v; if (v > b) b = v; }
    lo = Math.min(lo, a); hi = Math.max(hi, b); worstRange = Math.max(worstRange, b - a);
  }
  console.log(id, 'lowest', lo.toFixed(1), 'highest', hi.toFixed(1), 'widest range on one seed', worstRange.toFixed(1));
}

console.log('--- floor storage: one byte a cell, 32x32 chunks, run-length + base64, as JSON characters');
const C = 32;
function rle(a) {
  const out = [];
  for (let i = 0; i < a.length;) {
    let n = 1;
    while (i + n < a.length && a[i + n] === a[i] && n < 255) n++;
    out.push(n, a[i]); i += n;
  }
  return Buffer.from(out).toString('base64');
}
function encode(cells) { // Map "x,z" -> code
  const chunks = new Map();
  for (const [k, v] of cells) {
    const [x, z] = k.split(',').map(Number);
    const ck = `${Math.floor(x / C)},${Math.floor(z / C)}`;
    let c = chunks.get(ck);
    if (!c) chunks.set(ck, (c = new Uint8Array(C * C)));
    c[((z % C) + C) % C * C + (((x % C) + C) % C)] = v;
  }
  const o = {};
  for (const [k, c] of chunks) o[k] = rle(c);
  return { json: JSON.stringify(o), chunks: chunks.size };
}
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function floorPattern(target) { // galleries 2 wide plus rooms, a random walk tree
  const cells = new Map();
  const set = (x, z, v) => cells.set(`${x},${z}`, v);
  const heads = [[0, 0]];
  while (cells.size < target) {
    const [sx, sz] = heads[Math.floor(rnd() * heads.length)];
    const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)];
    const len = 6 + Math.floor(rnd() * 30);
    let x = sx, z = sz;
    for (let i = 0; i < len; i++) { x += dir[0]; z += dir[1]; set(x, z, 1); set(x + Math.abs(dir[1]), z + Math.abs(dir[0]), 1); }
    heads.push([x, z]);
    if (rnd() < 0.35) {
      const w = 4 + Math.floor(rnd() * 6), h = 4 + Math.floor(rnd() * 6), code = 2 + Math.floor(rnd() * 6);
      for (let dz = 0; dz < h; dz++) for (let dx = 0; dx < w; dx++) set(x + dx, z + dz, code);
    }
  }
  return cells;
}
for (const n of [500, 2000, 8000, 30000]) {
  const e = encode(floorPattern(n));
  console.log(`${n} dug cells (${(n * 16 / 10000).toFixed(1)} ha): ${e.chunks} chunks, ${(e.json.length / 1024).toFixed(1)} KB, gzip ${(gzipSync(e.json).length / 1024).toFixed(1)} KB`);
}
{ // worst case: every cell of the 1 km map a different code from its neighbour
  const cells = new Map();
  for (let z = 0; z < 256; z++) for (let x = 0; x < 256; x++) cells.set(`${x},${z}`, 1 + ((x + z) & 1));
  const e = encode(cells);
  console.log(`worst case, whole 1 km floor, no runs: ${(e.json.length / 1024).toFixed(0)} KB`);
}

console.log('--- distance field from a shaft (breadth-first over dug cells), ms');
for (const n of [2000, 8000, 30000, 65536]) {
  const cells = floorPattern(n);
  const keys = new Set(cells.keys());
  const t0 = performance.now();
  const dist = new Map([['0,0', 0]]);
  const q = [[0, 0]];
  keys.add('0,0');
  for (let h = 0; h < q.length; h++) {
    const [x, z] = q[h];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${z + dz}`;
      if (keys.has(k) && !dist.has(k)) { dist.set(k, dist.get(`${x},${z}`) + 1); q.push([x + dx, z + dz]); }
    }
  }
  console.log(`${keys.size} cells: ${(performance.now() - t0).toFixed(1)} ms (string keys; typed arrays would be far faster)`);
}

console.log('--- excavator output against haul distance (today: bucket', HAUL.bucket, 'dig', HAUL.digS, 's unload', HAUL.unloadS, 's speed', HAUL.speed, 'm/s)');
for (const d of [15, 50, 100, 200, 400, 800]) {
  const cycle = HAUL.digS + HAUL.unloadS + (2 * d) / HAUL.speed;
  console.log(`${d} m: ${(HAUL.bucket / cycle).toFixed(2)} regolith/s (${Math.round(100 * HAUL.bucket / cycle / 1.5)} % of nameplate)`);
}
console.log('--- one skip in one shaft: 105 per trip, 4 m/s, 10 s to load and tip');
for (const depth of [30, 60, 120, 250, 500]) {
  const t = (2 * depth) / 4 + 10;
  console.log(`${depth} m down: ${(HAUL.bucket / t).toFixed(2)} regolith/s`);
}
console.log('MAP_M', MAP_M, 'CELL_M', CELL_M);
