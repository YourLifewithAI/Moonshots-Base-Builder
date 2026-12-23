// Speed test of the looks. Drives bench/index.html (the same page a phone can open) in Chrome.
//
//   node bench.mjs                  the real measurement: hd, 4k and software (run it with nothing else busy)
//   node bench.mjs --only=hd,4k     some of them
//   node bench.mjs --run=2          repeat number 2: even repeats go through the looks backwards; files end -run2
//   node bench.mjs --zooms=far      one camera only (to split the slow software run)
//   node bench.mjs --smoke          every variant for a few frames: does it run?
//   node bench.mjs --pictures       shots/r2-bench-*.png  (--nodetail: the same without crater maths, a check)
//   node bench.mjs --phone          the phone page under phone emulation: press the button, picture the table
//                  --plainhttp      with it: open it as a phone on the network would (plain http, not localhost)
//
// Results: shots/r2-bench-<config>.json and a table on the console. PORT=nnnn (default 5304).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import { HERE, REPO } from './lib.mjs';

const require = createRequire(REPO + '/package.json');
const { chromium, devices } = require('@playwright/test');
const { createServer } = await import(pathToFileURL(REPO + '/node_modules/vite/dist/node/index.js').href);

const args = process.argv.slice(2);
const has = (f) => args.includes('--' + f);
const val = (f) => args.find((a) => a.startsWith(`--${f}=`))?.split('=')[1]?.split(',');
const port = Number(process.env.PORT) || 5304;
const GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'];
const SW = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
const CONFIGS = {
  hd: { label: '1600x900 at pixel ratio 1.5 (drawn 2400x1350)', width: 1600, height: 900, dsf: 1.5, preset: 'full', flags: GPU },
  '4k': { label: '3840x2160', width: 3840, height: 2160, dsf: 1, preset: 'full', flags: GPU },
  sw: { label: 'SOFTWARE rendering on this PC\'s processor, phone-sized screen (drawn 1266x585): a rough stand-in for a weak device, not a phone',
    width: 844, height: 390, dsf: 1.5, preset: 'software', flags: SW },
};

// a made-up name that Chrome alone resolves to 127.0.0.1: the browser then treats the page as not secure
const HOST = has('plainhttp') ? 'bench.test' : '127.0.0.1';
// --url=http://...  use a server that is already running (for example "npx vite") instead of starting one
const outside = args.find((a) => a.startsWith('--url='))?.slice(6);
const server = outside ? null : await createServer({
  root: REPO, configFile: REPO + '/vite.config.ts', logLevel: 'error',
  server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [REPO] }, ...(has('plainhttp') ? { allowedHosts: [HOST] } : {}) },
});
await server?.listen();
const url = outside ?? `http://${HOST}:${port}/docs/concepts/2026-12-23-going-deeper/mockups/bench/`;
mkdirSync(`${HERE}/shots`, { recursive: true });

async function open(flags, context, query) {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: [...flags, '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
  });
  const page = await (await browser.newContext(context)).newPage();
  page.setDefaultTimeout(0);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + String(e).slice(0, 300)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    if (m.text().startsWith('[bench]')) console.log(m.text());
  });
  await page.goto(url + query);
  await page.waitForFunction(() => window.__bench !== undefined, null, { timeout: 60_000 });
  return { browser, page, errors };
}

/* the game's own save and settings keys (core/save.ts, core/settings.ts) */
const plant = () => new Promise((done) => {
  localStorage.setItem('mbb-save-v1', 'MINE');
  localStorage.setItem('mbb-settings', '{"muted":true}');
  const r = indexedDB.open('keyval-store');
  r.onupgradeneeded = () => r.result.createObjectStore('keyval');
  r.onsuccess = () => { const t = r.result.transaction('keyval', 'readwrite'); t.objectStore('keyval').put('MINE', 'mbb-save-v1'); t.oncomplete = () => { r.result.close(); done(); }; };
});
const look = () => new Promise((done) => {
  const r = indexedDB.open('keyval-store');
  r.onsuccess = () => {
    const q = r.result.transaction('keyval').objectStore('keyval').get('mbb-save-v1');
    q.onsuccess = () => done({ database: q.result, copy: localStorage.getItem('mbb-save-v1'), sync: localStorage.getItem('mbb-save-v1-sync'), settings: localStorage.getItem('mbb-settings') });
  };
});

