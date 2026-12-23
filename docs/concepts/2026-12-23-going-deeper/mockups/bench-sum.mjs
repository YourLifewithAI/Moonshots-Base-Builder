// Puts the repeats together: median and lowest-highest for every row, and the ratios.
//   node bench-sum.mjs        reads shots/r2-bench-{hd,4k}-run{1,2,3}.json and sw-run{1,2,3}-{far,near}.json
// Writes shots/r2-bench-summary.json and prints tables.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { HERE } from './lib.mjs';

const RUNS = [1, 2, 3];
const read = (n) => (existsSync(`${HERE}/shots/${n}.json`) ? JSON.parse(readFileSync(`${HERE}/shots/${n}.json`, 'utf8')) : null);
const CFG = {
  hd: RUNS.map((k) => [read(`r2-bench-hd-run${k}`)]),
  '4k': RUNS.map((k) => [read(`r2-bench-4k-run${k}`)]),
  sw: RUNS.map((k) => [read(`r2-bench-sw-run${k}-far`), read(`r2-bench-sw-run${k}-near`)]),
};
const IDS = ['today', 'richcel-flat', 'richcel', 'vacuum', 'lite', 'lite-flat'];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
const stat = (a) => { const v = a.filter((x) => x != null && Number.isFinite(x)); return v.length ? { med: med(v), lo: Math.min(...v), hi: Math.max(...v), n: v.length } : null; };
const t = (s, d = 2) => (s ? `${s.med.toFixed(d)} (${s.lo.toFixed(d)}-${s.hi.toFixed(d)})` : '-');

const out = {};
for (const [cfg, runs] of Object.entries(CFG)) {
  const rows = runs.map((files) => files.filter(Boolean).flatMap((f) => f.rows));
  if (rows.some((r) => !r.length)) { console.log(cfg, 'missing runs'); continue; }
  const get = (k, zoom, id, detail) => rows[k].find((r) => r.zoom === zoom && r.variant === id && r.detail === detail && !r.again);
  // graphics work: the chip's own timer where there is one; in software, the whole frame
  const work = (r) => (cfg === 'sw' ? r?.frameMs : r?.gpuMs);
  const atClock = (r) => (cfg === 'sw' ? r?.frameMs : r?.gpuMs != null && r.clock?.timer ? (r.gpuMs * r.clock.timer.mhz) / 1800 : null);
  const o = (out[cfg] = { rows: [], ratios: [], shadows: [], redraw: [], drift: [], problems: [] });
  console.log(`\n=== ${cfg} ===`);
  console.log('zoom | variant | craters | work ms | flow ms | frame ms | script ms | MHz | draws');
  for (const zoom of ['far', 'near']) for (const id of IDS) for (const detail of [true, false]) {
    const a = [0, 1, 2].map((k) => get(k, zoom, id, detail));
    if (!a[0]) continue;
    const row = { zoom, id, detail, work: stat(a.map(work)), flow: stat(a.map((r) => r.flowMs)), frame: stat(a.map((r) => r.frameMs)),
      script: stat(a.map((r) => r.scriptMs)), mhz: stat(a.map((r) => r.clock?.timer?.mhz)), calls: [...new Set(a.map((r) => r.calls))].join('/'), triangles: [...new Set(a.map((r) => r.triangles))].join('/') };
    o.rows.push(row);
    console.log(`${zoom} | ${id} | ${detail ? 'on' : 'off'} | ${t(row.work)} | ${t(row.flow)} | ${t(row.frame)} | ${t(row.script)} | ${t(row.mhz, 0)} | ${row.calls}`);
  }
  for (const rs of rows) for (const r of rs) if (r.error || r.unlinked || r.glError || r.black > 0.9 || r.gameFrames) o.problems.push([r.variant, r.zoom, r.error, r.unlinked, r.glError, r.black, r.gameFrames]);
  console.log('problem rows (error, failed shader, graphics error, black picture, game loop running):', o.problems.length, JSON.stringify(o.problems.slice(0, 5)));
  for (const files of runs) for (const f of files.filter(Boolean)) {
    const a = f.rows.find((r) => r.variant === 'today' && r.zoom === 'far' && !r.again), b = f.rows.find((r) => r.again);
    if (a && b) o.drift.push((work(b) ?? b.frameMs) / (work(a) ?? a.frameMs));
  }
  console.log('today again at the end / at the start:', t(stat(o.drift)));

  console.log('\nratio of work per frame (each repeat paired, then median): zoom | craters | pair | times | times at one clock');
  const pairs = [['vacuum', 'richcel'], ['lite', 'richcel'], ['vacuum', 'lite'], ['vacuum', 'richcel-flat'], ['vacuum', 'today'], ['richcel', 'today'], ['lite', 'today']];
  for (const detail of [true, false]) for (const [x, y] of pairs) for (const zoom of ['far', 'near']) {
    if (y === 'today' && !detail) continue;
    const q = (fn) => stat([0, 1, 2].map((k) => fn(get(k, zoom, x, detail)) / fn(get(k, zoom, y, detail))));
    const r = { zoom, detail, x, y, times: q(work), atClock: q(atClock) };
    o.ratios.push(r);
    console.log(`${zoom} | ${detail ? 'on' : 'off'} | ${x}/${y} | ${t(r.times)} | ${t(r.atClock)}`);
  }
  console.log('\nsun shadows on an ordinary frame (with minus without), ms: zoom | craters | look | ms');
  for (const detail of [true, false]) for (const [x, y] of [['richcel', 'richcel-flat'], ['lite', 'lite-flat']]) for (const zoom of ['far', 'near']) {
    const r = { zoom, detail, x, ms: stat([0, 1, 2].map((k) => work(get(k, zoom, x, detail)) - work(get(k, zoom, y, detail)))),
      atClock: stat([0, 1, 2].map((k) => atClock(get(k, zoom, x, detail)) - atClock(get(k, zoom, y, detail)))) };
    o.shadows.push(r);
    console.log(`${zoom} | ${detail ? 'on' : 'off'} | ${x} | ${t(r.ms)} | at one clock ${t(r.atClock)}`);
  }
  console.log('\nshadow redraw frame: zoom | look | size | redraw frame ms | plain frame beside it | extra ms');
  for (const id of ['richcel', 'vacuum', 'lite']) for (const zoom of ['far', 'near']) for (const size of [4096, 2048]) {
    const a = [0, 1, 2].map((k) => get(k, zoom, id, true)?.redraw?.[size]);
    if (a.some((x) => !x)) continue;
    const red = (x) => (cfg === 'sw' ? x.frameMs : x.gpuMs), plain = (x) => (cfg === 'sw' ? x.plainFrameMs : x.plainGpuMs);
    const r = { zoom, id, size, redraw: stat(a.map(red)), plain: stat(a.map(plain)), extra: stat(a.map((x) => red(x) - plain(x))),
      extraFlow: cfg === 'sw' ? null : stat(a.map((x) => x.flowMs - x.plainFlowMs)), calls: a[0].calls, triangles: a[0].triangles, shadowMB: a[0].shadowMB };
    o.redraw.push(r);
    console.log(`${zoom} | ${id} | ${size} | ${t(r.redraw)} | ${t(r.plain)} | ${t(r.extra)}${r.extraFlow ? ` | by the back-to-back measure ${t(r.extraFlow)}` : ''} | draws ${r.calls}`);
  }
}
writeFileSync(`${HERE}/shots/r2-bench-summary.json`, JSON.stringify(out, null, 1));
