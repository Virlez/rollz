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

test('the Rollz service worker does not delete another application cache', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  // Prepare an unrelated cache at the same origin before visiting Rollz.
  // Keep the other application's document alive, as in an actual multi-PWA origin.
  // WebKit's ephemeral context drops cache entries on the last document navigation.
  const seed = await context.newPage();
  await seed.goto('/favicon.svg');
  await seed.evaluate(async () => { const cache = await caches.open('another-pwa'); await cache.put('/unrelated-test', new Response('preserve')); });
  expect(await seed.evaluate(async () => (await caches.match('/unrelated-test'))?.text())).toBe('preserve');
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

test('editing a focused formula and pressing Enter during a pending roll cannot start a second request', async ({ page }) => {
  const sides: string[] = [];
  let release!: () => void;
  const firstPending = new Promise<void>(resolve => { release = resolve; });
  await page.route(/random\.org\/integers/, async route => {
    sides.push(new URL(route.request().url()).searchParams.get('max')!);
    if (sides.length === 1) await firstPending;
    await route.fulfill({ status: 200, contentType: 'text/plain', body: '4\n' });
  });
  const app = new RollzApp(page);
  await app.goto();
  await app.fillFormula('1d6');
  await app.formulaInput.press('Enter');
  try {
    await expect(page.locator('#spinner-overlay')).toBeVisible();
    await app.formulaInput.press('Control+a');
    await page.keyboard.type('1d8');
    await expect(app.rollButton).toBeDisabled();
    await page.keyboard.press('Enter');
    expect(sides).toEqual(['6']);
  } finally { release(); }
  await expect(app.resultTotal).toHaveText('4');
  await expect(app.rollButton).toBeEnabled();
  await app.roll();
  expect(sides).toEqual(['6', '8']);
  await expect(page.locator('.history-entry')).toHaveCount(2);
});

test('sequential rolls in two tabs retain both history entries and keep both views current', async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await mockRandomOrg(first, [3]);
  await mockRandomOrg(second, [5]);
  const a = new RollzApp(first), b = new RollzApp(second);
  await a.goto(); await b.goto();
  await a.rollFormula('1d4');
  await expect(second.locator('.history-entry')).toHaveCount(1);
  await b.rollFormula('1d8');
  await expect(first.locator('.history-entry')).toHaveCount(2);
  await a.reload();
  await expect(first.locator('.history-total')).toHaveText(['5', '3']);
});

test('an unavailable persistent history store does not discard in-session rolls', async ({ page }) => {
  await mockRandomOrg(page, [3, 5]);
  const app = new RollzApp(page);
  await app.goto();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'rollz_history') throw new DOMException('quota', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await app.rollFormula('1d4');
  await app.rollFormula('1d8');
  await expect(page.locator('.history-total')).toHaveText(['5', '3']);
});

test('failed startup removes only broken Rollz runtime responses from an old cache', async ({ page, context }) => {
  const seed = await context.newPage();
  await seed.goto('/favicon.svg');
  await seed.evaluate(async () => {
    const cache = await caches.open('rollz-shell-legacy');
    await cache.put('/vendor/rollz-core/pkg/rollz_core_bg.wasm', new Response('unavailable', { status: 503 }));
    await cache.put('/js/app.js', new Response('export {};', { headers: { 'Content-Type': 'text/javascript' } }));
    const unrelated = await caches.open('unrelated-cache');
    await unrelated.put('/vendor/rollz-core/pkg/rollz_core_bg.wasm', new Response('unrelated', { status: 503 }));
    localStorage.setItem('rollz_history', JSON.stringify([{ formula: '1d6', total: '4', breakdown: '[4]', timestamp: 1 }]));
  });
  expect(await seed.evaluate(async () => {
    const old = await caches.open('rollz-shell-legacy');
    const unrelated = await caches.open('unrelated-cache');
    return [Boolean(await old.match('/vendor/rollz-core/pkg/rollz_core_bg.wasm')),Boolean(await old.match('/js/app.js')),Boolean(await unrelated.match('/vendor/rollz-core/pkg/rollz_core_bg.wasm'))];
  })).toEqual([true, true, true]);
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

test('a history entry saved as a favorite retains the pressed star after reload', async ({ page }) => {
  await mockRandomOrg(page, [4]);
  const app = new RollzApp(page);
  await app.goto();
  await app.rollFormula('1d6');
  await app.saveHistoryFavorite(0);
  await expect(app.historyFavoriteButton(0)).toHaveAttribute('aria-pressed', 'true');
  await app.reload();
  await expect(app.favoriteCategories).toHaveCount(1);
  await expect(app.historyFavoriteButton(0)).toHaveAttribute('aria-pressed', 'true');
});