/* The graphics chip's clock, sampled while the test runs (NVIDIA only; skipped if the tool is missing). */
function watchClock(path) {
  const child = spawn('nvidia-smi', ['--query-gpu=timestamp,clocks.gr,utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits', '-lms', '100', '-f', path], { stdio: 'ignore' });
  let failed = false;
  child.on('error', () => { failed = true; });
  return {
    stop() {
      child.kill();
      if (failed || !existsSync(path)) return [];
      return readFileSync(path, 'utf8').split(/\r?\n/).map((l) => l.split(',').map((x) => x.trim()))
        .filter((c) => c.length === 4 && c[1])
        .map((c) => ({ t: new Date(c[0].replace(/\//g, '-').replace(' ', 'T')).getTime(), mhz: +c[1], util: +c[2], temp: +c[3] }));
    },
  };
}
const mid = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
/** Median clock, load and top temperature of the chip during each timed phase of a row. */
function addClocks(out, samples) {
  if (!samples.length) return;
  for (const r of out.rows) {
    if (!r.windows) continue;
    r.clock = {};
    for (const [name, [a, b]] of Object.entries(r.windows)) {
      const s = samples.filter((x) => x.t >= a && x.t <= b);
      if (s.length) r.clock[name] = { mhz: mid(s.map((x) => x.mhz)), util: mid(s.map((x) => x.util)), temp: Math.max(...s.map((x) => x.temp)), n: s.length };
    }
  }
}

const f = (v, n = 2) => (v == null ? '-' : v.toFixed(n));
function table(out) {
  const head = ['view', 'variant', 'crater maths', 'flow ms', 'MHz flow/timer', 'frame ms', 'chip ms', 'script ms', 'fps', 'draws', 'triangles', 'extra MB', 'shadow redraw ms (4096 / 2048)', 'error'];
  const rows = out.rows.map((r) => [r.zoom + (r.again ? ' (again)' : ''), r.name, r.detail ? 'on' : 'off', f(r.flowMs), `${r.clock?.flow?.mhz ?? '-'}/${r.clock?.timer?.mhz ?? '-'}`, f(r.frameMs), f(r.gpuMs), f(r.scriptMs), f(r.fps, 1),
    r.calls ?? '-', r.triangles ?? '-', r.buffers ? f(r.buffers.extraMB, 0) : '-',
    r.redraw ? [4096, 2048].map((s) => f(r.redraw[s]?.frameMs)).join(' / ') : '', r.error ?? '']);
  return [head, head.map(() => '---'), ...rows].map((r) => '| ' + r.join(' | ') + ' |').join('\n');
}

const started = Date.now();
try {
  if (has('pictures')) {
    const key = val('only')?.[0] ?? 'hd', c = CONFIGS[key];               // --only=sw: what the software renderer draws (files end -sw)
    const h = await open(c.flags, { viewport: { width: c.width, height: c.height }, deviceScaleFactor: c.dsf }, '?manual');
    const far = ['today', 'richcel-flat', 'richcel', 'vacuum', 'lite', 'lite-flat'];
    const list = [...far.map((id) => [id, 'far']), ...['richcel', 'vacuum', 'lite'].map((id) => [id, 'near'])];
    for (const [id, zoom] of val('variants') ? list.filter(([i]) => val('variants').includes(i)) : list) {
      const size = await h.page.evaluate(([i, z, d]) => window.__bench.show(i, z, d), [id, zoom, !has('nodetail')]);
      await h.page.waitForTimeout(500);
      const path = `${HERE}/shots/r2-bench-${id}${zoom === 'near' ? '-close' : ''}${has('nodetail') ? '-nodetail' : ''}${key === 'hd' ? '' : `-${key}`}.png`;
      await h.page.screenshot({ path });
      console.log(path, `${size.width}x${size.height}`);
    }
    console.log(h.errors.filter((e) => !/retired/.test(e)).slice(0, 8).join('\n'));
    await h.browser.close();
  } else if (has('phone')) {
    const phone = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
    delete phone.defaultBrowserType; delete phone.userAgent;            // Chrome stands in; not an iPhone's engine
    const flags = has('plainhttp') ? [...GPU, `--host-resolver-rules=MAP ${HOST} 127.0.0.1`] : GPU;
    const h = await open(flags, phone, (has('smoke') ? '?preset=smoke' : ''));
    console.log('page is a secure context:', await h.page.evaluate(() => isSecureContext));
    await h.page.screenshot({ path: `${HERE}/shots/r2-bench-phone-start.png` });
    await h.page.setViewportSize({ width: 844, height: 390 });          // turned sideways, as the page asks
    await h.page.screenshot({ path: `${HERE}/shots/r2-bench-phone-start-sideways.png` });
    await h.page.setViewportSize({ width: 390, height: 844 });
    // a stand-in saved game on this address: the test must leave it as it was
    await h.page.evaluate(plant);
    const t = Date.now();
    await h.page.tap('#go');
    await h.page.waitForTimeout(25_000);
    await h.page.screenshot({ path: `${HERE}/shots/r2-bench-phone-running.png` });
    await h.page.waitForURL(/\?results/, { timeout: 600_000 });
    await h.page.waitForSelector('#text');
    console.log(`phone page run took ${Math.round((Date.now() - t) / 1000)} s`);
    console.log(await h.page.inputValue('#text'));
    console.log('page width', await h.page.evaluate(() => [document.getElementById('bench').scrollWidth, innerWidth].join(' of ')));
    console.log('saved game after the test:', JSON.stringify(await h.page.evaluate(look)));
    await h.page.screenshot({ path: `${HERE}/shots/r2-bench-phone-results.png` });
    await h.page.tap('#copy');
    console.log('copy button now says:', await h.page.textContent('#copy'));
    // the whole results page, however long
    const height = await h.page.evaluate(() => document.getElementById('bench').scrollHeight);
    await h.page.setViewportSize({ width: 390, height });
    await h.page.screenshot({ path: `${HERE}/shots/r2-bench-phone-results-full.png` });
    console.log(h.errors.filter((e) => !/retired/.test(e)).slice(0, 8).join('\n'));
    await h.browser.close();
  } else {
    for (const key of val('only') ?? Object.keys(CONFIGS)) {
      const c = CONFIGS[key];
      if (!c) { console.log('no config', key); continue; }
      const t = Date.now();
      console.log(`\n## ${key}: ${c.label}`);
      const h = await open(c.flags, { viewport: { width: c.width, height: c.height }, deviceScaleFactor: c.dsf }, '?manual');
      const preset = has('smoke') ? (key === 'sw' ? 'swsmoke' : 'smoke') : c.preset;
      const opts = { preset };
      if (val('variants')) opts.variants = val('variants');
      if (val('zooms')) opts.zooms = val('zooms');
      const run = val('run')?.[0];
      if (run && Number(run) % 2 === 0) opts.variants = (opts.variants ?? await h.page.evaluate(() => window.__bench.VARIANTS.map((v) => v.id))).slice().reverse();
      const suffix = `${has('smoke') ? '-smoke' : ''}${run ? `-run${run}` : ''}${val('zooms') ? `-${val('zooms').join('-')}` : ''}`;
      // one line per step on the console
      await h.page.evaluate(() => {
        let last = '';
        setInterval(() => { const s = sessionStorage.getItem('bench-running'); if (s && s !== last) console.log('[bench] ' + (last = s)); }, 200);
      });
      const clock = key === 'sw' ? null : watchClock(`${HERE}/shots/r2-bench-clock-${key}${suffix}.csv`);
      const out = await h.page.evaluate((o) => window.__bench.run(o), opts);
      if (clock) addClocks(out, clock.stop());
      out.order = opts.variants ?? 'as listed';
      out.config = { key, label: c.label };
      out.machine = { cpu: os.cpus()[0].model, threads: os.cpus().length, smoke: has('smoke'), seconds: Math.round((Date.now() - t) / 1000) };
      writeFileSync(`${HERE}/shots/r2-bench-${key}${suffix}.json`, JSON.stringify(out, null, 1));
      console.log(`chip: ${out.device?.chip}\nchip timer: ${out.device?.timerQuery}, read-back overhead ${out.device?.overheadMs} ms, took ${out.machine.seconds} s`);
      console.log(table(out));
      const errs = h.errors.filter((e) => !/retired/.test(e));
      if (errs.length) console.log('console errors:\n' + errs.slice(0, 8).join('\n'));
      await h.browser.close();
    }
  }
} finally {
  console.log(`total ${Math.round((Date.now() - started) / 1000)} s`);
  await server?.close();
  process.exit(0);
}
