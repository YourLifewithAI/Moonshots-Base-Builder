// The timing chart: three measured games, one row per resource (not a screenshot of the game).
//   node r2-timing-chart.mjs IN.json          -> shots/r2-timing.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { states } from './timing-stats.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');
const { chromium } = createRequire(`${HERE}/../../../../package.json`)('@playwright/test');

const runs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const pick = (site, exp) => runs.find((r) => r.run.site === site && r.run.exp === exp && r.firstLight != null);
const GAMES = [
  { name: 'Mare, robots', run: pick('mare', 'robotic') },
  { name: 'South Pole, crew', run: pick('southpole', 'human') },
  { name: 'Lava tube, robots', run: pick('lavatube', 'robotic') },
];
for (const g of GAMES) if (!g.run) throw new Error(`no finished game for ${g.name}`);

const GROUPS = [
  { title: 'You wait for these', rows: [
    ['data', 'Research data', '≡'], ['parts', 'Parts', '⚙'], ['metals', 'Metals', '◆'],
    ['regolith', 'Regolith', '▲'], ['power', 'Power', '⚡'], ['crew', 'Crew', '☺'],
  ] },
  { title: 'Arrive late, and are then hardly ever short', rows: [
    ['silicon', 'Silicon', '◇'], ['chips', 'Chips', '▣'], ['foils', 'Foils', '▰'], ['launch', 'Launch', '↑'],
  ] },
  { title: 'Short only for a crew, early on', rows: [
    ['water', 'Water', '≈'], ['oxygen', 'Oxygen', '○'], ['food', 'Food', '✳'],
  ] },
];
const NOCAP = new Set(['chips', 'foils', 'launch', 'food', 'data', 'crew']);

const W = 1600, X0 = 300, ERA_W = 130, X1 = X0 + ERA_W * 8, BIN = 3, PITCH = 17;
const COL = { short: '#d32f2f', full: '#f2a600', used: '#3d8ae6', unused: '#c5c0d8', crates: '#8d8d8d' };
const HGT = { short: 14, full: 10, used: 7, unused: 5, crates: 2 };

/** game time -> x: every era the same width, linear inside it */
function scale(run) {
  const open = [0];
  for (let e = 2; e <= 8; e++) open[e - 1] = run.eraOpen[e] ?? run.t;
  open[8] = run.t;
  return (t) => {
    let e = 0;
    while (e < 7 && t >= open[e + 1]) e++;
    const len = open[e + 1] - open[e];
    return X0 + e * ERA_W + (len > 0 ? Math.min(1, Math.max(0, (t - open[e]) / len)) * ERA_W : 0);
  };
}

const scales = GAMES.map((g) => scale(g.run));
const out = [];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, { size = 13, fill = '#1c1c1c', anchor = 'start', weight = 400 } = {}) =>
  out.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${esc(s)}</text>`);
const rect = (x, y, w, h, fill, extra = '') => out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h}" fill="${fill}" ${extra}/>`);

