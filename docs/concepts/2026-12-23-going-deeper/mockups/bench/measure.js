// What one variant costs.
//   frameMs   draw, then read one pixel back so the chip must finish; median over small batches.
//             Includes script time and a little read-back overhead (overheadMs).
//   gpuMs     the graphics chip's own timer (EXT_disjoint_timer_query_webgl2), where the browser allows it.
//   scriptMs  time the script spends issuing the frame (mean).
//   fps       frames a second on screen, one draw per screen refresh (capped by the screen).
//   flowMs    many frames sent back to back, one read-back at the end: no wait between frames, so the
//             chip stays busy at full clock. The cost per frame of whichever is slower, script or chip.
// windows: wall-clock start and end of each phase, so the runner can look up the chip's clock speed then.
import { setShadowSize } from './variants.js';

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
const round = (v, n = 2) => (v == null ? null : Math.round(v * 10 ** n) / 10 ** n);
const px = new Uint8Array(4);

function finish(gl) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }

/** Back-to-back frames with one read-back per batch. */
function flowFrames(v, { budgetMs, minBatches }, redraw = false) {
  const gl = v.renderer.getContext();
  const batch = (k) => { const a = performance.now(); for (let i = 0; i < k; i++) { if (redraw) v.renderer.shadowMap.needsUpdate = true; v.draw(); } finish(gl); return performance.now() - a; };
  const first = Math.max(0.5, batch(4) / 4);
  const k = Math.max(4, Math.min(200, Math.round(100 / first)));
  const out = [];
  const start = performance.now();
  while (out.length < minBatches || performance.now() - start < budgetMs) out.push(batch(k) / k);
  return round(median(out));
}

function syncFrames(v, { minFrames, budgetMs, maxFrames }, redraw = false) {
  const gl = v.renderer.getContext();
  const one = () => { if (redraw) v.renderer.shadowMap.needsUpdate = true; const a = performance.now(); v.draw(); const b = performance.now(); finish(gl); return b - a; };
  // batch size from a first timed frame: phones report time in whole milliseconds
  const t = performance.now(); one();
  const first = Math.max(0.5, performance.now() - t);
  const size = Math.max(1, Math.min(10, Math.round(100 / first)));
  const batches = [];
  let script = 0, n = 0;
  const start = performance.now();
  while (n < minFrames || (performance.now() - start < budgetMs && n < maxFrames)) {
    const a = performance.now();
    for (let k = 0; k < size; k++) script += one();
    batches.push((performance.now() - a) / size);
    n += size;
  }
  return { frameMs: round(median(batches)), scriptMs: round(script / n), frames: n };
}

async function timerFrames(v, { perTick, ticks }, redraw = false) {
  const gl = v.renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext || !ticks) return null;
  gl.getParameter(ext.GPU_DISJOINT_EXT);          // clear an old flag
  const qs = [];
  for (let t = 0; t < ticks; t++) {
    await nextFrame();
    for (let k = 0; k < perTick; k++) {
      if (redraw) v.renderer.shadowMap.needsUpdate = true;
      const q = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q); v.draw(); gl.endQuery(ext.TIME_ELAPSED_EXT);
      qs.push(q);
    }
  }
  for (let i = 0; i < 600 && !qs.every((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)); i++) await sleep(16);
  const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
  const ms = qs.filter((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)).map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
  qs.forEach((q) => gl.deleteQuery(q));
  return disjoint || !ms.length ? null : round(median(ms));
}

async function screenFps(v, ms) {
  if (!ms) return null;
  const t0 = await nextFrame();
  let t = t0, n = 0;
  while (t - t0 < ms || n < 3) { v.draw(); t = await nextFrame(); n++; }
  return round((n * 1000) / (t - t0), 1);
}

