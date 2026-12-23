// The speed test page: builds the scene in the real game, then draws each variant many times.
// bench.mjs drives window.__bench; a person presses the button.
import { buildScene, cameraFor, view, frames, sleep } from './scene.js';
import { VARIANTS, loadAddons, freezeGame, thawGame, findScene, makeVariant, dropVariant } from './variants.js';
import { measure, overhead } from './measure.js';

const PAGE = location.pathname;
const RESULTS = 'bench-results', RUNNING = 'bench-running';
const $ = (id) => document.getElementById(id);

/* Nothing the test does may touch a saved game or settings on this address. */
function isolateStorage() {
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...v) { return open.call(this, 'bench-' + name, ...v); };
  for (const k of ['getItem', 'setItem', 'removeItem']) {
    const f = Storage.prototype[k];
    Storage.prototype[k] = function (key, ...a) { return String(key).startsWith('mbb') ? null : f.call(this, key, ...a); };
  }
}

const PRESETS = {
  phone: { warm: 3, zooms: ['far', 'near'], details: [true, false], warmMs: 500, flow: { budgetMs: 700, minBatches: 3 },
    sync: { minFrames: 16, budgetMs: 800, maxFrames: 120 }, timer: { perTick: 2, ticks: 8 },
    fpsMs: 1500, shadowSizes: [4096, 2048], redraw: { minFrames: 8, budgetMs: 300, maxFrames: 40 }, redrawTimer: { perTick: 1, ticks: 8 } },
  full: { warm: 8, zooms: ['far', 'near'], details: [true, false], warmMs: 1500, flow: { budgetMs: 1500, minBatches: 7 },
    sync: { minFrames: 60, budgetMs: 2000, maxFrames: 400 }, timer: { perTick: 4, ticks: 30, busyMs: 12 },
    fpsMs: 2000, shadowSizes: [4096, 2048], redraw: { minFrames: 30, budgetMs: 1000, maxFrames: 200 }, redrawTimer: { perTick: 2, ticks: 20, busyMs: 12 } },
  smoke: { warm: 1, zooms: ['far', 'near'], details: [true, false], sync: { minFrames: 4, budgetMs: 60, maxFrames: 20 }, timer: { perTick: 1, ticks: 4 },
    warmMs: 90, flow: { budgetMs: 60, minBatches: 2 },
    fpsMs: 250, shadowSizes: [4096, 2048], redraw: { minFrames: 3, budgetMs: 30, maxFrames: 10 }, redrawTimer: { perTick: 1, ticks: 3 } },
  software: { warm: 1, zooms: ['far', 'near'], details: [true, false], sync: { minFrames: 5, budgetMs: 2000, maxFrames: 40 }, timer: { perTick: 1, ticks: 0 },
    fpsMs: 0, shadowSizes: [4096], redraw: { minFrames: 3, budgetMs: 1000, maxFrames: 6 }, redrawTimer: { perTick: 1, ticks: 0 } },
  swsmoke: { warm: 1, zooms: ['far', 'near'], details: [true, false], sync: { minFrames: 1, budgetMs: 1, maxFrames: 1 }, timer: { perTick: 1, ticks: 0 },
    fpsMs: 0, shadowSizes: [4096], redraw: { minFrames: 1, budgetMs: 1, maxFrames: 1 }, redrawTimer: { perTick: 1, ticks: 0 } },
};

let ready = null;
let note = () => {};

