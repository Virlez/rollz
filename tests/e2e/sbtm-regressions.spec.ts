import { expect, test } from './support/test';
import { RollzApp } from './support/rollz-app';
import { mockRandomOrg } from './support/test-helpers';

test('cold WASM loading failure is visible and retry recovers once the network succeeds', async ({ page }) => {
  await page.route('**/vendor/rollz-core/pkg/rollz_core_bg.wasm', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto('/');
  await expect(page.locator('#startup-error')).toBeVisible();
  await expect(page.locator('#roll-btn')).toBeDisabled();
  await page.unroute('**/vendor/rollz-core/pkg/rollz_core_bg.wasm');
  await mockRandomOrg(page, [4]);
  await page.locator('#startup-retry').click();
  await expect(page.locator('body')).toHaveAttribute('data-rollz-ready', 'true');
  await expect(page.locator('#startup-error')).toBeHidden();
  const app = new RollzApp(page);
  await app.rollFormula('1d6+2');
  await expect(app.resultTotal).toHaveText('6');
});

test('the Rollz service worker does not delete another application cache', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  // Prepare an unrelated cache at the same origin before visiting Rollz.
  await page.route('**/seed-cache', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Cache setup</title>' }));
  await page.goto('/seed-cache');
  await page.evaluate(async () => { const cache = await caches.open('another-pwa'); await cache.put('/unrelated-test', new Response('preserve')); });
  const app = new RollzApp(page);
  await app.goto();
  // Controller activation reloads the document; tolerate that expected navigation.
  await expect.poll(async () => {
    try { return await page.evaluate(() => Boolean(navigator.serviceWorker.controller)); } catch { return false; }
  }).toBe(true);
  await expect.poll(async () => {
    try { return await page.evaluate(async () => (await caches.match('/unrelated-test'))?.text()); } catch { return undefined; }
  }).toBe('preserve');
});

test('failed startup removes only broken Rollz runtime responses from an old cache', async ({ page }) => {
  await page.route('**/seed-runtime-cache', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Cache setup</title>' }));
  await page.goto('/seed-runtime-cache');
  await page.evaluate(async () => {
    const cache = await caches.open('rollz-shell-legacy');
    await cache.put('/vendor/rollz-core/pkg/rollz_core_bg.wasm', new Response('unavailable', { status: 503 }));
    await cache.put('/js/app.js', new Response('export {};', { headers: { 'Content-Type': 'text/javascript' } }));
    const unrelated = await caches.open('unrelated-cache');
    await unrelated.put('/vendor/rollz-core/pkg/rollz_core_bg.wasm', new Response('unrelated', { status: 503 }));
    localStorage.setItem('rollz_history', JSON.stringify([{ formula: '1d6', total: '4', breakdown: '[4]', timestamp: 1 }]));
  });
  await page.route('**/vendor/rollz-core/pkg/rollz_core_bg.wasm', route => route.fulfill({ status: 503, body: 'unavailable' }));
  await page.goto('/');
  await expect(page.locator('#startup-error')).toBeVisible();
  await expect(page.locator('#startup-retry')).toBeEnabled();
  const inspection = await page.evaluate(async () => {
    const old = await caches.open('rollz-shell-legacy');
    return { broken: Boolean(await old.match('/vendor/rollz-core/pkg/rollz_core_bg.wasm')), valid: Boolean(await old.match('/js/app.js')),
      unrelated: Boolean(await (await caches.open('unrelated-cache')).match('/vendor/rollz-core/pkg/rollz_core_bg.wasm')) };
  });
  expect(inspection).toEqual({ broken: false, valid: true, unrelated: true });
  await page.unroute('**/vendor/rollz-core/pkg/rollz_core_bg.wasm');
  await page.locator('#startup-retry').click();
  await expect(page.locator('body')).toHaveAttribute('data-rollz-ready', 'true');
  await expect(page.locator('.history-total')).toHaveText('4');
});

