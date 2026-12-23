// Round-two pictures: PNG shots -> compressed WebP in ./img. Names are what content2.mjs asks for.
//   node webp2.mjs [name ...]     (no names: all whose source exists)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { HERE, REPO } from './lib.mjs';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('@playwright/test');
mkdirSync(HERE + '/img', { recursive: true });
// name: [source png, out width, quality]
const list = {
  'look-compare': ['r2-look-compare', 2000, 0.86],
  'ui-today': ['r2-ui-today-desk-late'], 'ui-mock': ['r2-ui-mock-desk-late'], 'ui-card': ['r2-ui-mock-desk-card'],
  'ui-phone-bar': ['r2-ui-mock-phone-bar'], 'ui-phone-all': ['r2-ui-mock-phone-all'],
  'timing': ['r2-timing', 1600, 0.92],
  'map-mock': ['r2-moon-desktop', 1600, 0.9], 'map-today': ['r2-today-map-moon'],
  'stage1': ['r2-stage1-before-after', 2000, 0.88],
  'floor-plan': ['r2-floor-plan', 1600, 0.9], 'strip-base': ['r2-strip-base'],
  'globe-near': ['r2-globe-near', 1600, 0.9], 'globe-strip': ['r2-globe-strip', 1600, 0.9],
  'taking-card': ['r2-taking-card', 1600, 0.9],
};
const want = process.argv.slice(2);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const p = await b.newPage();
for (const [name, [src, ow = 1600, q = 0.86]] of Object.entries(list)) {
  if (want.length && !want.includes(name)) continue;
  const file = `${HERE}/shots/${src}.png`;
  if (!existsSync(file)) { console.log('MISSING', src); continue; }
  const data = 'data:image/png;base64,' + readFileSync(file).toString('base64');
  const stamp = name.startsWith('ui-') && name !== 'ui-today';
  const out = await p.evaluate(async ([data, ow, q, stamp]) => {
    const img = new Image(); img.src = data; await img.decode();
    const scale = Math.min(1, ow / img.width);
    const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    if (stamp) {
      const s = Math.round(c.width / 62);
      g.font = `800 ${s}px "Segoe UI", sans-serif`;
      const w = g.measureText('MOCK-UP').width + s, h = s * 1.7;
      g.fillStyle = '#ffd21f'; g.fillRect(c.width - w - s, c.height - h - s, w, h);
      g.fillStyle = '#111'; g.textBaseline = 'middle'; g.fillText('MOCK-UP', c.width - w - s / 2, c.height - h / 2 - s);
    }
    return { url: c.toDataURL('image/webp', q), w: c.width, h: c.height };
  }, [data, ow, q, stamp]);
  const buf = Buffer.from(out.url.split(',')[1], 'base64');
  writeFileSync(`${HERE}/img/${name}.webp`, buf);
  console.log(name, out.w + 'x' + out.h, Math.round(buf.length / 1024) + ' KB');
}
await b.close();