async function setup() {
  if (ready) return ready;
  isolateStorage();
  note('Loading the game');
  history.replaceState(null, '', PAGE + '?debug&nolock&seed=42&site=southpole&exp=robotic&touch=0');
  await import(/* @vite-ignore */ '/src/main.ts');
  for (let i = 0; !(window.__game && window.__game.getState()); i++) {
    if (i > 600) throw new Error('the game did not start');
    await sleep(100);
  }
  const hide = document.createElement('style');
  hide.textContent = '#ui-root, #world { visibility: hidden !important; }';
  // no sound if the screen is tapped during the test (the setting is not saved: see isolateStorage)
  (await import(/* @vite-ignore */ '/src/audio/sfx.ts')).sfx.setMuted(true);
  note('Building the test base and digging the pit');
  await sleep(50);
  const info = await buildScene();
  const addons = await loadAddons();
  view(cameraFor('far', info));
  await frames(140);
  await sleep(2000);
  const { scene, cam } = await findScene();
  document.head.appendChild(hide);
  ready = { info, addons, scene, cam };
  return ready;
}

async function setZoom(zoom) {
  const r = await setup();
  dropVariant(r.scene, r.cam);
  thawGame();
  view(cameraFor(zoom, r.info));
  await settle();
  await freezeGame();
}

/** The camera eases onto the ground after a move: wait until it stops, so every variant is seen from one place. */
async function settle() {
  let last = null;
  for (let i = 0; i < 80; i++) {
    await frames(8);
    const p = window.__game.getCamera().pos;
    if (i >= 6 && last && Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 1e-4) return;
    last = p;
  }
}

const gameFrames = () => window.__game.getRenderInfo().framesDrawn;

function device(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    chip: String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    window: `${innerWidth}x${innerHeight}`, screenRatio: devicePixelRatio,
    timerQuery: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    agent: navigator.userAgent,
  };
}

const ratio = () => Math.min(window.devicePixelRatio, 1.5);

/** One variant set up and drawn once (for pictures). */
async function show(id, zoom = 'far', detail = true) {
  const r = await setup();
  await setZoom(zoom);
  const v = await makeVariant(id, { ...r, ratio: ratio(), detail });
  for (let i = 0; i < 3; i++) { v.draw(); await frames(2); }
  window.__benchLive = v;                  // for bench-parts.mjs
  return { width: v.renderer.domElement.width, height: v.renderer.domElement.height };
}

/** Run the test. opts: { preset, variants, zooms, details } */
async function run(opts = {}) {
  const o = { ...PRESETS[opts.preset ?? 'phone'], ...opts };
  const ids = o.variants ?? VARIANTS.map((v) => v.id);
  const r = await setup();
  const out = { preset: opts.preset ?? 'phone', when: new Date().toISOString(), ratio: ratio(), placed: r.info.placed, rows: [] };
  const errors = [], log = console.error.bind(console);
  console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 300)); log(...a); };
  const jobs = [];
  for (const zoom of o.zooms) for (const id of ids) for (const detail of o.details) if (detail || id !== 'today') jobs.push({ zoom, id, detail });
  // the first one again at the end: a phone that got warm shows it here
  if (o.zooms.includes('far') && ids.includes('today')) jobs.push({ zoom: 'far', id: 'today', detail: true, again: true });
  let zoom = null, i = 0;
  for (const j of jobs) {
    i++;
    const name = VARIANTS.find((v) => v.id === j.id).name;
    const label = `${i} of ${jobs.length}: ${name}${j.detail ? '' : ', no crater maths'}, ${j.zoom === 'far' ? 'zoomed out' : 'zoomed in'}`;
    note(label);
    sessionStorage.setItem(RUNNING, label);
    const row = { variant: j.id, name, zoom: j.zoom, detail: j.detail, again: !!j.again };
    errors.length = 0;
    out.window ??= `${innerWidth}x${innerHeight}`;
    if (out.window !== `${innerWidth}x${innerHeight}`) out.resized = true;
    try {
      if (j.zoom !== zoom) { await setZoom(j.zoom); zoom = j.zoom; }
      const v = await makeVariant(j.id, { ...r, ratio: ratio(), detail: j.detail });
      out.device ??= { ...device(v.renderer), overheadMs: overhead(v.renderer) };
      // the screen test only where it says something
      const before = gameFrames();
      // on screen and shadow redraws only for the rows "as mocked"
      Object.assign(row, await measure(v, j.detail && !j.again ? o : { ...o, fpsMs: 0, shadowSizes: [] }));
      row.gameFrames = gameFrames() - before;                         // 0: the game's own loop stayed stopped
      row.camera = window.__game.getCamera().pos;
      if (row.black > 0.9) row.error = 'the picture came out black';
      if (row.unlinked) row.error = `${row.unlinked} shader(s) failed to compile`;
      else if (row.glError) row.error = 'graphics error ' + row.glError;
    } catch (e) {
      row.error = String(e?.message ?? e).slice(0, 300);
    }
    if (errors.length) row.error = (row.error ? row.error + ' | ' : '') + errors[0];
    out.rows.push(row);
    sessionStorage.setItem(RESULTS, JSON.stringify(out));
    if (document.hidden) out.interrupted = true;
  }
  console.error = log;
  dropVariant(r.scene, r.cam);
  sessionStorage.removeItem(RUNNING);
  sessionStorage.setItem(RESULTS, JSON.stringify(out));
  return out;
}