function lane(game, r, y) {
  const run = game.run, x = scales[GAMES.indexOf(game)];
  const ss = states(run, r);
  const bins = new Array(Math.ceil((X1 - X0) / BIN)).fill(null);
  for (let i = 1; i < ss.length; i++) {
    const a = x(run.rows[i - 1].t), b = x(run.rows[i].t), dt = ss[i].dt;
    if (dt <= 0) continue;
    const w = Math.max(b - a, 0.001);
    for (let k = Math.floor((a - X0) / BIN); k <= Math.floor((b - X0 - 1e-6) / BIN) && k < bins.length; k++) {
      const lo = Math.max(a, X0 + k * BIN), hi = Math.min(a + w, X0 + (k + 1) * BIN);
      if (hi <= lo) continue;
      const m = (bins[k] ??= {});
      m[ss[i].s] = (m[ss[i].s] ?? 0) + (dt * (hi - lo)) / w;
    }
  }
  const state = bins.map((m) => {
    if (!m) return 'none';
    const all = Object.values(m).reduce((p, q) => p + q, 0);
    if ((m.short ?? 0) >= 0.25 * all) return 'short';
    return Object.entries(m).filter(([k]) => k !== 'short').sort((p, q) => q[1] - p[1])[0]?.[0] ?? 'none';
  });
  rect(X0, y + 6.5, X1 - X0, 1, '#e4e4e4');
  for (let k = 0; k < state.length;) {
    let j = k;
    while (j < state.length && state[j] === state[k]) j++;
    const s = state[k];
    if (s !== 'none') rect(X0 + k * BIN, y + 7 - HGT[s] / 2, Math.min(X1, X0 + j * BIN) - (X0 + k * BIN), HGT[s], COL[s]);
    k = j;
  }
  // markers: when a maker is unlocked, and when something first asks for it
  const maker = run.maker[r]?.t;
  const asked = Math.min(run.costSeen[r]?.t ?? Infinity, ss.find((q) => q.want > 0.0005 || q.spend > 0.0005)?.t ?? Infinity);
  const resource = !['data', 'power', 'crew', 'morale'].includes(r);
  if (resource && Number.isFinite(asked)) {
    // both at the landing: side by side, so neither hides the other
    const beside = maker !== undefined && x(maker) - X0 < 8 && x(asked) - X0 < 8;
    const cx = beside ? X0 + 19 : Math.max(X0 + 5, x(asked));
    out.push(`<circle cx="${cx.toFixed(1)}" cy="${y + 7}" r="5" fill="#fff" stroke="#111" stroke-width="2.2"/>`);
  }
  if (resource && maker !== undefined) {
    const mx = Math.max(X0 + 6, x(maker));
    out.push(`<path d="M${(mx - 6).toFixed(1)} ${y - 1} h12 l-6 10 z" fill="#111" stroke="#fff" stroke-width="1.4"/>`);
  }
  // the numbers at the right
  const mins = (s) => Math.round(ss.reduce((n, q) => n + (q.s === s ? q.dt : 0), 0) / 60);
  const sh = mins('short'), fu = mins('full');
  text(X1 + 62, y + 11.5, sh, { size: 12.5, anchor: 'end', fill: sh ? '#b3261e' : '#9a9a9a', weight: sh ? 600 : 400 });
  text(X1 + 138, y + 11.5, NOCAP.has(r) ? '–' : fu, { size: 12.5, anchor: 'end', fill: fu && !NOCAP.has(r) ? '#1c1c1c' : '#9a9a9a' });
}

// ── header ──
text(24, 38, 'When each resource arrives, when it is first asked for, and where it runs short', { size: 24, weight: 700 });
text(24, 62, 'Three whole games, landing to first launch, played by a scripted player on the real game code (seed 42). This is a chart of measured numbers, not a screenshot of the game.', { size: 14, fill: '#4a4a4a' });
{
  let x = 24;
  const y = 90;
  for (const [s, label] of [['short', 'Short: something waits for it'], ['full', 'Store is full'], ['used', 'Coming in and wanted'], ['unused', 'In stock, nothing wants it'], ['crates', 'In store before any maker (crates, finds)']]) {
    rect(x, y - 6 - HGT[s] / 2 + 1, 24, HGT[s], COL[s]);
    text(x + 30, y, label, { size: 13 });
    x += 30 + label.length * 6.6 + 30;
  }
  out.push(`<path d="M${x} ${y - 11} h12 l-6 10 z" fill="#111"/>`);
  text(x + 18, y, 'Maker unlocked', { size: 13 });
  x += 150;
  out.push(`<circle cx="${x + 6}" cy="${y - 5}" r="5" fill="#fff" stroke="#111" stroke-width="2.2"/>`);
  text(x + 18, y, 'First asked for', { size: 13 });
}

// ── era columns ──
const TOP = 126;
for (let e = 0; e < 8; e++) text(X0 + e * ERA_W + ERA_W / 2, TOP, `Era ${e + 1}`, { size: 14, weight: 700, anchor: 'middle' });
text(X1 + 62, TOP - 14, 'minutes', { size: 12, fill: '#4a4a4a', anchor: 'end' });
text(X1 + 62, TOP, 'short', { size: 12.5, anchor: 'end', weight: 700 });
text(X1 + 138, TOP - 14, 'minutes', { size: 12, fill: '#4a4a4a', anchor: 'end' });
text(X1 + 138, TOP, 'full', { size: 12.5, anchor: 'end', weight: 700 });

