/** Saves on a computer (core/game.ts, core/save.ts): a base is in the save
 *  slot from the moment it lands, and closing or reloading the page keeps what
 *  happened since the last autosave. Touch mode's saves: touch.spec.ts. */
import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window { __game?: any }
}

const TITLE = '/?debug&seed=42';
const SYNC_KEY = 'mbb-save-v1-sync';

const landed = (page: Page) => page.waitForFunction(() => {
  try { return !!window.__game?.getState(); } catch { return false; }
});

/** Land from the title screen, as a player does (no ?site in the address). */
async function land(page: Page) {
  await page.goto(TITLE);
  await page.locator('.site-card', { hasText: 'ILMENITE' }).click();
  await page.locator('#btn-land').click();
  await page.locator('#btn-launch-exp').click();
  await landed(page);
}

/** Continue from the title screen; the base's state. */
async function continueBase(page: Page) {
  await expect(page.locator('#btn-continue')).toBeVisible();
  await page.locator('#btn-continue').click();
  await landed(page);
  return page.evaluate(() => window.__game.getState());
}

const build = async (page: Page) => {
  expect(await page.evaluate(() => window.__game.placeBuilding('solar', 132, 126))).toBe(true);
  await page.evaluate(() => window.__game.advanceGameSeconds(5));
  return page.evaluate(() => window.__game.getState().simTime as number);
};

/** more time on a base that already has its Solar Array: the sim's clock then */
const build2 = async (page: Page) => {
  await page.evaluate(() => window.__game.advanceGameSeconds(40));
  return page.evaluate(() => window.__game.getState().simTime as number);
};

const types = (state: any) => (state.buildings as { type: string }[]).map((b) => b.type);

/** what another tab being in front does to this one; `false` hands the page's
 *  visibility back to the browser, so a later reload reads it for real */
const setHidden = (page: Page, hidden: boolean) => page.evaluate((h) => {
  if (h) {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  } else {
    delete (document as any).hidden;
    delete (document as any).visibilityState;
  }
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

/** the database's save; read only once the game has opened its database */
const stored = (page: Page) => page.evaluate(() => new Promise<any>((resolve) => {
  const open = indexedDB.open('keyval-store');
  open.onsuccess = () => {
    const get = open.result.transaction('keyval').objectStore('keyval').get('mbb-save-v1');
    get.onsuccess = () => resolve(get.result ?? null);
    get.onerror = () => resolve(null);
  };
  open.onerror = () => resolve(null);
}));

const copy = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), SYNC_KEY);

test('a base reloaded right after landing is still there', async ({ page }) => {
  await land(page);
  await page.reload();
  const s = await continueBase(page);
  expect(types(s)).toContain('lander');
});

test('what was built since the last autosave survives a reload', async ({ page }) => {
  await land(page);
  const simTime = await build(page);
  await page.reload();
  const s = await continueBase(page);
  expect(types(s)).toContain('solar');
  expect(s.simTime).toBeGreaterThanOrEqual(simTime - 1);
  // and again on the continued base
  const later = await build2(page);
  await page.reload();
  expect((await continueBase(page)).simTime).toBeGreaterThanOrEqual(later - 1);
});

test('what was built since the last autosave survives closing the tab', async ({ page, context }) => {
  await land(page);
  const simTime = await build(page);
  const closed = page.waitForEvent('close');
  await page.close({ runBeforeUnload: true });
  await closed;
  const again = await context.newPage();
  await again.goto(TITLE);
  const s = await continueBase(again);
  expect(types(s)).toContain('solar');
  expect(s.simTime).toBeGreaterThanOrEqual(simTime - 1);
});

test('a new base is in the save slot without the page going anywhere', async ({ page }) => {
  await land(page);
  await expect.poll(() => stored(page)).not.toBeNull();
});

test('the landing save leaves the button of the descent alone', async ({ page }) => {
  await land(page);
  await expect.poll(() => stored(page)).not.toBeNull();
  // the title screen is hidden by now; the save must not redraw its button back to "Land"
  await expect(page.locator('#btn-launch-exp')).toContainText('DESCENDING…');
});

test('switching to another tab writes a copy at once; a page already hidden writes no more as it goes', async ({ page }) => {
  await land(page);
  await build(page);
  await setHidden(page, true);
  const first = await copy(page);
  expect(types(first.state ?? first.player)).toContain('solar');
  // an old tab in the background closes later: it must not stamp its old game over a newer one. A hidden page gets
  // no second visibilitychange, and on a computer pagehide saves nothing
  await page.waitForTimeout(20);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
  expect((await copy(page)).savedAt).toBe(first.savedAt);
});