window.__bench = { run, show, setup, PRESETS, VARIANTS };

/* ── the page a person sees ── */

const num = (v, n = 1) => (v == null ? '-' : v.toFixed(n));
/* The cost of a frame: frames sent back to back where that was measured. One at a time, with a wait
   for each, reads the light looks too slow. */
const cost = (r) => r && (r.flowMs ?? r.frameMs);
const plainCost = (x) => x.plainFlowMs ?? x.plainFrameMs;

function textResults(out) {
  const lines = [`Moonshots speed test ${out.when.slice(0, 16)} | ${out.device?.chip} | window ${out.device?.window} @${out.device?.screenRatio} | drawn ${out.rows[0]?.buffers?.width}x${out.rows[0]?.buffers?.height}`];
  for (const z of ['far', 'near']) {
    lines.push(`${z === 'far' ? 'Zoomed out' : 'Zoomed in'} (ms a frame / frames a second / ms without crater maths)`);
    for (const v of VARIANTS) {
      const a = out.rows.find((r) => r.zoom === z && r.variant === v.id && r.detail && !r.again);
      if (!a) continue;
      const b = out.rows.find((r) => r.zoom === z && r.variant === v.id && !r.detail);
      lines.push(`  ${v.short}: ${a.error ? 'FAILED ' + a.error : `${num(cost(a))} / ${num(a.fps, 0)} / ${b ? num(cost(b)) : '-'} (one at a time ${num(a.frameMs)}${a.gpuMs == null ? '' : `, chip timer ${num(a.gpuMs)}`})`}`);
    }
  }
  for (const r of out.rows.filter((x) => x.zoom === 'far' && x.detail && x.redraw)) {
    lines.push(`Shadow redraw frame, ${r.name}: ` + Object.entries(r.redraw).map(([s, x]) => `${s}px ${num(cost(x))} ms (without redraw ${num(plainCost(x))})`).join(', '));
  }
  if (out.device) lines.push(`'One at a time' includes about ${num(out.device.overheadMs)} ms or more for waiting on each picture`);
  const again = out.rows.find((r) => r.again);
  if (again) lines.push(`Today's game again at the end: ${num(cost(again))} ms`);
  if (out.interrupted) lines.push('NOTE: the screen went away during the test.');
  if (out.resized) lines.push('NOTE: the window changed size during the test (the phone was turned?).');
  return lines.join('\n');
}

