// A walk-around view of the mocked looks, for choosing one on a desktop. Not game code.
// The real game builds the speed test's base and is then held still; each look swaps its
// materials in (../bench/variants.js), and this page moves the camera and redraws on demand.
import * as THREE from 'three';
import { buildScene, cameraFor, view, frames, sleep } from '../bench/scene.js';
import { loadAddons, freezeGame, findScene, makeVariant } from '../bench/variants.js';

const PAGE = location.pathname;
const SITES = { southpole: 'South pole', mare: 'Mare', lavatube: 'Lava tube' };
const asked = new URLSearchParams(location.search).get('site');
const SITE = SITES[asked] ? asked : 'southpole';

const LOOKS = [
  { id: 'today', name: "Today's game", variant: 'today' },
  { id: 'richcel', name: 'Rich Cel', variant: 'richcel' },
  { id: 'mid', name: 'Middle', variant: 'richcel-low' },
  { id: 'lite', name: 'Vacuum Lite', variant: 'lite' },
  { id: 'glow', name: 'Lite + glow', variant: 'lite' },
  { id: 'full', name: 'Full Vacuum', variant: 'vacuum' },
];
const vacuum = (id) => id === 'lite' || id === 'glow' || id === 'full';

/* Nothing done here may touch a saved game or settings on this address. */
{
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...v) { return open.call(this, 'viewer-' + name, ...v); };
  for (const k of ['getItem', 'setItem', 'removeItem']) {
    const f = Storage.prototype[k];
    Storage.prototype[k] = function (key, ...a) { return String(key).startsWith('mbb') ? null : f.call(this, key, ...a); };
  }
}

// Rich Cel is the chosen look (see ../../decisions.md); the others stay for comparison.
const state = { look: 'richcel', night: false, pitLight: false };
const orbit = { x: 0, z: 0, d: 265, pitch: 32, az: 0 };
const pitLift = { value: new THREE.Vector3(0.085, 0.085, 0.1) };
let world = null, live = null, busy = true, queued = false;

const $ = (id) => document.getElementById(id);
const say = (text) => { $('status').textContent = text; $('status').hidden = !text; };
const ratio = () => Math.min(window.devicePixelRatio, 1.5);

function placeCamera() {
  const { cam } = world;
  const p = (orbit.pitch * Math.PI) / 180;
  cam.position.set(orbit.x + Math.cos(orbit.az) * Math.cos(p) * orbit.d, Math.sin(p) * orbit.d, orbit.z + Math.sin(orbit.az) * Math.cos(p) * orbit.d);
  cam.lookAt(orbit.x, 0, orbit.z);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

function redraw() {
  if (queued || busy || !live) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (busy || !live) return;
    placeCamera();
    live.draw();
  });
}

/** Lite's glow without the soft shading: the scene, bloom, then the tone curve. */
function glowChain(v) {
  const { addons } = world;
  const r = v.renderer, k = ratio();
  const target = new THREE.WebGLRenderTarget(innerWidth * k, innerHeight * k, { type: THREE.HalfFloatType, samples: 4 });
  const comp = new addons.EffectComposer(r, target);
  comp.setPixelRatio(k);
  comp.setSize(innerWidth, innerHeight);
  comp.addPass(new addons.RenderPass(v.scene, v.cam));
  comp.addPass(new addons.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.35, 1.05));
  comp.addPass(new addons.OutputPass());
  return comp;
}

/** The pit's bounce light becomes a uniform, so it can be turned up without recompiling. */
function patchPit(scene) {
  const done = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.__om?.name !== 'cel-terrain' || done.has(o.material)) return;
    const m = o.material, before = m.onBeforeCompile, key = m.customProgramCacheKey();
    done.add(m);
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r);
      const find = 'diffuseColor.rgb * vec3(0.085, 0.085, 0.10) * pitCut';
      if (!sh.fragmentShader.includes(find)) throw new Error('pit light line changed');
      sh.uniforms.uPitLift = pitLift;
      sh.fragmentShader = 'uniform vec3 uPitLift;\n' + sh.fragmentShader.replace(find, 'diffuseColor.rgb * uPitLift * pitCut');
    };
    m.customProgramCacheKey = () => key + ':lift';
    m.needsUpdate = true;
  });
}

/** Night was never designed for this look: sun off, a dim blue light from the Earth, lamps on. */
function setLights() {
  const { scene } = world;
  const sun = scene.children.find((o) => o.isDirectionalLight && o.castShadow && o.visible);
  const sky = scene.children.find((o) => o.isHemisphereLight && o.visible);
  const night = state.night && vacuum(state.look);
  if (sun) {
    sun.userData.day ??= { i: sun.intensity, c: sun.color.getHex() };
    sun.intensity = night ? 1.5 : sun.userData.day.i;
    sun.color.setHex(night ? 0x93abe0 : sun.userData.day.c);
  }
  if (sky) { sky.userData.day ??= sky.intensity; sky.intensity = night ? 1.3 : sky.userData.day; }
  scene.environmentIntensity = night ? 0.6 : 1;
  if (state.pitLight) pitLift.value.set(0.62, 0.62, 0.7); else pitLift.value.set(0.085, 0.085, 0.1);
  if (night) pitLift.value.multiplyScalar(0.4);
}

