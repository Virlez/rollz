import { expect, test } from './support/test';
import { RollzApp } from './support/rollz-app';
import { mockRandomOrg } from './support/test-helpers';

test('loads the versioned WASM module and rolls with the installed package', async ({ page }) => {
  const wasmResponse = page.waitForResponse(r => r.url().endsWith('/rollz_core_bg.wasm'));
  await mockRandomOrg(page, [4]);
  const app = new RollzApp(page);
  await app.goto();
  expect((await wasmResponse).ok()).toBe(true);
  await app.rollFormula('1d6+2');
  await expect(app.resultTotal).toHaveText('6');
});

test('offline reload retains the actual WASM engine and explicitly reports crypto fallback', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  const app = new RollzApp(page);
  await app.goto();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.waitForFunction(async () => (await caches.keys()).some(key => key.startsWith('rollz-shell-')));
  await context.setOffline(true);
  try {
    await app.reload();
    await app.rollFormula('1d1+2');
    await expect(app.resultTotal).toHaveText('3');
    await expect(app.resultSourceNote).toContainText('Web Crypto');
    await expect(app.offlineBadge).toBeVisible();
    await expect.poll(() => page.locator('#lang-flag').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.locator('#lang-toggle').click();
    await expect.poll(() => page.locator('#lang-flag').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  } finally {
    await context.setOffline(false);
  }
});
