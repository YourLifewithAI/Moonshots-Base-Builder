// Turn timing.mjs's recordings into per-resource numbers (no browser).
//   node timing-stats.mjs IN.json [IN2.json ...] --out=stats.json
import { readFileSync, writeFileSync } from 'node:fs';

export const RES = ['regolith', 'metals', 'silicon', 'water', 'oxygen', 'food', 'parts', 'chips', 'foils', 'launch'];
export const SOFT = ['power', 'data', 'crew', 'morale'];
export const ALL = [...SOFT, ...RES];
const EPS = 0.0005;

export const label = (r) => `${r.site}:${r.exp}:${r.policy}${r.faction ? `:${r.faction}` : ''}#${r.seed}`;

/** one state per sample per resource: short | full | unused | used | crates | none */
export function states(run, r) {
  const made = run.first[r]?.t ?? Infinity;
  const unmanned = (row) => run.run.exp === 'robotic' && row.crew.n <= 0;
  return run.rows.map((row, i) => {
    const prev = run.rows[i - 1];
    const dt = prev ? row.t - prev.t : 0;
    let s = 'none', why = '';
    if (RES.includes(r)) {
      const [stock, , mk, want, spend, w, full] = row.res[r];
      why = w;
      const asked = want > EPS || spend > EPS;
      if (w) s = 'short';
      else if (row.t >= made) s = full ? 'full' : asked ? 'used' : stock > 0.5 ? 'unused' : 'used';
      else if (stock > 0.5) s = 'crates';
      else s = 'none';
      return { t: row.t, dt, era: row.era, s, why, stock, mk, want, spend, full };
    }
    if (r === 'power') {
      const p = row.power;
      if (p.brownout || p.shed || p.survey) s = 'short';
      else if (row.t === 0 || p.supply <= 0) s = 'crates';
      else if (p.stored >= p.cap - 1 && p.supply > p.demand * 1.25) s = 'full';
      else s = 'used';
      why = p.brownout ? 'brownout' : p.shed ? 'shed' : p.survey ? 'survey' : '';
    } else if (r === 'data') {
      // research is always paid in data: "short" is queued research waiting for it (or no lab running),
      // "full" is data banked while nothing queued can take it
      const d = row.data;
      if (row.t < 90) s = 'crates';
      else if (d.paused) { s = 'short'; why = d.paused; }
      else if (d.queue > d.stalled && d.bank < 1) { s = 'short'; why = 'research waits on data'; }
      else if (d.bank > 200 && d.queue <= d.stalled) { s = 'full'; why = 'nothing can take it'; }
      else s = 'used';
    } else if (r === 'crew') {
      if (unmanned(row)) s = 'none';
      else if (row.crew.idle > 0) { s = 'short'; why = 'stations idle for crew'; }
      else s = 'used';
    } else if (r === 'morale') {
      if (unmanned(row)) s = 'none';
      else if (row.morale < 50) { s = 'short'; why = 'morale under 50'; }
      else s = 'used';
    }
    return { t: row.t, dt, era: row.era, s, why };
  });
}

export function stats(run) {
  const out = { run: label(run.run), firstLight: run.firstLight, defeat: run.defeat, t: run.t, era: run.era, eraOpen: run.eraOpen, res: {} };
  const eraAt = (t) => { let e = 1; for (const [k, v] of Object.entries(run.eraOpen)) if (t >= v) e = Math.max(e, +k); return e; };
  const at = (t) => (t == null || !Number.isFinite(t) ? null : { min: +(t / 60).toFixed(1), era: eraAt(t) });
  for (const r of ALL) {
    const ss = states(run, r);
    const secs = (f) => ss.reduce((n, x) => n + (f(x) ? x.dt : 0), 0);
    const first = (f) => ss.find(f)?.t ?? null;
    const o = {
      shortMin: +(secs((x) => x.s === 'short') / 60).toFixed(1),
      fullMin: +(secs((x) => x.s === 'full') / 60).toFixed(1),
      unusedMin: +(secs((x) => x.s === 'unused') / 60).toFixed(1),
      firstShort: at(first((x) => x.s === 'short')),
      byEra: {},
    };
    for (let e = 1; e <= 8; e++) {
      const T = secs((x) => x.era === e);
      if (T > 0) o.byEra[e] = [Math.round((100 * secs((x) => x.era === e && x.s === 'short')) / T), Math.round((100 * secs((x) => x.era === e && x.s === 'full')) / T), Math.round((100 * secs((x) => x.era === e && x.s === 'unused')) / T)];
    }
    const why = {};
    for (const x of ss) if (x.s === 'short') for (const w of x.why.split('+')) why[w] = (why[w] ?? 0) + x.dt / 60;
    o.why = Object.fromEntries(Object.entries(why).map(([k, v]) => [k, +v.toFixed(1)]));
    if (RES.includes(r)) {
      o.maker = at(run.maker[r]?.t ?? null);
      o.made = at(run.first[r]?.t ?? null);
      o.shownInCost = at(run.costSeen[r]?.t ?? null);
      o.shownBy = run.costSeen[r]?.by ?? null;
      o.asked = at(first((x) => x.want > EPS || x.spend > EPS));
      o.final = Math.round(run.finalRes[r] ?? 0);
      o.cap = run.rows.at(-1).res[r][1];
      o.madeTotal = Math.round(ss.reduce((n, x) => n + x.mk * x.dt, 0));
      o.askedTotal = Math.round(ss.reduce((n, x) => n + (x.want + x.spend) * x.dt, 0));
      // the longest single stretch short, and its start
      let best = 0, from = null, cur = 0, start = null;
      for (const x of ss) {
        if (x.s === 'short') { if (!cur) start = x.t - x.dt; cur += x.dt; if (cur > best) { best = cur; from = start; } } else cur = 0;
      }
      o.longestShort = best ? { min: +(best / 60).toFixed(1), from: at(from) } : null;
    }
    out.res[r] = o;
  }
  return out;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('timing-stats.mjs')) {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const outFile = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
  const all = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))).map(stats);
  if (outFile) writeFileSync(outFile, JSON.stringify(all, null, 1));
  const pad = (x, n) => String(x ?? '-').padEnd(n);
  const when = (a) => (a ? `${a.min}·E${a.era}` : '-');
  for (const s of all) {
    console.log(`\n=== ${s.run} · first light ${s.firstLight ? (s.firstLight / 60).toFixed(1) : `no (${s.defeat ? 'crew dead' : 'not reached'} at ${(s.t / 60).toFixed(1)}, era ${s.era})`} · eras open at ${Object.values(s.eraOpen).map((t) => Math.round(t / 60)).join('/')}`);
    console.log(`${pad('', 9)}${pad('maker', 10)}${pad('made', 10)}${pad('in a cost', 10)}${pad('drawn', 10)}${pad('short', 7)}${pad('longest', 14)}${pad('full', 7)}${pad('unused', 7)}${pad('end/cap', 12)}made/asked`);
    for (const r of ALL) {
      const o = s.res[r];
      console.log(`${pad(r, 9)}${pad(when(o.maker), 10)}${pad(when(o.made), 10)}${pad(when(o.shownInCost), 10)}${pad(when(o.asked), 10)}${pad(o.shortMin, 7)}${pad(o.longestShort ? `${o.longestShort.min}@${when(o.longestShort.from)}` : '-', 14)}${pad(o.fullMin, 7)}${pad(o.unusedMin, 7)}${pad(o.final !== undefined ? `${o.final}/${o.cap ?? '∞'}` : '', 12)}${o.madeTotal !== undefined ? `${o.madeTotal}/${o.askedTotal}` : ''}`);
    }
  }
}
