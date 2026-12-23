// When does each resource arrive, when is it needed, how long is the player short of it,
// and does it pile up unused?
//
// The player is the project's own scripted bot: `installBot` is read, at run time, out of
// scripts/probe-pacing.mjs (nothing under scripts/ is edited). It plays the real game with
// public actions only: no grants, no free techs, no completeTech.
// Added here, all read-only: a recorder that looks at the state after every 5 game-seconds,
// and three one-line hooks that note when the bot wanted to build, claim or survey and could
// not pay. `--bare` runs with neither recorder nor hooks, to prove they change nothing.
//
//   node timing.mjs --out=FILE.json [--runs=mare:robotic:reasonable,...] [--seeds=42,7,1234]
//                   [--minutes=240] [--bare] [--nooxygenfix] [--nohubfix] [--whatif=data+parts]  (port 5302)
import { readFileSync, writeFileSync } from 'node:fs';
import { boot, REPO } from './lib.mjs';

const opt = (k, d) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};
const RUNS = opt('runs', 'mare:robotic:reasonable,southpole:human:reasonable,lavatube:robotic:reasonable')
  .split(',').map((r) => { const [site, exp, policy, faction] = r.split(':'); return { site, exp, policy, faction: faction || null }; });
const SEEDS = opt('seeds', '42').split(',').map(Number);
const MINUTES = Number(opt('minutes', 240));
const OUT = opt('out', '');
const BARE = process.argv.includes('--bare'); // the bot alone: no hooks, no recorder (the control run)
const HOOKS = !BARE;

// ── the project's bot, lifted out of the probe ──
const probe = readFileSync(`${REPO}/scripts/probe-pacing.mjs`, 'utf8').replace(/\r\n/g, '\n');
const from = probe.indexOf('async function installBot(cfg) {');
const to = probe.indexOf('// ───────────────────────── the Node side');
if (from < 0 || to < 0) throw new Error('probe-pacing.mjs: installBot not found');
let bot = probe.slice(from, to);
const patch = (find, repl) => {
  if (bot.split(find).length !== 2) throw new Error(`probe-pacing.mjs: hook site not found exactly once: ${find}`);
  bot = bot.replace(find, () => repl);
};
// The probe as committed does not parse (`const pressed` is declared twice, on main too):
// the flare's copy is renamed here, in this copy only.
patch('const pressed = {};', 'const flarePressed = {};');
patch('if (pressed[key] ||', 'if (flarePressed[key] ||');
patch('pressed[key] = true;', 'flarePressed[key] = true;');
// The probe also predates the IN THE PIT'S WAY placement warning (docs/17): it reads every
// warning as "keep metals for the first smelter", so it sits on one warned spot and never
// builds again. A player reading that warning moves the ghost: so does this copy.
patch('if (chk.warn && t !== \'smelter\')', 'if (/Regolith Smelter/.test(chk.warn ?? \'\') && t !== \'smelter\')');
patch('if (chk.valid) { ringStart[key]', 'if (chk.valid && !/PIT.S WAY/.test(chk.warn ?? \'\')) { ringStart[key]');
// As written the bot has no answer to OXYGEN RESERVES LOW, and the crewed pole game now ends
// with the oxygen gone at 43 minutes and the crew dead at 48 (seed 42: one smelter there makes
// about what 7 crew breathe, or a little less).
// A player builds the refinery by the only anorthosite, even if it feeds one excavator. The bot
// wanted room for two, and otherwise built it anywhere, out of reach, where it stood idle.
if (!process.argv.includes('--nohubfix')) patch('const pool = ok.length ? ok : [];', 'const pool = ok.length ? ok : deps;');
// A player told the oxygen is low builds a second smelter, and (with only 7 crew) runs it while
// the oxygen is low and shuts it again so the lab gets its two people back.
// `--nooxygenfix` shows the old ending.
if (!process.argv.includes('--nooxygenfix')) {
  patch("first('smelter', 'first metal', { urgent: true });",
    "first('smelter', 'first metal', { urgent: true });\n    if (!robotic && s.alerts.some((a) => a.key === 'low:oxygen' || a.key === 'depleted') && nAll('smelter') < 2 && nDone('smelter') === nAll('smelter')) build('smelter', 'oxygen', { critical: true, urgent: true, bypass: true });");
  patch('function decideCrew() {', "function decideCrew() {\n    if (!robotic) { const x = s.buildings.filter((b) => b.type === 'smelter' && complete(b))[1]; const agents = done('constructionRobotics'); if (x && x.enabled && !agents && s.resources.oxygen > 150) { G.setEnabled(x.id, false); act('shut', 'smelter'); } else if (x && !x.enabled && (agents || s.resources.oxygen < 60)) { G.setEnabled(x.id, true); act('start', 'smelter'); } }");
}
if (HOOKS) {
  patch('const blocked = (res) => {', 'const blocked = (res) => {\n    window.__rec.blocked(res, P.every);');
  patch("else blocked('claim');",
    "else { blocked('claim'); for (const [r, a] of Object.entries(c.claim.cost)) if (s.resources[r] - (res[r] ?? 0) < a) window.__rec.blocked(r, P.every); }");
  patch('if (cands.length) { G.surveyProspect(cands[0].id);',
    'window.__rec.survey(cands[0] ?? L.prospects.filter((p) => p.surveyable && (seen[p.cls] ?? 0) < APPETITE[p.cls]).sort((a, b) => CLS_RANK[a.cls] - CLS_RANK[b.cls] || Number(!!b.bt) - Number(!!a.bt) || a.dist - b.dist)[0], s, P.every);\n      if (cands.length) { G.surveyProspect(cands[0].id);');
}