function showResults(out) {
  const table = (z, title) => {
    const rows = VARIANTS.map((v) => {
      const a = out.rows.find((r) => r.zoom === z && r.variant === v.id && r.detail && !r.again);
      if (!a) return '';
      const b = out.rows.find((r) => r.zoom === z && r.variant === v.id && !r.detail);
      if (a.error) return `<tr><th>${v.short}</th><td colspan="3">failed</td></tr>`;
      return `<tr><th>${v.short}</th><td>${num(cost(a))}</td><td>${num(a.fps, 0)}</td><td>${b ? num(cost(b)) : '-'}</td></tr>`;
    }).join('');
    return rows ? `<h2>${title}</h2><table><tr><th>Look</th><th>Frame<br>ms</th><th>Frames a<br>second</th><th>Ms without<br>crater maths</th></tr>${rows}</table>` : '';
  };
  const redraw = out.rows.filter((r) => r.zoom === 'far' && r.detail && r.redraw)
    .map((r) => `<li>${r.name}: ` + Object.entries(r.redraw).map(([s, x]) => `${num(cost(x))} ms against ${num(plainCost(x))} ms without (shadow size ${s})`).join(', ') + '</li>').join('');
  const again = out.rows.find((r) => r.again), first = out.rows.find((r) => r.variant === 'today' && r.zoom === 'far' && !r.again);
  const warm = again && first && cost(again) > cost(first) * 1.25;
  const failed = out.rows.filter((r) => r.error);
  $('bench').innerHTML = `<h1>Speed test done</h1>
    <p><b>Send back:</b> tap "Copy results" and paste it into the chat, or screenshot this whole page.</p>
    <p><button id="copy">Copy results</button> <button id="redo" class="quiet">Run again</button></p>
    <p>Frame ms: lower is better. 16.7 ms is 60 frames a second, 33 ms is 30. Frames a second cannot go above what the screen shows (often 60).</p>
    ${table('far', 'Zoomed out')}${table('near', 'Zoomed in')}
    ${redraw ? `<h2>A frame that redraws the shadows</h2><p>Only needed when the sun steps or something is built.</p><ul>${redraw}</ul>` : ''}
    ${warm ? '<p><b>Note:</b> the phone slowed down during the test (it got warm). Let it cool and run again.</p>' : ''}
    ${out.interrupted ? '<p><b>Note:</b> the screen went away during the test. Run it again.</p>' : ''}
    ${out.resized ? '<p><b>Note:</b> the screen changed size during the test (the phone was turned?). Run it again.</p>' : ''}
    ${failed.length ? `<p><b>Failed:</b> ${[...new Set(failed.map((r) => r.name + ' - ' + r.error))].join('<br>')}</p>` : ''}
    <p class="small">${out.device?.chip}. Drawn at ${out.rows[0]?.buffers?.width}x${out.rows[0]?.buffers?.height}.</p>
    <textarea id="text" readonly rows="10"></textarea>`;
  $('text').value = textResults(out);
  $('copy').onclick = () => {
    const t = $('text');
    t.focus(); t.select(); t.setSelectionRange(0, t.value.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* select it by hand */ }
    $('copy').textContent = ok ? 'Copied' : 'Select the text below and copy it';
  };
  $('redo').onclick = () => { sessionStorage.removeItem(RESULTS); location.replace(PAGE); };
}

function start() {
  const bench = $('bench');
  const query = new URLSearchParams(location.search);
  if (query.has('manual')) { bench.style.display = 'none'; return; }         // bench.mjs drives it
  const stored = sessionStorage.getItem(RESULTS), stopped = sessionStorage.getItem(RUNNING);
  if (query.has('results') && stored) { showResults(JSON.parse(stored)); return; }
  if (stopped) {
    $('stopped').textContent = `The last test stopped at step ${stopped}. Send that line back, then try once more.`;
    sessionStorage.removeItem(RUNNING);
  }
  $('go').onclick = async () => {
    bench.className = 'running';
    bench.innerHTML = '<p id="status">Starting</p>';
    note = (s) => { $('status').textContent = s; };
    try {
      await run({ preset: query.get('preset') ?? 'phone' });
      location.replace(PAGE + '?results');                                    // a clean page: the game is unloaded
    } catch (e) {
      bench.className = '';
      bench.innerHTML = `<h1>The test failed</h1><p>Send this back:</p><p>${String(e?.message ?? e)}</p>`;
    }
  };
}
start();
