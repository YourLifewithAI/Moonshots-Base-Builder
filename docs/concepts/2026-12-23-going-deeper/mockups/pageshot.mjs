// Open the built page from disk (file://, offline) and screenshot it.
//   node pageshot.mjs ../index.html shots/page
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../../../../package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const [file, prefix] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const context = await b.newContext({ viewport: { width: 1280, height: 720 }, offline: true });
const page = await context.newPage();
const bad = [];
page.on('pageerror', (e) => bad.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
page.on('request', (r) => { if (/^https?:/.test(r.url())) bad.push('network ' + r.url()); });
await page.goto(pathToFileURL(file).href);
await page.waitForLoadState('load');
const info = await page.evaluate(async () => {
  const imgs = [...document.images].filter((i) => i.getAttribute('src'));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  return {
    images: imgs.length, broken: imgs.filter((i) => !i.naturalWidth).length,
    height: document.body.scrollHeight,
    summaryBottom: Math.round((document.querySelector('header') ?? document.querySelector('.top')).getBoundingClientRect().bottom),
    overflowX: document.documentElement.scrollWidth - innerWidth,
    sections: [...document.querySelectorAll('section')].map((s) => [s.id, Math.round(s.offsetTop)]),
  };
});
console.log(JSON.stringify(info), bad.length ? bad : 'no errors, no network');
await page.screenshot({ path: `${prefix}-fold.png` });
// full page, in slices that stay readable
const slices = Math.ceil(info.height / 1400);
await page.setViewportSize({ width: 1280, height: 1400 });
for (let i = 0; i < slices; i++) {
  await page.evaluate((y) => scrollTo(0, y), i * 1400);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${prefix}-${String(i).padStart(2, '0')}.png` });
}
console.log('slices', slices);
// phone width
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => scrollTo(0, 0));
await page.waitForTimeout(200);
console.log('phone overflowX', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await page.screenshot({ path: `${prefix}-phone.png` });
await b.close();
