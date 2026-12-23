// When each resource can first be made, and when it is first needed (throwaway).
// Reads src/data through vite's SSR loader: no browser, no port.  node r2-ui-timing.mjs
import { pathToFileURL } from 'node:url';
import { REPO } from './lib.mjs';

const { createServer } = await import(pathToFileURL(REPO + '/node_modules/vite/dist/node/index.js').href);
const server = await createServer({
  root: REPO, configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null, ws: false }, optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const T = await server.ssrLoadModule('/src/data/techs.ts');
  const B = await server.ssrLoadModule('/src/data/buildings.ts');
  const R = await server.ssrLoadModule('/src/data/resources.ts');
  for (const exp of ['human', 'robotic']) {
    const mine = (t) => (!t.expeditions || t.expeditions.includes(exp)) && !t.factions;
    // robotic crews get some techs in a later era
    const techs = T.TECH_ORDER.map((id) => T.TECHS[id]).filter(mine)
      .map((t) => (exp === 'robotic' && t.robotic?.era ? { ...t, era: t.robotic.era } : t));
    // era a building can first stand: from the start, or the earliest tech that unlocks it
    const eraOf = (b) => {
      const by = techs.filter((t) => t.effects.some((f) => f.kind === 'unlock' && f.building === b.id)).map((t) => t.era);
      const gated = exp === 'robotic' && ['habitat', 'hydroponics'].includes(b.id);
      if (b.unlockedFromStart && !gated) return 1;
      return by.length ? Math.min(...by) : null;
    };
    console.log(`\n${exp}: resource | first maker (era) | first needed (era, by what)`);
    for (const rid of R.RESOURCE_ORDER) {
      const builds = Object.values(B.BUILDINGS).filter((b) => !b.retired && !b.faction);
      const makers = builds.filter((b) => (b.outputs[rid] ?? 0) > 0 && !b.unit).map((b) => [eraOf(b), b.name]).filter((x) => x[0]);
      if (rid === 'regolith') makers.push([1, 'Regolith Excavator (with a smelter)']);
      const needs = [];
      for (const b of builds) {
        const e = eraOf(b); if (!e || b.id === 'lander') continue;
        if (b.buildCost[rid]) needs.push([e, `build ${b.name}`]);
        if (b.inputs[rid]) needs.push([e, `run ${b.name}`]);
      }
      for (const t of techs) if (t.costGoods?.[rid]) needs.push([t.era, `research ${t.name}`]);
      if (rid === 'parts') needs.push([1, 'upkeep of every building']);
      // robotic bases get crew only after Human Cohabitation (era 6)
      if (['oxygen', 'water', 'food'].includes(rid)) needs.push(exp === 'human' ? [1, 'crew'] : [6, 'crew, after Human Cohabitation']);
      if (rid === 'foils' || rid === 'launch') needs.push([8, 'swarm launch']);
      const min = (xs) => (xs.length ? xs.reduce((a, b) => (b[0] < a[0] ? b : a)) : ['-', '-']);
      const m = min(makers), n = min(needs);
      console.log(`${rid} | ${m[0]} ${m[1]} | ${n[0]} ${n[1]}`);
    }
  }
} finally {
  await server.close();
}
