// Checks on the territory mock-up: every prospect is drawn, and no two pieces of text on the Moon overlap.
import { boot, HERE, REPO } from './lib.mjs';
const PAGE = HERE.slice(REPO.length + 1) + '/r2-moon-map.html';
for (const [name, w, h_, q] of [['desk', 1600, 900, 'view=desk'], ['tall', 390, 844, 'view=tall'], ['tall-far', 390, 844, 'view=tall&side=far&sel=moscow'], ['tall-pole', 390, 844, 'view=tall&side=pole&sel=shoemaker'], ['wide', 844, 390, 'view=wide']]) {
  const h = await boot({ port: 5303, width: w, height: h_ });
  try {
    h.page.on('console', (m) => { if (m.type() === 'error') console.log('  console', m.text(), m.location().url); });
    await h.page.goto(`${h.base}${PAGE}?${q}`, { waitUntil: 'commit' });
    await h.page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 280_000 });
    const r = await h.page.evaluate(() => {
      const ids = new Set([...document.querySelectorAll('svg.ov [data-p]')].map((e) => e.dataset.p));
      const texts = [...document.querySelectorAll('svg.ov text')].map((t) => ({ t: t.textContent, r: t.getBoundingClientRect() }));
      const hits = [];
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].r, b = texts[j].r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 2 && oy > 3) hits.push(`${texts[i].t} x ${texts[j].t} (${Math.round(ox)}x${Math.round(oy)})`);
      }
      const off = texts.filter((t) => t.r.left < 0 || t.r.right > innerWidth || t.r.top < 0 || t.r.bottom > innerHeight).map((t) => t.t);
      const clipped = [...document.querySelectorAll('.panel')].filter((p) => p.scrollHeight > p.clientHeight + 1).length;
      const panels = [...document.querySelectorAll('.panel')].map((p) => p.getBoundingClientRect());
      let touching = 0;
      for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) if (Math.min(panels[i].right, panels[j].right) > Math.max(panels[i].left, panels[j].left) && Math.min(panels[i].bottom, panels[j].bottom) > Math.max(panels[i].top, panels[j].top)) touching++;
      return { prospects: ids.size, texts: texts.length, hits, off, clipped, touching };
    });
    console.log(name, JSON.stringify(r));
  } finally { await h.close(); }
}
