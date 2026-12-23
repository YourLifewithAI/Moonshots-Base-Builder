// PNG shots -> cropped, compressed WebP in ./img
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { HERE, REPO } from './lib.mjs';
const require = createRequire(REPO + '/package.json');
const { chromium } = require('@playwright/test');
mkdirSync(HERE + '/img', { recursive: true });
// name: [source, crop x, y, w, h, out width, quality]
const list = {
  'today': ['gfx-today'], 'today-close': ['gfx-today-close'],
  'g1': ['gfx-richCel'], 'g1-close': ['gfx-richCel-close'], 'g1flat-close': ['gfx-richCelFlat-close'],
  'g2': ['gfx-vacuum'], 'g2-close': ['gfx-vacuum-close'],
  'g3': ['gfx-diorama', 90, 20, 1420, 865], 'g4': ['gfx-console'],
  'pit-before': ['pit-before'], 'pit-shaft': ['pit-shaft'],
  'u1-level': ['u-level'], 'u1-close': ['u-levelClose'],
  'u1-stack': ['u-exploded', 0, 0, 1320, 1100],
  'u2': ['u-cut'], 'u3': ['u-hollows'], 'u4': ['u-voxel'],
};
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const p = await b.newPage();
let total = 0;
for (const [name, [src, x = 0, y = 0, w = 0, h = 0, ow = 1600, q = 0.86]] of Object.entries(list)) {
  const data = 'data:image/png;base64,' + readFileSync(`${HERE}/shots/${src}.png`).toString('base64');
  const out = await p.evaluate(async ([data, x, y, w, h, ow, q]) => {
    const img = new Image(); img.src = data; await img.decode();
    // screenshots may be at device scale 1: crop coordinates are image pixels
    const cw = w || img.width, ch = h || img.height;
    const scale = Math.min(1, ow / cw);
    const c = document.createElement('canvas'); c.width = Math.round(cw * scale); c.height = Math.round(ch * scale);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, x, y, cw, ch, 0, 0, c.width, c.height);
    return { url: c.toDataURL('image/webp', q), w: c.width, h: c.height, iw: img.width, ih: img.height };
  }, [data, x, y, w, h, ow, q]);
  const buf = Buffer.from(out.url.split(',')[1], 'base64');
  writeFileSync(`${HERE}/img/${name}.webp`, buf);
  total += buf.length;
  console.log(name, out.iw + 'x' + out.ih, '->', out.w + 'x' + out.h, Math.round(buf.length / 1024) + ' KB');
}
console.log('total', Math.round(total / 1024), 'KB');
await b.close();
