import { test, expect } from '@playwright/test';
import { familySlugs } from '../../components/categories/category-branding';

const base = process.env.PLAYWRIGHT_TEST_BASE_URL;
const viewports = [{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:1440,height:900}];
test.describe('Category branding visual contract (staging)', () => {
  test.skip(!base, 'Set PLAYWRIGHT_TEST_BASE_URL to an approved staging environment.');
  for (const [family, slugs] of Object.entries(familySlugs)) {
    for (const slug of slugs) {
      for (const viewport of viewports) {
        test(family + '/' + slug + ' @ ' + viewport.width, async ({page}) => {
          await page.setViewportSize(viewport);
          await page.goto('/categories/' + slug, {waitUntil:'domcontentloaded'});
          const banner = page.getByTestId('category-branding-banner');
          await expect(banner).toBeVisible();
          await expect(banner).toHaveAttribute('data-branding-family',family);
          const label = banner.getByTestId('category-branding-label');
          await expect(label).toBeVisible();
          const logo = banner.getByAltText('Avalia Solar');
          await expect(logo).toBeVisible();
          await expect.poll(() => logo.evaluate((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0)).toBe(true);
          const photo = banner.locator('picture img');
          await expect(photo).toBeVisible();
          await expect.poll(() => photo.evaluate((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0)).toBe(true);
          const metrics = await banner.evaluate((element) => {
            const root = element.getBoundingClientRect();
            const copy = [...element.querySelectorAll('p, [data-testid="category-branding-label"]')].filter((p) => p.getClientRects().length > 0).map((p) => p.getBoundingClientRect());
            return {height: root.height, left: root.left, right:root.right,
              viewport: document.documentElement.clientWidth,
              clipped: copy.some((p) => p.top < root.top - 1 || p.bottom > root.bottom + 1 || p.right > root.right + 1)};
          });
          expect(metrics.height).toBe(viewport.width < 640 ? 120 : viewport.width < 768 ? 152 : viewport.width < 1024 ? 176 : 196);
          expect(metrics.left).toBeGreaterThanOrEqual(-1);
          expect(metrics.right).toBeLessThanOrEqual(metrics.viewport + 1);
          expect(metrics.clipped).toBe(false);
          await expect(page.getByTestId('category-hero-identity').getByRole('heading',{level:1})).toBeVisible();
        });
      }
    }
  }
});
