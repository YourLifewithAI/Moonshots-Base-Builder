// Can the south pole's first smelter keep seven people breathing? Runs today's game through
// ?debug (starting stock granted, power topped up every second) and writes r2-oxygen.txt.
//   node r2-oxygen.mjs            (PORT=nnnn picks another port)
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { boot, openGame, HERE, REPO } from './lib.mjs';

const SEEDS = [42, 7, 1234];
const SETUPS = [
  { id: 'one smelter, its 1 digger (the start)', smelters: 1, extra: 0 },
  { id: 'one smelter, 2 diggers', smelters: 1, extra: 1 },
  { id: 'one smelter, 1 digger, Molten Regolith Electrolysis', smelters: 1, extra: 0, tech: 'moltenElectrolysis' },
  { id: 'two smelters, 1 digger each', smelters: 2, extra: 0 },
];
const LIMIT = 2400;   // game-seconds: 40 minutes at normal speed

const lines = [];
const say = (t) => { lines.push(t); console.log(t); };
const h = await boot({ port: Number(process.env.PORT ?? 5321), width: 900, height: 600 });
try {
  const commit = execSync('git log -1 --format=%h -- src', { cwd: REPO }).toString().trim();
  say(`South pole, crewed start, game code at ${commit}. Times are minutes at normal speed; "need" is what the crew breathe.`);
  say('Food, water and power are topped up, so only oxygen can run short. Share of need is measured from minute 3 to minute 20.');
  say('setup | seed | made, % of need | tank first empty at | crew at minute 40');
  for (const setup of SETUPS) for (const seed of SEEDS) {
    await openGame(h, `debug&nolock&seed=${seed}&site=southpole&exp=human`);
    const r = await h.page.evaluate(async ({ smelters, extra, tech, LIMIT }) => {
      const { CREW } = await import('/src/data/balance.ts');
      const per = CREW.oxygenPerCrew;
      const g = window.__game;
      g.grantResources({ metals: 4000, parts: 4000, silicon: 500, chips: 100 });
      if (tech) g.completeTech(tech);
      const place = (type, r0 = 4) => {
        for (let r = r0; r < 40; r++) for (let dx = -r; dx <= r; dx += 2)
          for (const [x, z] of [[127 + dx, 127 - r], [127 + dx, 127 + r], [127 - r, 127 + dx], [127 + r, 127 + dx]])
            if (g.placeBuilding(type, x, z)) return true;
        return false;
      };
      let placed = 0;
      for (let i = 0; i < smelters; i++) if (place('smelter', 6)) placed++;
      place('solar'); place('solar'); place('solar');
      g.finishConstruction();
      // power, food and water are topped up every second, so only oxygen can run short
      const step = () => { g.grantPower(500000); g.grantResources({ food: 1, water: 1 }); g.advanceGameSeconds(1); };
      step();
      const sm = g.getState().buildings.find((x) => x.type === 'smelter');
      for (let i = 0; i < extra; i++) g.queueUnit(sm.id);
      const crew0 = g.getState().crew;
      let prev = g.getState().resources.oxygen;
      const start = Math.round(prev);
      let made = 0, need = 0, emptyAt = null;
      for (let t = 1; t <= LIMIT; t++) {
        const crew = g.getState().crew;
        step();
        const st = g.getState();
        const o = st.resources.oxygen, cap = st.storageCaps?.oxygen ?? Infinity;
        // made = what the tank gained plus what was breathed; skip seconds spent empty or full
        if (t > 200 && t <= 1200 && o > 0.5 && o < cap - 1) { made += o - prev + crew * per; need += crew * per; }
        prev = o;
        if (emptyAt === null && o <= 0.5) emptyAt = t;
      }
      return { placed, diggers: g.getHubs().units.length, share: need > 0 ? Math.round((100 * made) / need) : null, emptyAt, crew0, crew: g.getState().crew, start };
    }, { ...setup, LIMIT });
    if (r.placed !== setup.smelters) throw new Error(`placed ${r.placed} of ${setup.smelters} smelters`);
    say(`${setup.id} (diggers: ${r.diggers}) | ${seed} | ${r.share ?? 'n/a'}% (tank starts at ${r.start}) | ${r.emptyAt ? (r.emptyAt / 60).toFixed(1) + ' min' : `not in ${LIMIT / 60} min`} | ${r.crew} of ${r.crew0}`);
  }
  const bad = h.errors.filter((e) => e.startsWith('pageerror'));
  if (bad.length) throw new Error(bad[0]);
  writeFileSync(`${HERE}/r2-oxygen.txt`, lines.join('\n') + '\n');
} finally { await h.close(); }
