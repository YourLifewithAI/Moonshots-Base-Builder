// The six variants, set up once and then drawn frame after frame.
// The looks themselves come from ../looks.js, unchanged: we call its render() to swap the
// materials in, then keep the renderer (and the post chain) it made and draw again and again.
import * as THREE from 'three';
import * as looks from '../looks.js';
import { frames } from './scene.js';

export const VARIANTS = [
  { id: 'today', name: "Today's game", short: 'Today', look: null },
  { id: 'richcel-flat', name: 'Rich Cel, no sun shadows', short: 'Rich Cel flat', look: 'richCelFlat' },
  { id: 'richcel', name: 'Rich Cel with sun shadows', short: 'Rich Cel + shadows', look: 'richCel' },
  { id: 'vacuum', name: 'Hard Vacuum (as mocked)', short: 'Hard Vacuum', look: 'vacuum' },
  { id: 'lite', name: 'Hard Vacuum Lite', short: 'Vacuum Lite', look: 'vacuum' },
  { id: 'lite-flat', name: 'Lite, no sun shadows', short: 'Lite flat', look: 'vacuum' },
];

/** Looks the walk-around viewer offers that the speed test did not measure. */
export const EXTRA = [
  { id: 'richcel-low', name: 'Rich Cel, low sun', short: 'Rich Cel low sun', look: 'richCelLow' },
];

export async function loadAddons() {
  const pp = '/node_modules/three/examples/jsm/postprocessing/';
  const A = {};
  for (const n of ['EffectComposer', 'RenderPass', 'GTAOPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass']) {
    A[n] = (await import(/* @vite-ignore */ pp + n + '.js'))[n];
  }
  return A;
}

/* ── stopping the game's own frame loop, so only our frames load the chip ── */
let held = null;
const raf = window.requestAnimationFrame.bind(window);

export async function freezeGame() {
  if (held) return;
  const mine = (held = []);
  const orig = window.requestAnimationFrame;
  window.requestAnimationFrame = (cb) => { mine.push(cb); return 0; };
  // the game's pending frame fires once, asks for the next one, and is held there
  await new Promise((r) => raf(() => raf(r)));
  window.requestAnimationFrame = orig;
}

export function thawGame() {
  if (!held) return;
  const list = held; held = null;
  for (const cb of list) raf(cb);
}

/** The live game scene and camera (looks.js finds them the same way). Call while the game still draws. */
export async function findScene() {
  looks.grab(THREE);
  await frames(6);
  const scene = window.__scene, cam = window.__cam;
  if (!scene?.isScene || !cam?.isPerspectiveCamera) throw new Error('game scene not found');
  return { scene, cam };
}

/** looks.js asks for preserveDrawingBuffer (for one still picture); the game does not. */
class BenchRenderer extends THREE.WebGLRenderer {
  constructor(o) { super({ ...o, preserveDrawingBuffer: false, powerPreference: 'high-performance', stencil: false }); }
}

let live = null;

/** Put the game's materials back and free the renderer of the last variant. */
export function dropVariant(scene, cam) {
  window.__scene = scene; window.__cam = cam;
  const r = window.__lookR;
  if (live?.comp) disposeComposer(live.comp);
  looks.restore();
  r?.forceContextLoss?.();
  live = null;
}

function disposeComposer(comp) {
  for (const p of comp.passes) p.dispose?.();
  comp.dispose();
}

/** Cheap stand-ins for the occlusion pass: the game's own soft footprints and blob shadows
 *  come back under things, and the foot of everything standing on the ground is darkened. */
function liteDarkening(scene) {
  scene.traverse((o) => {
    const m = o.userData.__om;
    if (!o.isMesh || !m) return;
    if (m.isMeshBasicMaterial && m.transparent && m.color.getHex() === 0 && o.userData.__ov) {
      o.visible = true;
      // the building footprints (opacity 0.3 in the game) read weak under a hard sun
      if (m.vertexColors && !m.alphaMap) { const c = m.clone(); c.opacity = 0.6; o.material = c; } else o.material = m;
      return;
    }
    if (m.name !== 'cel-building' || !o.material.isMeshStandardMaterial) return;
    o.geometry.computeBoundingBox();
    if (o.geometry.boundingBox.min.y < -0.6) return;                 // hinged parts (wings, dishes) have their own origin
    const mat = o.material, before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      before.call(mat, sh, r);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vFoot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFoot = position.y;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFoot;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, 2.4, vFoot));');
    };
    mat.customProgramCacheKey = () => 'glow-foot';
    mat.needsUpdate = true;
  });
}

const cut = (src, find, repl, times = 1) => {
  const parts = src.split(find);
  if (parts.length - 1 !== times) throw new Error(`detail patch: expected ${times} of "${find}", found ${parts.length - 1}`);
  return parts.join(repl);
};

