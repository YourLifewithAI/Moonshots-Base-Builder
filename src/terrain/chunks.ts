/** Terrain render meshes: 8×8 chunks over the shared heightfield (shared edge
 *  samples → no cracks). The grid samples are the surface hf.sample
 *  describes; each triangle gets its own vertices and a face normal —
 *  faceted Lambert with no derivative shading — coloured by the cel ground
 *  (terrain/celGround.ts: site tint, relief, craters, deposits). Rebuilt
 *  per-chunk when a building pad flattens the field.
 *
 *  Pits (docs/17 §11.6): a carve marks its box; the chunks it overlaps join a
 *  queue, rebuilt at most one a frame and two a second of frame time. The
 *  cut's benches, contours, ramp and heap (docs/19 S2b; terrain/pitLook.ts
 *  decorate) are baked into the same vertex buffers the terrain material
 *  reads — no shader change, no draw call. */
import * as THREE from 'three';
import { CELL_M, CHUNKS, CHUNK_CELLS, MAP_CELLS, MAP_M } from '../data/balance';
import { mulberry32 } from '../core/rng';
import { materials } from '../world/materials';
import type { Heightfield } from './heightfield';
import { celGround, facet } from './celGround';
import { decorate, onGrid } from './pitLook';

/** the pits' rebuild queue: seconds between rebuilds (two a second) */
const REBUILD_GAP_S = 0.5;

export class TerrainChunks {
  readonly group = new THREE.Group();
  private meshes: THREE.Mesh[] = [];
  /** chunks the pits changed, waiting to be rebuilt (in the order marked) */
  private queued = new Uint8Array(CHUNKS * CHUNKS);
  private queue: number[] = [];
  /** frame time pumped so far, and when the queue last rebuilt */
  private clock = 0;
  private lastRebuild = -Infinity;
  /** probes: queue rebuilds done */
  private rebuilds = 0;
  private rebuildLog: number[] = [];

  constructor(private hf: Heightfield) {
    for (let cz = 0; cz < CHUNKS; cz++) {
      for (let cx = 0; cx < CHUNKS; cx++) {
        const mesh = new THREE.Mesh(this.buildGeometry(cx, cz), materials.get('terrain'));
        mesh.matrixAutoUpdate = false;
        this.meshes.push(mesh);
        this.group.add(mesh);
      }
    }
  }

  private buildGeometry(cx: number, cz: number): THREE.BufferGeometry {
    const n = CHUNK_CELLS + 1;
    const pos = new Float32Array(n * n * 3);
    const col = new Float32Array(n * n * 3);
    const nrm = new Float32Array(n * n * 3);
    const bare = new Float32Array(n * n);
    const gx0 = cx * CHUNK_CELLS;
    const gz0 = cz * CHUNK_CELLS;
    const ground = celGround(this.hf);
    let p = 0;
    for (let iz = 0; iz < n; iz++) {
      for (let ix = 0; ix < n; ix++) {
        const gx = gx0 + ix, gz = gz0 + iz;
        const x = gx * CELL_M - MAP_M / 2;
        const z = gz * CELL_M - MAP_M / 2;
        const y = this.hf.sampleGrid(gx, gz);
        pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
        this.hf.gridNormal(gx, gz, nrm, p);
        ground.color(x, z, y, nrm[p + 1], col, p);
        // levelled ground (a pad, graded spoil) wears no craters or grain
        bare[p / 3] = this.hf.padMask[gz * (MAP_CELLS + 1) + gx];
        p += 3;
      }
    }
    const idx: number[] = [];
    for (let iz = 0; iz < n - 1; iz++) {
      for (let ix = 0; ix < n - 1; ix++) {
        const a = iz * n + ix, b = a + 1, c = a + n, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aBare', new THREE.BufferAttribute(bare, 1));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    // the pits' look, baked into the chunk (a hook: terrain/pitLook.ts decorate)
    return decorate(facet(geo), cx, cz, this.hf);
  }

  /** Rebuild the (≤4) chunks covering a cell rect after a flatten. */
  rebuildAround(gx0: number, gz0: number, gx1: number, gz1: number) {
    const cx0 = Math.max(0, Math.floor((gx0 - 3) / CHUNK_CELLS));
    const cz0 = Math.max(0, Math.floor((gz0 - 3) / CHUNK_CELLS));
    const cx1 = Math.min(CHUNKS - 1, Math.floor((gx1 + 3) / CHUNK_CELLS));
    const cz1 = Math.min(CHUNKS - 1, Math.floor((gz1 + 3) / CHUNK_CELLS));
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const i = cz * CHUNKS + cx;
        this.meshes[i].geometry.dispose();
        this.meshes[i].geometry = this.buildGeometry(cx, cz);
      }
    }
  }