async function setLook(id) {
  busy = true;
  state.look = id;
  buttons();
  say('Drawing ' + LOOKS.find((l) => l.id === id).name);
  await sleep(30);
  // the looks aim their sun from where the camera stands: stand in one place while they set up
  const mine = { ...orbit };
  Object.assign(orbit, preset('wide'));
  placeCamera();
  live?.glow?.dispose();
  const v = await makeVariant(LOOKS.find((l) => l.id === id).variant, { ...world, ratio: ratio() });
  const glow = id === 'glow' ? glowChain(v) : null;
  if (vacuum(id)) patchPit(world.scene);
  setLights();
  live = { v, glow, draw: glow ? () => glow.render() : v.draw };
  Object.assign(orbit, mine);
  busy = false;
  say('');
  redraw();
}

function preset(name) {
  const az = world.az0;
  if (name === 'pit') {
    const big = world.info.pits.reduce((a, b) => (b.t > a.t ? b : a));
    return { x: big.cx, z: big.cz, d: Math.max(90, big.R * 4.4), pitch: 46, az };
  }
  const c = cameraFor(name === 'close' ? 'near' : 'far', world.info);
  return { x: c.x, z: c.z, d: c.d, pitch: c.pitch, az };
}

function buttons() {
  for (const b of document.querySelectorAll('[data-look]')) b.classList.toggle('on', b.dataset.look === state.look);
  $('night').classList.toggle('on', state.night);
  $('pitlight').classList.toggle('on', state.pitLight);
  $('night').disabled = $('pitlight').disabled = !vacuum(state.look);
}

function toggle(what) {
  if (!vacuum(state.look) || busy) return;
  state[what] = !state[what];
  setLights();
  buttons();
  redraw();
}

function controls() {
  const bar = $('bar');
  bar.innerHTML = LOOKS.map((l, i) => `<button data-look="${l.id}">${i + 1} ${l.name}</button>`).join('')
    + '<i></i><button id="night">N Night</button><button id="pitlight">P Light the pit</button>'
    + '<i></i><button data-view="wide">Wide</button><button data-view="close">Close</button><button data-view="pit">Pit</button>'
    + '<i></i>' + Object.entries(SITES).map(([id, n]) => `<button data-site="${id}"${id === SITE ? ' class="on"' : ''}>${n}</button>`).join('');
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.site) { location.href = PAGE + '?site=' + b.dataset.site; return; }
    if (busy) return;
    if (b.dataset.look) setLook(b.dataset.look);
    else if (b.dataset.view) { Object.assign(orbit, preset(b.dataset.view)); redraw(); }
    else toggle(b.id === 'night' ? 'night' : 'pitLight');
  });
  addEventListener('keydown', (e) => {
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey || e.altKey || busy) return;
    const n = Number(e.key);
    if (n >= 1 && n <= LOOKS.length) setLook(LOOKS[n - 1].id);
    else if (e.key === 'n') toggle('night');
    else if (e.key === 'p') toggle('pitLight');
  }, true);

  let drag = null;
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('#bar')) return;
    drag = { x: e.clientX, y: e.clientY, turn: e.button === 2 || e.shiftKey };
  }, true);
  addEventListener('pointerup', () => { drag = null; }, true);
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.turn) {
      orbit.az += dx * 0.006;
      orbit.pitch = Math.min(75, Math.max(14, orbit.pitch + dy * 0.2));
    } else {
      const k = orbit.d / innerHeight * 0.9;
      const fx = -Math.cos(orbit.az), fz = -Math.sin(orbit.az);      // away from the camera
      orbit.x += (-dx * -fz + dy * fx) * k;
      orbit.z += (-dx * fx + dy * fz) * k;
    }
    redraw();
  }, true);
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    orbit.d = Math.min(600, Math.max(35, orbit.d * Math.exp(e.deltaY * 0.001)));
    redraw();
  }, { capture: true, passive: false });
  addEventListener('resize', () => {
    if (!live || busy) return;
    live.v.renderer.setSize(innerWidth, innerHeight);
    live.v.comp?.setSize(innerWidth, innerHeight);
    live.glow?.setSize(innerWidth, innerHeight);
    redraw();
  });
}

async function start() {
  say('Loading the game');
  history.replaceState(null, '', PAGE + `?debug&nolock&seed=42&site=${SITE}&exp=robotic&touch=0`);
  await import(/* @vite-ignore */ '/src/main.ts');
  for (let i = 0; !(window.__game && window.__game.getState()); i++) {
    if (i > 600) throw new Error('the game did not start');
    await sleep(100);
  }
  (await import(/* @vite-ignore */ '/src/audio/sfx.ts')).sfx.setMuted(true);
  say('Building the base and digging the pit');
  await sleep(50);
  const info = await buildScene();
  const addons = await loadAddons();
  view(cameraFor('far', info));
  await frames(140);
  await sleep(1500);
  const { scene, cam } = await findScene();
  const hide = document.createElement('style');
  hide.textContent = '#ui-root, #world { visibility: hidden !important; }';
  document.head.appendChild(hide);
  const az0 = window.__game.getCamera().azimuth;
  await freezeGame();
  world = { info, addons, scene, cam, az0 };
  Object.assign(orbit, preset('wide'));
  controls();
  await setLook(state.look);
  window.__viewer = {
    look: setLook,
    set: (o) => { Object.assign(state, o); setLights(); buttons(); redraw(); },
    view: (name) => { Object.assign(orbit, preset(name)); redraw(); },
    bare: (on) => { $('bar').hidden = on; },
  };
}

start().catch((e) => { say('It failed: ' + String(e?.message ?? e)); console.error(e); });