/** Take the per-pixel crater and grain maths out of the ground shader, as if it had been
 *  baked into a texture (a real build would still pay a texture read or two). */
function stripDetail(scene, look) {
  const done = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.__om?.name !== 'cel-terrain' || done.has(o.material)) return;
    const m = o.material;
    done.add(m);
    if (look === 'vacuum') {
      const before = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (sh, r) => {
        before.call(m, sh, r);
        let f = sh.fragmentShader;
        for (const [re, n] of [[/craters\(vW\.xz, 26\.0, [\d.]+\)/g, 2], [/craters\(vW\.xz\+41\.0, 9\.0, [\d.]+\)/g, 2]]) {
          if ((f.match(re) || []).length !== n) throw new Error('detail patch: crater calls changed');
          f = f.replace(re, 'vec3(0.0)');
        }
        f = cut(f, 'vnoise(vW.xz*0.9) - 0.5', '0.0');
        f = cut(f, 'vnoise(vW.xz*0.035) - 0.5', '0.0');
        f = cut(f, '(vec2(vnoise(vW.xz*0.7), vnoise(vW.xz*0.7+31.0))-0.5)', 'vec2(0.0)');
        sh.fragmentShader = f;
      };
      m.customProgramCacheKey = () => key + ':nodetail';
    } else {
      let f = m.fragmentShader;
      f = cut(f, 'celCraters(p, 34.0, 0.50, 3.6, 9.0, px, cr);', '');
      f = cut(f, 'celCraters(p + 19.0, 14.0, 0.46, 1.4, 3.2, px, cr);', '');
      f = cut(f, 'celCraters(p + 7.0, 5.5, 0.32, 0.45, 1.0, px, cr);', '');
      f = cut(f, 'float broad = vnoise(p * 0.030 + 3.1) - 0.5, mid = vnoise(p * 0.13 + 11.7) - 0.5;', 'float broad = 0.0, mid = 0.0;');
      f = cut(f, 'float grain = (vnoise(p * 0.85) - 0.5) * 0.6 + (vnoise(p * 2.3 + 5.0) - 0.5) * 0.55;', 'float grain = 0.0;');
      m.fragmentShader = f;
      const key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + ':nodetail';
    }
    m.needsUpdate = true;
  });
  if (!done.size) throw new Error('detail patch: no ground found');
}

/** Set a variant up. Returns { draw, renderer, comp, light, scene, cam, def }. */
export async function makeVariant(id, { scene, cam, info, addons, ratio, detail = true }) {
  const def = [...VARIANTS, ...EXTRA].find((v) => v.id === id);
  if (!def) throw new Error('no variant ' + id);
  dropVariant(scene, cam);
  let comp = null, renderer;

  if (!def.look) {
    // today: the game's own materials in a renderer set up like world/renderer.ts
    renderer = new BenchRenderer({ antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.id = 'look-canvas';
    renderer.domElement.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9999';
    document.body.appendChild(renderer.domElement);
    window.__lookR = renderer;
  } else {
    // keep hold of the post chain looks.js builds
    const A = { ...addons, EffectComposer: class extends addons.EffectComposer { constructor(...a) { super(...a); comp = this; } } };
    await looks.render({ ...THREE, WebGLRenderer: BenchRenderer }, {
      look: def.look, pits: info.pits, target: info.target, slab: info.slab, night: false, focus: 0.5, addons: A,
    });
    renderer = window.__lookR;
    window.__scene = scene; window.__cam = cam;                       // the sky bake and post passes move these
  }

  // one pixel ratio for every variant (the game's: the screen's, held to 1.5)
  renderer.setPixelRatio(ratio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (comp) { comp.setPixelRatio(ratio); comp.setSize(window.innerWidth, window.innerHeight); }

  if (id.startsWith('lite')) {
    disposeComposer(comp); comp = null;                               // no post chain: straight to the screen
    renderer.setRenderTarget(null);
    liteDarkening(scene);
  }
  if (id === 'lite-flat') {
    renderer.shadowMap.enabled = false;
    scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  }
  if (!detail && def.look) stripDetail(scene, def.look);

  const light = renderer.shadowMap.enabled ? scene.children.find((o) => o.isDirectionalLight && o.castShadow && o.visible) ?? null : null;
  if (light) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }   // drawn once, then kept
  renderer.info.autoReset = false;
  const draw = comp ? () => comp.render() : () => renderer.render(scene, cam);
  live = { def, draw, renderer, comp, light, scene, cam };
  return live;
}

/** Change the shadow map's size; it is drawn again on the next frame. */
export function setShadowSize(v, size) {
  v.light.shadow.mapSize.set(size, size);
  v.light.shadow.map?.dispose();
  v.light.shadow.map = null;
  v.renderer.shadowMap.needsUpdate = true;
}