// Only the one page of the game writes the copy on a computer: with a second open, a page leaving does what it did
// before the copy existed, so neither can stamp its own game over the other's.

/** Close a tab the way the browser does, its closing events and all. */
const closeTab = async (tab: Page) => {
  const closed = tab.waitForEvent('close');
  await tab.close({ runBeforeUnload: true });
  await closed;
};

test('with the game open in a second tab, neither page writes the copy as it leaves', async ({ page, context }) => {
  await land(page);
  const other = await context.newPage();
  await other.goto(TITLE);
  await continueBase(other);
  await setHidden(page, true);
  expect(await copy(page)).toBeNull();
  await setHidden(other, true);
  expect(await copy(page)).toBeNull();
});

test('after the second tab has closed, a reloaded page writes the copy again', async ({ page, context }) => {
  await land(page);
  const other = await context.newPage();
  await other.goto(TITLE);
  await closeTab(other);
  // the closed tab's lock is let go: a page starting now is the one page
  await expect.poll(() => page.evaluate(async () =>
    (await navigator.locks.query()).held!.filter((l) => l.name === 'mbb-save-v1-page').length)).toBe(1);
  await page.reload();
  await continueBase(page);
  const simTime = await build(page);
  await setHidden(page, true);
  const left = await copy(page);
  expect(types(left.state ?? left.player)).toContain('solar');
  await setHidden(page, false);
  await page.reload();
  expect((await continueBase(page)).simTime).toBeGreaterThanOrEqual(simTime - 1);
});

test('a ?site= start over a saved base writes no copy over it', async ({ page }) => {
  await land(page);
  await page.reload();
  await expect(page.locator('#btn-continue')).toBeVisible();
  const saved = await copy(page);
  expect(saved).not.toBeNull();
  await page.goto(`${TITLE}&site=southpole`);
  await landed(page);
  await setHidden(page, true);
  expect((await copy(page)).savedAt).toBe(saved.savedAt);
});

test('an ordinary save retires the older copy, so a clock set back cannot rank it the newer', async ({ page }) => {
  await land(page);
  await setHidden(page, true);
  expect(await copy(page)).not.toBeNull();
  await setHidden(page, false);
  await page.evaluate(() => window.__game.save());
  expect(await copy(page)).toBeNull();
});

test('a page brought back from the back/forward cache writes no copy', async ({ page }) => {
  await land(page);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await setHidden(page, true);
  expect(await copy(page)).toBeNull();
});

test('giving up a base erases it, the copy too', async ({ page }) => {
  await land(page);
  await build(page);
  await setHidden(page, true);
  expect(await copy(page)).not.toBeNull();
  await setHidden(page, false);
  await page.keyboard.press('Escape');
  await page.locator('#menu [data-act="new"]').click();
  // the game erases the save, then starts the page over. Wait for that new page: the old one's hidden screen already
  // shows three cards and no Continue
  const startedOver = page.waitForEvent('load');
  await page.locator('#menu-new-yes').click();
  await startedOver;
  await expect(page.locator('#site-screen .site-card')).toHaveCount(3);
  expect(await stored(page)).toBeNull();
  expect(await copy(page)).toBeNull();
  await expect(page.locator('#btn-continue')).toHaveCount(0);
});

// Storage a browser refuses (site data blocked, or localStorage switched off)

/** Save now, from the menu; the menu's note */
async function saveNow(page: Page) {
  await page.keyboard.press('Escape');
  await page.locator('#menu [data-act="save"]').click();
  return page.locator('#menu-note');
}

test('a computer whose localStorage cannot be read still saves to the database', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get: () => null }));
  await land(page);
  await expect.poll(() => stored(page)).not.toBeNull();   // the landing save
  const simTime = await build(page);
  await expect(await saveNow(page)).toContainText('Saved');
  await page.reload();
  const s = await continueBase(page);
  expect(types(s)).toContain('solar');
  expect(s.simTime).toBeGreaterThanOrEqual(simTime - 1);
});

test('with all storage blocked, Save now still finishes', async ({ page }) => {
  // nothing can be stored here, and the menu does not say so (it never has): this only holds that it does not hang
  await page.addInitScript(() => {
    const blocked = () => { throw new DOMException('blocked', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: blocked });
    IDBFactory.prototype.open = blocked;
  });
  await land(page);
  const note = await saveNow(page);
  await expect(note).not.toBeEmpty();
  await expect(note).not.toHaveText('Saving…');
});
