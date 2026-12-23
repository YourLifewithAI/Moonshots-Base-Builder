// MOCK-UP picture: the warning a player would see when a rival comes to take something.
//   node r2-taking-card.mjs        (needs the unchanged game served at http://127.0.0.1:5312)
// The game screen behind is the real game, driven through ?debug. The card is drawn
// on top by this script only; nothing under src/ is touched.
import { createRequire } from 'node:module';
import { HERE, REPO, openGame } from './lib.mjs';

const require = createRequire(REPO + '/package.json');
const { chromium } = require('@playwright/test');

const OUT = `${HERE}/shots/r2-taking-card.png`;
const BASE = 'http://127.0.0.1:5312/';
const PLAYER = 'accelerationists'; // the Vanguard; the Foundry is then a rival

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
});
try {
  // 1280x720 at 1.25 (Windows' usual 125 % scaling) gives a 1600x900 picture with bigger text.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25 });
  await ctx.addInitScript(() => localStorage.setItem('mbb-settings', JSON.stringify({ tips: false, muted: true })));
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(150_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror ' + String(e)));
  const h = {
    page, base: BASE,
    g: (fn, ...args) => page.evaluate(([f, a]) => window.__game[f](...a), [fn, args]),
    frames: (n = 8) => page.evaluate((k) => new Promise((done) => {
      const f = () => (--k <= 0 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f);
    }), n),
  };

  await openGame(h);
  await page.evaluate(async (player) => {
    const g = window.__game;
    g.selectFaction(player, 'mare');
    g.setPaused(true);
    g.advanceGameSeconds(0);
  }, PLAYER);
  await h.frames(20);

  // ── a small late base ──
  const placed = await page.evaluate(async (player) => {
    const T = await import('/src/data/techs.ts');
    const g = window.__game;
    g.openRoads(true);
    const taken = new Set();
    const side = { 2: 'colony', 3: 'colony', 4: 'colony', 5: 'automation', 6: 'automation', 7: 'automation', 8: 'automation' };
    const stillToDo = ['powerBeaming', 'vonNeumann', 'canisterPress', 'railCapacitors', 'cryocoolerHeads'];
    for (const t of T.TECH_ORDER) {
      const d = T.TECHS[t];
      if (d.track) { if (d.track.side === side[d.track.era]) g.completeTech(t); continue; }
      if (d.band || stillToDo.includes(t)) continue;
      if (d.factions && !d.factions.includes(player)) continue;
      if (d.expeditions && !d.expeditions.includes('human')) continue;
      if (d.exclusive) { if (taken.has(d.exclusive)) continue; taken.add(d.exclusive); }
      g.completeTech(t);
    }
    g.grantResources({ metals: 60000, parts: 20000, silicon: 20000, chips: 10000, regolith: 20000, foils: 500, water: 5000, food: 5000, oxygen: 5000 });
    const list = [['solar', 5], ['battery', 2], ['smelter', 1], ['refinery', 1], ['storageYard', 3], ['habitat', 2], ['lab', 1],
      ['relayMast', 1], ['dataCenter', 1], ['partsFab', 1], ['hydroponics', 1], ['massDriver', 1], ['reactor', 1], ['foilFactory', 1], ['roboticsBay', 1], ['recDome', 1], ['missionOps', 1]];
    const got = {};
    const place = (type) => {
      for (let r = 4; r < 40; r++) for (let dx = -r; dx <= r; dx += 2) {
        for (const [x, z] of [[127 + dx, 127 - r], [127 + dx, 127 + r], [127 - r, 127 + dx], [127 + r, 127 + dx]]) if (g.placeBuilding(type, x, z)) { got[type] = (got[type] || 0) + 1; return; }
      }
    };
    for (const [t, n] of list) for (let i = 0; i < n; i++) place(t);
    g.finishConstruction();
    g.grantPower(500000);
    // on to mid-morning of the next lunar day
    const now = g.getState().simTime;
    g.advanceGameSeconds(Math.ceil((now - 140) / 720) * 720 + 140 - now);
    g.grantPower(500000);
    g.advanceGameSeconds(1);
    return got;
  }, PLAYER);

  const setStocks = (targets) => page.evaluate((t) => {
    const g = window.__game;
    const s = g.getState();
    const d = {};
    for (const [k, v] of Object.entries(t)) d[k] = v - s.resources[k];
    g.grantResources(d);
  }, targets);
  // believable stocks; silicon is high enough that 60 is a tenth of what is above 100
  const stocks = { regolith: 640, metals: 520, silicon: 724, water: 210, oxygen: 520, food: 64, parts: 96, chips: 45, foils: 4 };
  await setStocks(stocks);
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.getState();
    g.grantPower(22000 - s.powerStored);
    g.grantCrew(Math.max(0, 9 - s.crew));
  });
  await h.g('advanceGameSeconds', 30);
  // live through a few lunar days, so the day counter and the objectives look like a late game
  for (let day = 0; day < 5; day++) {
    for (let part = 0; part < 4; part++) {
      await setStocks(stocks);
      await page.evaluate(() => { const g = window.__game; g.grantPower(Math.max(0, 11000 - g.getState().powerStored)); });
      await h.g('advanceGameSeconds', 180);
    }
  }
  // the base launched its first collectors along the way: close the game's "first light" screen with its own button
  await h.frames(30);
  await page.evaluate(() => document.querySelector('#btn-victory-continue')?.click());
  await h.g('setPaused', true);
  await h.g('advanceGameSeconds', 0);
  await h.frames(20);
  // something for "stop researching" to stop
  await page.evaluate(() => { const g = window.__game; g.grantData(400); g.research('powerBeaming'); g.research('canisterPress'); });
  await h.g('advanceGameSeconds', 10);
  await setStocks(stocks);
  await page.evaluate(() => { const g = window.__game; g.grantPower(9400 - g.getState().powerStored); });
  await h.g('advanceGameSeconds', 0);
  await h.frames(90);
  // clear the pile of news lines (their own close button)
  for (let i = 0; i < 40; i++) {
    const more = await page.evaluate(() => { const x = document.querySelector('#alerts .alert-x'); x?.click(); return !!x; });
    if (!more) break;
    await h.frames(3);
  }
  await h.frames(20);

  const state = await page.evaluate(() => {
    const s = window.__game.getState();
    return { silicon: s.resources.silicon, chips: s.resources.chips, cap: s.storageCaps.silicon, crew: s.crew, era: s.era, queue: s.researchQueue, stored: s.powerStored, camera: window.__game.getCamera() };
  });
  const chips = Math.floor(state.chips);

  // ── the mock card, in the game's own panel style (tokens.css, notify.css #hazard-card) ──
  await page.addStyleTag({ content: `
    /* pop-ups that would only add clutter behind the card */
    #race-card, #race-banner, #field-card, #discovery-card, #flare-popup, #tooltip, #pause-veil { display: none !important; }

    /* the card sits a little low, so the swarm meter and the resource chips above it are not cut in half */
    #mk-scrim { position: fixed; inset: 0; z-index: 54; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 58px;
      background: rgba(8, 9, 11, 0.56); font-family: var(--font-ui); color: var(--ink-100); }
    #mk-card { --ft: #e8632b; width: 600px; background: var(--ink-900); border: 1px solid rgba(var(--paper-rgb), 0.35);
      border-top: 4px solid var(--ft); border-radius: var(--radius); box-shadow: 0 18px 60px rgba(0, 0, 0, 0.55); }
    #mk-card .mk-head { display: flex; justify-content: space-between; align-items: center; padding: 8px 26px;
      background: var(--paper); color: var(--ink-900); font-size: 13px; line-height: 18px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    #mk-card .mk-head i { font-style: normal; color: var(--ft); font-size: 17px; margin-right: 8px; }
    #mk-card .mk-body { padding: 16px 26px 16px; }
    #mk-card .mk-who { display: flex; align-items: center; gap: 12px; font-size: 30px; line-height: 34px; font-weight: 700; color: var(--paper); letter-spacing: 0.02em; }
    #mk-card .mk-who i { font-style: normal; color: var(--ft); font-size: 34px; line-height: 34px; }
    #mk-card .mk-want { margin-top: 6px; font-size: 20px; line-height: 26px; color: var(--ink-050); }
    #mk-card .mk-want b { color: var(--paper); }
    #mk-card .mk-why { margin-top: 8px; font-size: 14px; line-height: 20px; color: rgba(var(--paper-rgb), var(--op-secondary)); }
    #mk-card .mk-clock { margin-top: 14px; display: flex; justify-content: center; align-items: baseline; gap: 10px;
      padding: 9px 0 10px; border-top: var(--hair); border-bottom: var(--hair); font-size: 17px; line-height: 34px; color: var(--ink-050); }
    #mk-card .mk-clock b { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 34px; color: var(--paper); }
    #mk-card .mk-clock span { color: rgba(var(--paper-rgb), var(--op-secondary)); }
    #mk-card .mk-choices { margin-top: 14px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    #mk-card .mk-btn { display: flex; flex-direction: column; text-align: left; padding: 0; overflow: hidden; cursor: pointer;
      font-family: var(--font-ui); color: var(--ink-100); background: var(--ink-700); border: 1px solid rgba(var(--paper-rgb), 0.32); border-radius: var(--radius); }
    #mk-card .mk-name { display: block; padding: 10px 4px 9px; text-align: center; white-space: nowrap; background: var(--ink-500); color: var(--paper);
      font-size: 14px; line-height: 18px; font-weight: 700; letter-spacing: 0.02em; text-transform: uppercase; }
    #mk-card .mk-price { display: block; padding: 10px 12px 10px; min-height: 80px; font-size: 14px; line-height: 20px; }
    #mk-card .mk-price b { display: block; font-size: 15px; color: var(--paper); margin-bottom: 2px; }
    #mk-card .mk-get { display: block; margin-top: auto; padding: 9px 12px 10px; border-top: var(--hair); font-size: 14px; line-height: 20px; }
    #mk-card .mk-get small { display: block; font-size: 11px; line-height: 15px; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(var(--paper-rgb), 0.62); }
    #mk-card .mk-get b { display: block; font-size: 17px; line-height: 22px; color: var(--paper); white-space: nowrap; }
    #mk-card .mk-safe { margin-top: 14px; text-align: center; font-size: 13px; line-height: 18px; color: rgba(var(--paper-rgb), 0.66); }

    #mk-tag { position: fixed; right: 16px; bottom: 16px; z-index: 70; padding: 5px 12px; border-radius: 2px;
      background: #ffd21e; color: #111; font: 700 14px/18px var(--font-ui); letter-spacing: 0.1em; }
  ` });
  await page.evaluate((chipsHave) => {
    const scrim = document.createElement('div');
    scrim.id = 'mk-scrim';
    scrim.innerHTML = `
      <div id="mk-card">
        <div class="mk-head"><span><i>⚑</i>Rival warning</span><span>Nothing has been taken yet</span></div>
        <div class="mk-body">
          <div class="mk-who"><i>⚙</i>The Foundry</div>
          <div class="mk-want">wants <b>60 silicon</b> from your stockpile</div>
          <div class="mk-why">Why you: you lead the race, and their drone saw a nearly full silicon store.</div>
          <div class="mk-clock">They arrive in <b>4:00</b><span>· game paused</span></div>
          <div class="mk-choices">
            <button class="mk-btn">
              <span class="mk-name">Stall them</span>
              <span class="mk-price"><b>Free</b>Rovers stand guard: building stops for 4&nbsp;minutes.</span>
              <span class="mk-get"><small>They get</small><b>Half: 30 silicon</b></span>
            </button>
            <button class="mk-btn">
              <span class="mk-name">Change the locks</span>
              <span class="mk-price"><b>Costs 5 chips</b>You have ${chipsHave}.</span>
              <span class="mk-get"><small>They get</small><b>Nothing</b></span>
            </button>
            <button class="mk-btn">
              <span class="mk-name">Let them</span>
              <span class="mk-price"><b>Nothing to pay</b>Building and chips are left alone.</span>
              <span class="mk-get"><small>They get</small><b>All 60 silicon</b></span>
            </button>
          </div>
          <div class="mk-safe">Water, oxygen, food, power, crew, spare parts, buildings and your home area can never be taken.</div>
        </div>
      </div>`;
    document.body.appendChild(scrim);
    const tag = document.createElement('div');
    tag.id = 'mk-tag';
    tag.textContent = 'MOCK-UP';
    document.body.appendChild(tag);
  }, chips);

  // the game's smallest labels (9–10 px) are lifted to 13 px in the finished picture
  const lifted = await page.evaluate(() => {
    let n = 0;
    for (const el of document.querySelectorAll('#ui-root *, #mk-scrim *')) {
      if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 10.4) { el.style.fontSize = '10.4px'; n++; }
    }
    return n;
  });
  await h.frames(30);
  await page.screenshot({ path: OUT });

  // checks: smallest text in picture pixels, and whether anything in the card spills out of its box
  const check = await page.evaluate(() => {
    let min = 1e9;
    for (const el of document.querySelectorAll('#ui-root *, #mk-scrim *, #mk-tag')) {
      if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      if (![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
      min = Math.min(min, parseFloat(getComputedStyle(el).fontSize) * window.devicePixelRatio);
    }
    const card = document.querySelector('#mk-card').getBoundingClientRect();
    const spill = [...document.querySelectorAll('#mk-card *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.className);
    const names = [...document.querySelectorAll('#mk-card .mk-name')].map((e) => [e.getBoundingClientRect().height, e.scrollWidth, e.clientWidth]);
    const whyHeight = document.querySelector('#mk-card .mk-why').getBoundingClientRect().height;
    return { whyHeight, names, minTextPx: min, spill, card: { x: card.x, y: card.y, w: card.width, h: card.height } };
  });
  const boxes = await page.evaluate(() => Object.fromEntries(['#swarm-meter', '#palette .items', '#palette .cats', '#hud-left', '#era-chip', '#milestones', '#mk-card'].map((q) => {
    const r = document.querySelector(q)?.getBoundingClientRect();
    return [q, r && [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]];
  })));
  const overlays = await page.evaluate(() => ['#victory-screen', '#verdict-screen', '#era-banner', '#hazard-card', '#menu'].filter((q) => { const e = document.querySelector(q); return e && e.getClientRects().length; }));
  console.log(JSON.stringify({ placed, state, lifted, check, boxes, overlays, errors }));
} finally {
  await browser.close();
}
