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
  await expect.poll(() => page.evaluate(() => new Promise<boolean>((resolve) => {
    const open = indexedDB.open('keyval-store');
    open.onsuccess = () => {
      const get = open.result.transaction('keyval').objectStore('keyval').get('mbb-save-v1');
      get.onsuccess = () => resolve(!!get.result);
      get.onerror = () => resolve(false);
    };
    open.onerror = () => resolve(false);
  }))).toBe(true);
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

test('giving up a base erases it, the copy too', async ({ page }) => {
  await land(page);
  await build(page);
  await setHidden(page, true);
  expect(await copy(page)).not.toBeNull();
  await setHidden(page, false);
  await page.keyboard.press('Escape');
  await page.locator('#menu [data-act="new"]').click();
  await page.locator('#menu-new-yes').click();
  await expect(page.locator('#site-screen .site-card')).toHaveCount(3);
  await expect(page.locator('#btn-continue')).toHaveCount(0);
  expect(await copy(page)).toBeNull();
});
