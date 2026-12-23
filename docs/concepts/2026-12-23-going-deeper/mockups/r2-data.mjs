// Dump who makes and who spends each resource, straight from src/data (read only).
// Loads the TS modules through vite's SSR loader: no browser, no server port used.
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { REPO } from './lib.mjs';

const { createServer } = await import(pathToFileURL(REPO + '/node_modules/vite/dist/node/index.js').href);
const out = process.argv[2] || 'r2-data.json';
const server = await createServer({
  root: REPO, configFile: false, logLevel: 'error', appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const load = (p) => server.ssrLoadModule(p);
  const T = await load('/src/data/techs.ts');
  const B = await load('/src/data/buildings.ts');
  const R = await load('/src/data/resources.ts');
  const L = await load('/src/data/lunarMap.ts');
  const A = await load('/src/data/automation.ts');
  const M = await load('/src/data/milestones.ts');
  const H = await load('/src/data/hubs.ts').catch(() => ({}));
  const techs = T.TECH_ORDER.map((id) => {
    const d = T.TECHS[id];
    return {
      id, name: d.name, era: d.era, lane: d.lane, costData: d.costData, costGoods: d.costGoods ?? null,
      requires: d.requires, requiresAny: d.requiresAny ?? null, sites: d.sites ?? null, expeditions: d.expeditions ?? null,
      factions: d.factions ?? null, exclusive: d.exclusive ?? null, track: d.track ?? null, band: d.band ?? null,
      effects: d.effects,
    };
  });
  const buildings = Object.values(B.BUILDINGS).map((b) => ({
    id: b.id, name: b.name, era: b.era, buildCost: b.buildCost, crew: b.crew, powerKW: b.powerKW,
    inputs: b.inputs, outputs: b.outputs, storageKWh: b.storageKWh ?? null, caps: b.caps ?? null,
    upkeepParts: b.upkeepParts, faction: b.faction ?? null, unlockedFromStart: !!b.unlockedFromStart, unit: !!b.unit, retired: !!b.retired,
    moraleDelta: b.moraleDelta ?? null,
  }));
  const extra = {};
  extra.lunarKeys = Object.keys(L);
  for (const k of Object.keys(L)) if (typeof L[k] === 'object') extra[k] = L[k];
  extra.automation = { AUTO: A.AUTO };
  extra.milestones = M.MILESTONES.map((m) => ({ id: m.id, title: m.title, hint: m.hint }));
  extra.hubs = H.HUB ?? null;
  extra.eraGates = T.ERA_GATES ?? null;
  writeFileSync(out, JSON.stringify({ techs, buildings, resources: R.RESOURCES, extra }, null, 1));
  console.log('techs', techs.length, 'buildings', buildings.length, '->', out);
} finally {
  await server.close();
}