// ── the recorder (runs in the page; reads only) ──
async function installRec() {
  const G = window.__game;
  const { BUILDINGS } = await import('/src/data/buildings.ts');
  const { modsFor, effectiveDef } = await import('/src/core/mods.ts');
  const { techCost, goodsShortfall } = await import('/src/core/research.ts');
  const RES = ['regolith', 'metals', 'silicon', 'water', 'oxygen', 'food', 'parts', 'chips', 'foils', 'launch'];
  const LIFE = ['oxygen', 'water', 'food'];
  const rec = { t: 0, rows: [], until: {}, first: {}, costSeen: {}, maker: {} };
  rec.blocked = (res, every) => { if (RES.includes(res) || res === 'stored') rec.until[res] = rec.t + every; };
  rec.survey = (p, s, every) => {
    if (!p) return;
    for (const r of ['oxygen', 'water', 'parts']) if (p.survey[r] > 0 && s.resources[r] < p.survey[r]) rec.blocked(r, every);
    if (s.powerStored < p.survey.energy) rec.blocked('stored', every);
  };
  const note = (map, r, t, era, extra) => { if (!(r in map)) map[r] = { t, era, ...(extra ?? {}) }; };
  const open = (s, mods, id) => {
    const d = BUILDINGS[id];
    if (d.faction && d.faction !== s.faction) return false;
    if (d.unit || d.retired || id === 'lander') return false;
    if ((id === 'habitat' || id === 'hydroponics') && s.expedition === 'robotic') return s.techsDone.includes('humanCohabitation');
    return !!d.unlockedFromStart || mods.unlocked.has(id);
  };
  rec.sample = () => {
    const s = G.getState();
    const R = G.getResearch();
    const mods = modsFor(s);
    const t = s.simTime;
    rec.t = t;
    const why = {};
    const add = (r, w) => { (why[r] ??= {})[w] = 1; };
    // who makes it (unlocked), and what an unlocked card or an open tech asks for
    for (const id of Object.keys(BUILDINGS)) {
      if (!open(s, mods, id)) continue;
      const def = effectiveDef(id, mods);
      for (const [r, a] of Object.entries(def.outputs)) if (a > 0) note(rec.maker, r, t, s.era, { by: id });
      for (const [r, a] of Object.entries(BUILDINGS[id].buildCost)) if (a > 0) note(rec.costSeen, r, t, s.era, { by: `build ${id}` });
      for (const [r, a] of Object.entries(def.inputs)) if (a > 0) note(rec.costSeen, r, t, s.era, { by: `run ${id}` });
      if (def.powerKW > 0) note(rec.maker, 'power', t, s.era, { by: id });
      if (def.powerKW < 0) note(rec.costSeen, 'power', t, s.era, { by: `run ${id}` });
    }
    for (const [tid, c] of Object.entries(R.cards)) {
      if (!['available', 'queued', 'stalled'].includes(c.state)) continue;
      for (const [r, a] of Object.entries(techCost(tid, s).goods)) if (a > 0) note(rec.costSeen, r, t, s.era, { by: `tech ${tid}` });
    }
    // machines idle for want of an input; producers standing by with a full store
    const fullIdle = {};
    let crewIdle = 0, seatsIdle = 0;
    for (const b of s.buildings) {
      const def = effectiveDef(b.type, mods);
      const building = (b.construction ?? 0) > 0;
      if (b.idleReason === 'crew') { crewIdle++; seatsIdle += BUILDINGS[b.type].crew; }
      if (b.idleReason === 'full') for (const r of Object.keys(def.outputs)) fullIdle[r] = 1;
      if (building) { if (b.idleReason === 'inputs') add('parts', 'idle'); continue; }
      if (b.idleReason === 'inputs' || b.idleReason === 'reserve') {
        const short = Object.entries(def.inputs).filter(([r, a]) => r !== 'regolith' && s.resources[r] < a * 1.01 + (b.idleReason === 'reserve' ? s.crew * 6 : 0));
        if (short.length) for (const [r] of short) add(r, 'idle');
        else if (def.inputs.regolith) add('regolith', 'idle');
      }
    }
    // research that is paid in data and waits on goods
    for (const tid of s.researchStalled) for (const g of goodsShortfall(techCost(tid, s).goods, s, mods)) add(g.res, 'research');
    const keys = new Set(s.alerts.map((a) => a.key));
    if (keys.has('parts') || keys.has('repair-parts')) add('parts', 'upkeep');
    for (const r of LIFE) if (keys.has(`low:${r}`)) add(r, 'life');
    if (keys.has('depleted')) for (const r of LIFE) if (s.crew > 0 && s.resources[r] < 1) add(r, 'life');
    // the bot wanted to build, claim or survey and could not pay
    for (const [r, u] of Object.entries(rec.until)) if (u >= t - 0.001) add(r, 'build');
    // volleys: after Swarm Protocol, which half of a volley is missing
    const armed = s.techsDone.includes('swarmProtocol');
    if (armed && s.resources.foils >= 10 && s.resources.launch < 2) add('launch', 'volley');
    if (armed && s.resources.launch >= 3 && s.resources.foils < 10) add('foils', 'volley');

    const res = {};
    for (const r of RES) {
      const stock = s.resources[r];
      const cap = s.storageCaps?.[r];
      const f = s.flowBook?.[r] ?? { made: 0, want: 0, spend: 0 };
      if (f.made > 1e-6 || (s.stats.produced[r] ?? 0) > 1e-9) note(rec.first, r, t, s.era);
      res[r] = [
        +stock.toFixed(2), cap === undefined ? null : cap, +f.made.toFixed(4), +f.want.toFixed(4), +f.spend.toFixed(4),
        why[r] ? Object.keys(why[r]).join('+') : '',
        cap !== undefined && stock >= cap - Math.max(1, cap * 0.02) ? 1 : 0, fullIdle[r] ? 1 : 0,
      ];
    }
    rec.rows.push({
      t, era: s.era, res,
      power: {
        supply: +s.power.supply.toFixed(1), demand: +s.power.demand.toFixed(1), stored: Math.round(s.powerStored), cap: Math.round(s.power.capacity),
        brownout: s.power.brownout ? 1 : 0, shed: s.power.shed ? 1 : 0, flat: s.power.flat ?? 0, survey: (rec.until.stored ?? -1) >= t - 0.001 ? 1 : 0,
      },
      data: { bank: +s.data.toFixed(1), queue: s.researchQueue.length, stalled: s.researchStalled.length, paused: s.researchPaused || '', rate: +(s.researchRateAvg ?? 0).toFixed(3) },
      crew: { n: s.crew, beds: s.housingActive ?? 0, idle: crewIdle, seatsIdle },
      morale: Math.round(s.morale),
      sites: s.buildings.map((b) => `${b.type}:${(b.construction ?? 0) > 0 ? 'c-' : ''}${b.idleReason || 'ok'}`),
    });
  };
  const step = G.advanceGameSeconds;
  G.advanceGameSeconds = (n) => { step(n); if (n > 0) rec.sample(); };
  window.__rec = rec;
  rec.sample(); // the landing: the stock the player starts with
}