let y = TOP + 16;
const bands = [];
for (const g of GROUPS) {
  y += 8;
  rect(16, y, W - 32, 24, '#f1efe9', 'rx="4"');
  text(26, y + 17, g.title, { size: 14.5, weight: 700 });
  y += 32;
  for (const [r, name, glyph] of g.rows) {
    const games = r === 'crew' ? [GAMES[1]] : GAMES;
    const h = games.length * PITCH;
    text(26, y + h / 2 + 5, glyph, { size: 16, fill: '#444' });
    text(48, y + h / 2 + 5, name, { size: 14.5, weight: 600 });
    games.forEach((game, i) => {
      text(X0 - 10, y + i * PITCH + 11.5, game.name, { size: 12, fill: '#555', anchor: 'end' });
      lane(game, r, y + i * PITCH);
    });
    y += h + 5;
    rect(16, y, W - 32, 1, '#dcdcdc');
    y += 6;
  }
}
const bottom = y;
for (let e = 0; e <= 8; e++) bands.push(`<rect x="${X0 + e * ERA_W}" y="${TOP + 8}" width="1" height="${bottom - TOP - 8}" fill="#d4d4d4"/>`);

// ── how long each era took ──
y += 22;
text(26, y, 'Minutes of game time each era lasted', { size: 14.5, weight: 700 });
y += 6;
GAMES.forEach((game, i) => {
  const run = game.run;
  text(X0 - 10, y + i * 18 + 14, game.name, { size: 12, fill: '#555', anchor: 'end' });
  for (let e = 1; e <= 8; e++) {
    const a = e === 1 ? 0 : run.eraOpen[e], b = e < 8 ? run.eraOpen[e + 1] : run.t;
    text(X0 + (e - 1) * ERA_W + ERA_W / 2, y + i * 18 + 14, Math.round((b - a) / 60), { size: 13, anchor: 'middle' });
  }
  text(X1 + 62, y + i * 18 + 14, `${Math.round(run.firstLight / 60)} min`, { size: 13, anchor: 'end', weight: 700 });
});
y += 54 + 20;
for (const line of [
  '"Short" means: a machine stood idle for want of it, research or repairs waited on it, life support warned, or the player wanted to build and could not pay. For research data it means queued research was waiting for data.',
  'Bars are drawn in thin slices; a slice turns red if it was short for a quarter of it or more. Every era column is the same width; time inside it is to scale. Morale was never short and is left out. A scripted player is not a person.',
]) { text(26, y, line, { size: 12.5, fill: '#4a4a4a' }); y += 18; }

const H = y + 6;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#ffffff"/>${bands.join('')}${out.join('')}</svg>`;
const html = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}</style>${svg}`;

mkdirSync(`${HERE}/shots`, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(html);
  // any two labels that overlap, or a label off the page, is reported
  const bad = await page.evaluate(([w, h]) => {
    const ts = [...document.querySelectorAll('text')].map((t) => ({ s: t.textContent, b: t.getBBox() }));
    const hit = [];
    for (let i = 0; i < ts.length; i++) {
      const a = ts[i].b;
      if (a.x < 0 || a.x + a.width > w || a.y < 0 || a.y + a.height > h) hit.push(`off page: ${ts[i].s}`);
      for (let j = i + 1; j < ts.length; j++) {
        const c = ts[j].b;
        if (a.x < c.x + c.width - 1 && c.x < a.x + a.width - 1 && a.y < c.y + c.height - 4 && c.y < a.y + a.height - 4) hit.push(`overlap: ${ts[i].s} / ${ts[j].s}`);
      }
    }
    return hit;
  }, [W, H]);
  await page.screenshot({ path: `${HERE}/shots/r2-timing.png`, fullPage: true });
  console.log(`shots/r2-timing.png ${W}x${H}`, bad.length ? bad.slice(0, 20) : 'no overlapping or clipped labels found');
} finally {
  await browser.close();
}
