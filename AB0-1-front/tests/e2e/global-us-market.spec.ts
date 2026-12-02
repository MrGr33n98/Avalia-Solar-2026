import { expect, test } from '@playwright/test';

const usOrigin = process.env.PLAYWRIGHT_US_MARKET_ORIGIN;
const brOrigin = process.env.PLAYWRIGHT_BR_MARKET_ORIGIN;
const enabled = process.env.PLAYWRIGHT_GLOBAL_MARKETS_STAGING === 'true' && !!usOrigin && !!brOrigin;

test.describe('Global Markets — opt-in staging contracts', () => {
  test.skip(!enabled, 'Requires explicit BR/US staging origins and opt-in');

  test('US origin serves a localized isolated document and no legacy routes', async ({ page, request }) => {
    const response = await page.goto(usOrigin!);
    expect(response?.status()).toBe(200);
    expect(response?.headers()['cache-control']).toContain('no-store');
    expect(response?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
    await expect(page.getByRole('heading', { name: 'Featured companies' })).toBeVisible();
    await expect(page.getByTestId('country-selector')).toHaveValue('US');
    await expect(page.locator('script[src*="googletagmanager"], script[src*="posthog"]')).toHaveCount(0);
    const manifest = await request.get(new URL('/us-market-manifest.webmanifest', usOrigin!).href);
    if (process.env.PLAYWRIGHT_US_PWA_ENABLED === 'true') {
      expect(manifest.status()).toBe(200);
      expect(await manifest.json()).toMatchObject({ lang: 'en-US', start_url: '/', scope: '/' });
      await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/us-market-manifest.webmanifest');
      expect((await request.get(new URL('/us-market-sw.js', usOrigin!).href)).status()).toBe(200);
    } else {
      expect(manifest.status()).toBe(404);
      await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
    }
    const robots = await request.get(new URL('/robots.txt', usOrigin!).href);
    expect(await robots.text()).toContain('Disallow: /');

    for (const path of ['/companies', '/dashboard', '/api/v1/companies', '/manifest.webmanifest', '/sw.js', '/sitemap.xml']) {
      const denied = await request.get(new URL(path, usOrigin!).href, { maxRedirects: 0 });
      expect(denied.status(), path).toBe(404);
    }
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`US selector and content fit viewport ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(usOrigin!);
      await expect(page.getByTestId('country-selector')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    });
  }

  test('country switch navigates between origins and retains BR isolation', async ({ page, request }) => {
    await page.goto(usOrigin!);
    await page.getByTestId('country-selector').selectOption('BR');
    await expect.poll(() => new URL(page.url()).origin).toBe(new URL(brOrigin!).origin);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    const br = await request.get(brOrigin!);
    expect(br.status()).toBe(200);
  });
});