  /** The pits changed cells [gx0..gx1] × [gz0..gz1]: queue the chunks they touch
   *  (normals reach a sample past the change, so the same margin as a flatten). */
  markDirty(gx0: number, gz0: number, gx1: number, gz1: number) {
    const cx0 = Math.max(0, Math.floor((gx0 - 3) / CHUNK_CELLS));
    const cz0 = Math.max(0, Math.floor((gz0 - 3) / CHUNK_CELLS));
    const cx1 = Math.min(CHUNKS - 1, Math.floor((gx1 + 3) / CHUNK_CELLS));
    const cz1 = Math.min(CHUNKS - 1, Math.floor((gz1 + 3) / CHUNK_CELLS));
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const i = cz * CHUNKS + cx;
        if (this.queued[i]) continue;
        this.queued[i] = 1;
        this.queue.push(i);
      }
    }
  }

  /** Per frame: at most one queued chunk, and at most two a second of frame
   *  time. */
  pump(dt: number) {
    this.clock += dt;
    if (this.queue.length && this.clock - this.lastRebuild >= REBUILD_GAP_S - 1e-9) {
      const i = this.queue.shift()!;
      this.queued[i] = 0;
      const cx = i % CHUNKS, cz = (i - cx) / CHUNKS;
      this.meshes[i].geometry.dispose();
      this.meshes[i].geometry = this.buildGeometry(cx, cz);
      this.lastRebuild = this.clock;
      this.rebuilds++;
      this.rebuildLog.push(this.clock);
      if (this.rebuildLog.length > 64) this.rebuildLog.shift();
    }
  }

  /** Sim time the visuals never showed (a debug advance): every queued chunk
   *  rebuilt now, once each. */
  flushQueue() {
    if (!this.queue.length) return;
    for (const i of this.queue) {
      this.queued[i] = 0;
      const cx = i % CHUNKS, cz = (i - cx) / CHUNKS;
      this.meshes[i].geometry.dispose();
      this.meshes[i].geometry = this.buildGeometry(cx, cz);
      this.rebuilds++;
    }
    this.queue.length = 0;
  }

  /** A load: every chunk rebuilt at once, the queue cleared. */
  clearQueue() {
    for (const i of this.queue) this.queued[i] = 0;
    this.queue.length = 0;
  }

  /** The pits' queue (tests, probes): chunks waiting, rebuilds done and when (frame clock). */
  queueInfo() {
    return {
      queued: this.queue.length, rebuilds: this.rebuilds, clock: this.clock,
      log: [...this.rebuildLog],
    };
  }

  /** Material class of the terrain meshes (safe-mode checks, probes). */
  get materialType(): string { return (this.meshes[0].material as THREE.Material).type; }

  /** The mesh's vertex colour at the grid corner nearest (x, z) (tests). */
  colorAt(x: number, z: number): [number, number, number] | null {
    const v = this.cornerAt(x, z, 'color');
    return v && [v[0].getX(v[1]), v[0].getY(v[1]), v[0].getZ(v[1])];
  }

  /** Every colour the ground's triangles wear at the grid corner nearest (x, z), ink aside (tests). */
  colorsAt(x: number, z: number): [number, number, number][] {
    const gx = Math.round((x + MAP_M / 2) / CELL_M), gz = Math.round((z + MAP_M / 2) / CELL_M);
    const wx = gx * CELL_M - MAP_M / 2, wz = gz * CELL_M - MAP_M / 2;
    const out: [number, number, number][] = [];
    const at = (g: number) => Math.max(0, Math.min(CHUNKS - 1, Math.floor(g / CHUNK_CELLS)));
    // the chunks holding a cell that touches the corner
    const near = new Set([gx - 1, gx].flatMap((ix) => [gz - 1, gz].map((iz) => at(iz) * CHUNKS + at(ix))));
    for (const { geometry } of [...near].map((i) => this.meshes[i])) {
      const pos = geometry.getAttribute('position'), col = geometry.getAttribute('color');
      const n = geometry.userData.decalFrom ?? pos.count;
      for (let i = 0; i < n; i++) {
        if (Math.abs(pos.getX(i) - wx) < 0.01 && Math.abs(pos.getZ(i) - wz) < 0.01) out.push([col.getX(i), col.getY(i), col.getZ(i)]);
      }
    }
    return out;
  }

  /** 1: no craters or grain at the grid corner nearest (x, z); 0: they are drawn there (tests). */
  bareAt(x: number, z: number): number | null {
    const v = this.cornerAt(x, z, 'aBare');
    return v && v[0].getX(v[1]);
  }

  /** The named vertex attribute of that corner's chunk and the first vertex standing on the corner. */
  private cornerAt(x: number, z: number, name: string): [THREE.BufferAttribute, number] | null {
    const gx = Math.round((x + MAP_M / 2) / CELL_M), gz = Math.round((z + MAP_M / 2) / CELL_M);
    const cx = Math.min(CHUNKS - 1, Math.floor(gx / CHUNK_CELLS)), cz = Math.min(CHUNKS - 1, Math.floor(gz / CHUNK_CELLS));
    const geo = this.meshes[cz * CHUNKS + cx]?.geometry;
    const attr = geo?.getAttribute(name) as THREE.BufferAttribute | undefined;
    const pos = geo?.getAttribute('position');
    if (!attr || !pos) return null;
    const wx = gx * CELL_M - MAP_M / 2, wz = gz * CELL_M - MAP_M / 2;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getX(i) - wx) < 0.01 && Math.abs(pos.getZ(i) - wz) < 0.01) return [attr, i];
    }
    return null;
  }

  /** How far the drawn ground departs from hf.sample, which buildings,
   *  and rovers stand on: the largest vertex offset from its grid
   *  sample (read back from the meshes), and the largest and mean gap of the
   *  triangulated surface from the bilinear sample over `n` seeded points
   *  (tests, probes). */
  surfaceError(n = 4000) {
    let vertex = 0;
    for (let i = 0; i < this.meshes.length; i++) {
      const geo = this.meshes[i].geometry;
      const pos = geo.getAttribute('position');
      // the pit's ink and arrow (last), and the corners it cut a triangle at, are not grid samples
      const ground = (geo.userData.decalFrom as number | undefined) ?? pos.count;
      for (let k = 0; k < ground; k += 7) {
        if (!onGrid(pos.getX(k), pos.getZ(k))) continue;
        const gx = Math.round((pos.getX(k) + MAP_M / 2) / CELL_M), gz = Math.round((pos.getZ(k) + MAP_M / 2) / CELL_M);
        vertex = Math.max(vertex, Math.abs(pos.getY(k) - this.hf.sampleGrid(gx, gz)));
      }
    }
    const rng = mulberry32(0x5e7f);
    let max = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const x = (rng() - 0.5) * (MAP_M - 8), z = (rng() - 0.5) * (MAP_M - 8);
      const e = Math.abs(this.surfaceAt(x, z) - this.hf.sample(x, z));
      max = Math.max(max, e);
      sum += e;
    }
    return { vertex, max, mean: sum / n };
  }

  /** Height of the drawn surface at (x, z): each cell's two triangles
   *  (a c b, b c d — split on the b–c diagonal), as buildGeometry lays them. */
  surfaceAt(x: number, z: number): number {
    const fx = (x + MAP_M / 2) / CELL_M, fz = (z + MAP_M / 2) / CELL_M;
    const gx = Math.min(Math.floor(fx), 255), gz = Math.min(Math.floor(fz), 255);
    const tx = fx - gx, tz = fz - gz;
    const a = this.hf.sampleGrid(gx, gz), b = this.hf.sampleGrid(gx + 1, gz);
    const c = this.hf.sampleGrid(gx, gz + 1), d = this.hf.sampleGrid(gx + 1, gz + 1);
    return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  }

  /** Triangles, vertices, and whether the surface is faceted (probes). */
  info() {
    let triangles = 0, vertices = 0, bare = 0, unmarked = 0;
    for (const m of this.meshes) {
      const g = m.geometry;
      vertices += g.getAttribute('position').count;
      const mark = g.getAttribute('aBare');
      if (!mark) unmarked++;
      else for (let i = 0; i < mark.count; i++) if (mark.getX(i) > 0.5) bare++;
      triangles += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    }
    const mat = this.meshes[0].material as THREE.MeshLambertMaterial;
    return {
      material: mat.type, vertexColors: mat.vertexColors, faceted: !this.meshes[0].geometry.index,
      chunks: this.meshes.length, triangles, vertices,
      /** vertices that wear no craters or grain (cut rock, spoil, ink), and chunks that say nothing either way */
      bare, unmarked,
    };
  }
}
