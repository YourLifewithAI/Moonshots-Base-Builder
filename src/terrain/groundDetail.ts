/** The ground's fine detail: small craters and grain, finer than the 4 m grid
 *  can hold. It is worked out once, into two repeating textures, so the ground
 *  program (world/celSurface.ts) only looks it up.
 *
 *  A texel holds, for the crater that covers it: R, G its offset from that
 *  crater's centre in radii (`0.5 + offset / (2 · REACH)`), B the crater's
 *  strength (0 = no crater), A the ground's tone noise (`0.5 + noise`).
 *  Offset is linear across a crater, so the filtered lookup gives it exactly
 *  and the program cuts round, sharp rims and shade from a coarse texture, for
 *  any direction of the sun. No two craters of one layer touch: a lookup never
 *  mixes two offsets.
 *
 *  Looks only: seeded, the same every load, nothing saved. */
import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

/** how far from its centre a crater's offset is stored, in radii (the rim ends at 1.22) */
export const REACH = 1.6;
/** written this far, in radii, past which the texel is bare */
const COVER = 1.3;

interface Craters {
  /** one candidate a cell of this size, m; the tile holds a whole number of cells */
  cell: number;
  /** the share of cells with one */
  density: number;
  /** radius, m */
  r0: number; r1: number;
}

interface Noise {
  /** cycles across the tile */
  cycles: number;
  /** its share of the ground's brightness */
  amp: number;
}

export interface Layer {
  /** texels a side, and the metres they span */
  size: number; tile: number;
  craters: readonly Craters[];
  noise: readonly Noise[];
  seed: number;
}

/** the big and middle craters, with the broad and middle mottle */
export const BROAD: Layer = {
  size: 1024, tile: 476, seed: 0x6c0a1,
  craters: [{ cell: 34, density: 0.55, r0: 3.6, r1: 9 }, { cell: 14, density: 0.56, r0: 1.4, r1: 3.2 }],
  noise: [{ cycles: 14, amp: 0.17 }, { cycles: 62, amp: 0.09 }],
};

/** the small craters, with the grain */
export const FINE: Layer = {
  size: 512, tile: 44, seed: 0x9e3b7,
  craters: [{ cell: 5.5, density: 0.34, r0: 0.45, r1: 1.0 }],
  noise: [{ cycles: 37, amp: 0.096 }, { cycles: 101, amp: 0.088 }],
};

/** smooth value noise that repeats after `n` cycles, −0.5 … 0.5, into `out` (+= amp ·) */
function addNoise(out: Float32Array, size: number, n: number, amp: number, rng: () => number) {
  const grid = new Float32Array(n * n);
  for (let i = 0; i < grid.length; i++) grid[i] = rng() - 0.5;
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * n, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
    const row0 = iy * n, row1 = ((iy + 1) % n) * n;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * n, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
      const jx = (ix + 1) % n;
      const a = grid[row0 + ix] + (grid[row0 + jx] - grid[row0 + ix]) * sx;
      const b = grid[row1 + ix] + (grid[row1 + jx] - grid[row1 + ix]) * sx;
      out[y * size + x] += amp * (a + (b - a) * sy);
    }
  }
}

export interface PlacedCrater { x: number; y: number; r: number; k: number }

/** The layer's craters, in metres on the tile: none closer than their written discs. Bigger sizes first. */
export function placeCraters(layer: Layer): PlacedCrater[] {
  const rng = mulberry32(layer.seed);
  const texel = layer.tile / layer.size;
  const placed: PlacedCrater[] = [];
  // two written discs never share a texel (`bakeLayer` writes two texels past the cover)
  const clear = (x: number, y: number, r: number) => placed.every((c) => {
    let dx = Math.abs(x - c.x), dy = Math.abs(y - c.y);
    if (dx > layer.tile / 2) dx = layer.tile - dx;
    if (dy > layer.tile / 2) dy = layer.tile - dy;
    return Math.hypot(dx, dy) > COVER * (r + c.r) + 4 * texel;
  });
  for (const set of layer.craters) {
    const n = Math.round(layer.tile / set.cell);
    const cell = layer.tile / n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const roll = rng(), ox = rng(), oy = rng(), u = rng(), age = rng();
        if (roll > set.density) continue;
        const x = (i + 0.2 + 0.6 * ox) * cell, y = (j + 0.2 + 0.6 * oy) * cell;
        const r = set.r0 + (set.r1 - set.r0) * u * u;
        if (clear(x, y, r)) placed.push({ x, y, r, k: 0.45 + 0.55 * age });
      }
    }
  }
  return placed;
}

/** The layer's texels, RGBA. */
export function bakeLayer(layer: Layer): Uint8Array<ArrayBuffer> {
  const { size, tile } = layer;
  const texel = tile / size;
  const rng = mulberry32(layer.seed ^ 0x5eed);
  const tone = new Float32Array(size * size);
  for (const n of layer.noise) addNoise(tone, size, n.cycles, n.amp, rng);

  const data = new Uint8Array(size * size * 4);
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = 255; data[i * 4 + 1] = 255; // (far out: outside every crater)
    data[i * 4 + 3] = byte(0.5 + tone[i]);
  }
  const wrap = (i: number) => ((i % size) + size) % size;
  for (const c of placeCraters(layer)) {
    // two texels past the cover keep the offset right while the strength fades out
    const out = COVER * c.r + 2 * texel;
    for (let ty = Math.floor((c.y - out) / texel); ty <= Math.ceil((c.y + out) / texel); ty++) {
      for (let tx = Math.floor((c.x - out) / texel); tx <= Math.ceil((c.x + out) / texel); tx++) {
        const dx = ((tx + 0.5) * texel - c.x) / c.r, dy = ((ty + 0.5) * texel - c.y) / c.r;
        const q = Math.hypot(dx, dy);
        if (q * c.r > out) continue;
        const o = (wrap(ty) * size + wrap(tx)) * 4;
        data[o] = byte(0.5 + dx / (2 * REACH));
        data[o + 1] = byte(0.5 + dy / (2 * REACH));
        data[o + 2] = q <= COVER ? byte(c.k) : 0;
      }
    }
  }
  return data;
}

function texture(layer: Layer): THREE.DataTexture {
  const t = new THREE.DataTexture(bakeLayer(layer), layer.size, layer.size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4; // the ground is seen at a slant
  t.needsUpdate = true;
  return t;
}

let made: { broad: THREE.DataTexture; fine: THREE.DataTexture } | null = null;

/** The two textures, made at the first call. */
export function groundDetail() {
  made ??= { broad: texture(BROAD), fine: texture(FINE) };
  return made;
}
