import { expect, test } from './support/test';
import { RollzApp } from './support/rollz-app';
import { mockRandomOrg } from './support/test-helpers';
import { startControlledOrigin } from './support/controlled-origin';

test('loads the versioned WASM module and rolls with the installed package', async ({ page }) => {
  const wasmResponse = page.waitForResponse(r => r.url().endsWith('/rollz_core_bg.wasm'));
  await mockRandomOrg(page, [4]);
  const app = new RollzApp(page);
  await app.goto();
  expect((await wasmResponse).ok()).toBe(true);
  await app.rollFormula('1d6+2');
  await expect(app.resultTotal).toHaveText('6');
});

test('offline reload retains the actual WASM engine and explicitly reports crypto fallback', async ({ page, context, browserName }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  // Control experiment: WebKit 26.4 / Playwright setOffline aborts navigation
  // even with a minimal cache-only worker. Use a real server connection loss for
  // the reload on that engine, then browser offline mode for the roll itself.
  const origin = browserName === 'webkit' ? await startControlledOrigin() : null;
  try {
    const app = new RollzApp(page);
    if (origin) {
      // Keep another origin document alive only on WebKit; the normal
      // Chromium/Firefox offline single-tab reload remains unchanged.
      const anchor = await context.newPage();
      await anchor.goto(new URL('favicon.svg', origin.url).href);
      await page.goto(origin.url);
      await expect(page.locator('body')).toHaveAttribute('data-rollz-ready', 'true');
    } else await app.goto();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.waitForFunction(async () => {
      const key = (await caches.keys()).find(key => key.startsWith('rollz-shell-'));
      if (!key) return false;
      const cache = await caches.open(key);
      return Boolean(await cache.match('/index.html', { ignoreSearch: true })) &&
        Boolean(await cache.match('/vendor/rollz-core/pkg/rollz_core_bg.wasm', { ignoreSearch: true }));
    });
    if (origin) origin.disconnect();
    else await context.setOffline(true);
    await app.reload();
    if (origin) expect(origin.rejectedRequests()).toBeGreaterThan(0);
    // Verify assets during the app-origin outage as well as the actual roll.
    await expect.poll(() => page.locator('#lang-flag').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.locator('#lang-toggle').click();
    await expect.poll(() => page.locator('#lang-flag').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    if (origin) await context.setOffline(true);
    await app.rollFormula('1d1+2');
    await expect(app.resultTotal).toHaveText('3');
    await expect(app.resultSourceNote).toContainText('Web Crypto');
    await expect(app.offlineBadge).toBeVisible();
  } finally {
    await context.setOffline(false);
    await origin?.close();
  }
});

// Findings from the exploratory Chromium session: validate behavior at the rendered PWA,
// not only in the provider library. A deterministic Web Crypto draw isolates provenance.
test('an HTTP 200 response outside the requested die bounds uses labelled crypto fallback', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window.crypto, 'getRandomValues', {
    configurable: true,
    value: (values: Uint32Array) => { values.fill(0); return values; },
  }));
  const requests: string[] = [];
  await page.route(/random\.org\/integers/, async route => {
    requests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: 'text/plain', body: '999\n' });
  });
  const app = new RollzApp(page);
  await app.goto();
  await app.rollFormula('1d6');
  await expect(app.resultTotal).toHaveText('1');
  await expect(app.resultSourceNote).toContainText('Web Crypto');
  expect(requests).toHaveLength(1);
  expect(new URL(requests[0]).searchParams.get('max')).toBe('6');
});

test('a mixed true-random and crypto roll is labelled, and a later true-random roll clears the label', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window.crypto, 'getRandomValues', {
    configurable: true,
    value: (values: Uint32Array) => { values.fill(0); return values; },
  }));
  const sides: string[] = [];
  await page.route(/random\.org\/integers/, async route => {
    sides.push(new URL(route.request().url()).searchParams.get('max')!);
    if (sides.length === 2) await route.abort();
    else await route.fulfill({ status: 200, contentType: 'text/plain', body: sides.length === 1 ? '3\n' : '5\n' });
  });
  const app = new RollzApp(page);
  await app.goto();
  await app.rollFormula('1d4+1d6');
  await expect(app.resultTotal).toHaveText('4');
  await expect(app.resultSourceNote).toContainText('Web Crypto');
  expect(sides).toEqual(['4', '6']);
  await app.rollFormula('1d6');
  await expect(app.resultTotal).toHaveText('5');
  await expect(app.resultSourceNote).toBeHidden();
  expect(sides).toEqual(['4', '6', '6']);
});

test('a second click during a pending dice request cannot trigger a duplicate draw', async ({ page }) => {
  let requests = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(/random\.org\/integers/, async route => {
    requests += 1;
    await pending;
    await route.fulfill({ status: 200, contentType: 'text/plain', body: '4\n' });
  });
  const app = new RollzApp(page);
  await app.goto();
  await app.fillFormula('1d6');
  await app.rollButton.click();
  try {
    await expect(app.rollButton).toBeDisabled();
    await expect(page.locator('#spinner-overlay')).toBeVisible();
    await app.rollButton.evaluate((button: HTMLButtonElement) => button.click());
    await expect.poll(() => requests).toBe(1);
  } finally { release(); }
  await expect(app.resultTotal).toHaveText('4');
  await expect(app.rollButton).toBeEnabled();
  await expect(page.locator('#spinner-overlay')).toBeHidden();
  expect(requests).toBe(1);
});

test('a pre-migration history entry without a mode can be loaded and rerolled', async ({ page }) => {
  await mockRandomOrg(page, [5]);
  const app = new RollzApp(page);
  await app.goto();
  await page.evaluate(() => localStorage.setItem('rollz_history', JSON.stringify([
    { formula: '1d6', total: '3', breakdown: '[3]', timestamp: Date.now() },
  ])));
  await app.reload();
  await expect(page.locator('.history-total')).toHaveText('3');
  await page.locator('.history-entry').first().click();
  await expect(app.resultTotal).toHaveText('5');
  await expect(page.locator('.history-entry')).toHaveCount(2);
});