// ── what-ifs: a number changed in the module as vite serves it, this browser only; no file is touched ──
const WHATIF = opt('whatif', '').split('+').filter(Boolean);
const EDITS = {
  data: ['balance', [[/(LAB_DATA = \{\s*base:\s*)0\.3\b/, '$10.45'], [/(DC_DATA_PER_S = )1\b/, '$11.5']]], // research data ×1.5
  parts: ['buildings', [[/(id:\s*["']partsFab["'],)/, '$1 unlockedFromStart: true,']]], // the Parts Fabricator from landing
};

const h = await boot({ port: 5302, width: 640, height: 400 });
const results = [];
const applied = new Set();
for (const file of ['balance', 'buildings']) {
  const edits = WHATIF.filter((w) => EDITS[w][0] === file).flatMap((w) => EDITS[w][1].map((e) => [w, ...e]));
  if (!edits.length) continue;
  await h.page.route(new RegExp(`/src/data/${file}\\.ts(\\?.*)?$`), async (route) => {
    const resp = await route.fetch();
    let body = await resp.text();
    for (const [w, find, repl] of edits) if (find.test(body)) { body = body.replace(find, repl); applied.add(`${w}:${find}`); }
    await route.fulfill({ response: resp, body });
  });
}
try {
  // pause the moment the debug API attaches, so a run starts at the same game-second however long the page took
  await h.page.addInitScript(() => {
    let g;
    Object.defineProperty(window, '__game', { configurable: true, get: () => g, set: (v) => { g = v; v.setPaused(true); } });
  });
  for (const run of RUNS) for (const seed of SEEDS) {
    const t0 = Date.now();
    const q = run.faction ? `debug&nolock&lowfx&seed=${seed}&site=${run.site}&faction=${run.faction}`
      : `debug&nolock&lowfx&seed=${seed}&site=${run.site}${run.exp === 'robotic' ? '&exp=robotic' : ''}`;
    await h.page.goto(`${h.base}?${q}`);
    await h.page.waitForFunction(() => window.__game !== undefined && window.__game.getState() !== null, null, { timeout: 90_000 });
    await h.page.evaluate(() => { window.__game.setPaused(true); window.__game.advanceGameSeconds(0); });
    const wanted = WHATIF.reduce((n, w) => n + EDITS[w][1].length, 0);
    if (applied.size !== wanted) throw new Error(`what-if: ${applied.size} of ${wanted} edits applied`);
    if (!BARE) await h.page.evaluate(installRec);
    await h.page.evaluate(`(${bot})(${JSON.stringify({ ...run, seed, pick: {}, fleet: true, auto: false, saversEarly: false, destiny: 'natural', picks: '', replaceStep: true, hazards: true, flares: 'on', flarePolicy: 'reasonable' })})`);
    let r;
    for (let m = 0; m < MINUTES; m += 10) {
      r = await h.page.evaluate((n) => window.__bot.step(n), Math.min(10, MINUTES - m));
      if (r.firstLight || r.defeat) break;
    }
    const out = await h.page.evaluate(() => {
      const log = window.__bot.report();
      const rec = window.__rec ?? { rows: [] };
      return {
        firstLight: log.firstLight, eraOpen: log.eraOpen, techs: log.techs, blockedBy: log.acc.blockedBy, goodsBy: log.acc.goodsBy,
        deaths: log.hazards.deaths.length, defeat: log.final.defeat, finalRes: log.final.resources, produced: log.final.stats.produced,
        buildings: log.final.buildings, outposts: log.final.outposts, t: log.final.t, era: log.final.era,
        rows: rec.rows, first: rec.first, costSeen: rec.costSeen, maker: rec.maker,
        hubs: window.__game.getHubs(), deposits: window.__game.getDeposits(), actions: log.actions, gameLog: (window.__game.getState().log ?? []).map((e) => [Math.round(e.at), e.kind, e.text]),
      };
    });
    results.push({ run: { ...run, seed, whatif: WHATIF.join('+') }, ...out });
    const min = (x) => (x == null ? '-' : (x / 60).toFixed(1));
    console.log(`${run.site}:${run.exp}:${run.policy}${run.faction ? `:${run.faction}` : ''} seed ${seed} · first light ${min(out.firstLight)} · era ${out.era} at ${min(out.t)} · ` +
      `eras ${Object.values(out.eraOpen).map(min).join('/')} · ${out.rows.length} samples · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (h.errors.length) { console.log('  page messages:', h.errors.slice(0, 4)); h.errors.length = 0; }
    if (OUT) writeFileSync(OUT, JSON.stringify(results));
  }
} finally {
  await h.close();
}