/** One frame: draw calls, triangles, and how much of the picture is black. */
function counts(v, redraw = false) {
  const info = v.renderer.info;
  if (redraw) v.renderer.shadowMap.needsUpdate = true;
  info.reset();
  v.draw();
  const gl = v.renderer.getContext();
  let black = 0;                                       // read in the same task as the draw: the buffer is not kept
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
    gl.readPixels(Math.floor(gl.drawingBufferWidth * (i + 0.5) / 5), Math.floor(gl.drawingBufferHeight * (j + 0.5) / 5), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (px[0] + px[1] + px[2] < 10) black++;
  }
  const unlinked = (info.programs ?? []).filter((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).length;
  return { calls: info.render.calls, triangles: info.render.triangles, black: black / 25, programs: info.programs?.length ?? 0, unlinked, glError: gl.getError() };
}

/** Rough size in bytes of the screen buffers this variant holds, over and above the screen itself. */
export function buffers(v) {
  const size = { x: v.renderer.domElement.width, y: v.renderer.domElement.height };
  const aa = v.renderer.getContext().getContextAttributes().antialias;
  const screen = size.x * size.y * (aa ? 36 : 8);              // 4 x (colour + depth) + the resolved colour
  let shadow = 0, post = 0, sky = 0;
  const map = v.light?.shadow.map;
  if (map) shadow = map.width * map.height * 8;                // colour + depth
  const seen = new Set();
  const target = (t) => {
    if (!t?.isWebGLRenderTarget || seen.has(t)) return;
    seen.add(t);
    const colour = t.texture.type === 1016 /* half float */ ? 8 : 4;
    post += t.width * t.height * Math.max(1, t.samples) * (colour + (t.depthBuffer || t.depthTexture ? 4 : 0));
  };
  if (v.comp) for (const o of [v.comp, ...v.comp.passes]) for (const x of Object.values(o)) Array.isArray(x) ? x.forEach(target) : target(x);
  const env = v.def.look === 'vacuum' ? v.scene.environment?.image : null;
  if (env) sky = env.width * env.height * 8;
  const MB = (b) => round(b / 1048576, 1);
  return { width: size.x, height: size.y, screenMB: MB(screen), shadowMB: MB(shadow), postMB: MB(post), skyMB: MB(sky), extraMB: MB(shadow + post + sky) };
}

/** Enough draws per screen refresh to hand the chip about 12 ms of work, so its clock stays up. */
function busyTimer({ perTick, ticks, busyMs }, frameMs) {
  if (!busyMs || !frameMs) return { perTick, ticks };
  return { perTick: Math.max(perTick, Math.min(60, Math.round(busyMs / frameMs))), ticks };
}

export async function measure(v, o) {
  // warm up: compile the shaders, upload the meshes
  for (let i = 0; i < o.warm; i++) { v.draw(); finish(v.renderer.getContext()); await nextFrame(); }
  const windows = {};
  const timed = async (name, fn) => { const a = Date.now(); const r = await fn(); windows[name] = [a, Date.now()]; return r; };
  const out = { ...counts(v), windows };
  // bring the chip up to speed before timing anything, so a light frame is not timed on a slow clock
  if (o.warmMs) await timed('warm', () => flowFrames(v, { budgetMs: o.warmMs, minBatches: 1 }));
  if (o.flow) out.flowMs = await timed('flow', () => flowFrames(v, o.flow));
  Object.assign(out, await timed('sync', () => syncFrames(v, o.sync)));
  out.gpuMs = await timed('timer', () => timerFrames(v, busyTimer(o.timer, out.flowMs)));
  out.fps = await screenFps(v, o.fpsMs);
  out.buffers = buffers(v);
  if (v.light) {
    out.redraw = {};
    const mocked = v.light.shadow.mapSize.x;
    for (const size of o.shadowSizes) {
      setShadowSize(v, size);
      v.draw(); finish(v.renderer.getContext());
      if (o.warmMs) flowFrames(v, { budgetMs: o.warmMs / 3, minBatches: 1 }, true);
      // the plain frame and the redraw frame one after the other, so both see the same clock
      const plain = await timed(`plain${size}`, () => ({ flowMs: o.flow ? flowFrames(v, o.flow) : null, frameMs: syncFrames(v, o.redraw).frameMs }));
      const flowMs = await timed(`redrawFlow${size}`, () => (o.flow ? flowFrames(v, o.flow, true) : null));
      const s = await timed(`redrawSync${size}`, () => syncFrames(v, o.redraw, true));
      const { calls, triangles } = counts(v, true);
      const gpuMs = await timed(`redrawTimer${size}`, () => timerFrames(v, busyTimer(o.redrawTimer, flowMs), true));
      const plainGpuMs = await timed(`plainTimer${size}`, () => timerFrames(v, busyTimer(o.redrawTimer, plain.flowMs)));
      out.redraw[size] = { calls, triangles, frameMs: s.frameMs, flowMs, gpuMs, plainFrameMs: plain.frameMs, plainFlowMs: plain.flowMs, plainGpuMs, shadowMB: buffers(v).shadowMB };
    }
    setShadowSize(v, mocked);
    v.draw();
  }
  return out;
}

/** The cost of the measuring itself: clear the screen and read a pixel. */
export function overhead(renderer) {
  const gl = renderer.getContext();
  renderer.clear(); finish(gl);                        // let earlier work drain first
  const t = performance.now();
  for (let i = 0; i < 20; i++) { renderer.clear(); finish(gl); }
  return round((performance.now() - t) / 20);
}
