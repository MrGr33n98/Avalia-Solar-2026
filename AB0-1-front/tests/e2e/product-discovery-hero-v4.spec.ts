import { expect, test } from '@playwright/test';

test.use({ locale: 'pt-BR' });

const art = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="#4279a6"/></svg>');
const campaign = {
  id: 9202, title: 'Campaign fixture', position: 'products_hero',
  image_url: art, image_mobile_url: art,
  creative_mode: 'photo_with_html', sponsored: true,
  link_url: 'https://example.com/campaign', delivery_id: 'hero-fixture',
};
const filters = {
  filters: [], categories: [{ id: 17, name: 'Inversores', slug: 'inversores', products_count: 1 }],
  companies: [], brands: [], price_range: { min: 0, max: 0 },
};

test.describe('Product Discovery Hero V4', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('avalia.locale', 'pt-BR'));
    await page.route(/\/api\/v1\/products(?:\/filters|\?|$)/, route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(route.request().url().includes('/filters') ? filters :
        { data: [], meta: { total: 0, page: 1, per_page: 12, total_pages: 1 } }),
    }));
    await page.route('**/api/v1/banners**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(new URL(route.request().url()).searchParams.get('position') === 'products_hero' ? [campaign] : []),
    }));
  });

  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    test(`background and search remain separate at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/products', { waitUntil: 'domcontentloaded' });
      const hero = page.getByTestId('products-discovery-hero');
      const backdrop = hero.getByTestId('products-hero-campaign');
      const search = hero.getByRole('searchbox');
      await expect(hero).toBeVisible();
      await expect(backdrop).toBeVisible();
      await expect(backdrop.getByTestId('sponsored-badge')).toBeVisible();
      const action = backdrop.getByRole('link');
      const form = hero.getByRole('search');
      const bounds = (await hero.boundingBox())!;
      const media = (await backdrop.boundingBox())!;
      const formRect = (await form.boundingBox())!;
      const linkRect = (await action.boundingBox())!;
      expect(Math.abs(bounds.height - media.height)).toBeLessThanOrEqual(1);
      // Mobile campaign below the search; desktop uses a separate right-side safe zone.
      const separated = linkRect.x >= formRect.x + formRect.width - 1 ||
        linkRect.y >= formRect.y + formRect.height - 1 ||
        linkRect.y + linkRect.height <= formRect.y + 1;
      expect(separated).toBe(true);
      await expect(action).toBeEnabled();
      expect(await hero.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await search.fill('AIKO');
      await search.press('Enter');
      await expect(page).toHaveURL(/search=AIKO/);
      await expect(hero.getByRole('searchbox')).toHaveValue('AIKO');
    });
  }

  test('filtered view keeps search without a full hero campaign', async ({ page }) => {
    await page.goto('/products?category_id=17');
    const hero = page.getByTestId('products-discovery-hero');
    await expect(hero.getByRole('searchbox')).toBeVisible();
    await expect(hero.getByTestId('products-hero-campaign')).toHaveCount(0);
  });

  test('localized listing preserves prefix and category across search', async ({ page }) => {
    test.skip(process.env.I18N_PUBLIC_ROUTES_PREVIEW_ENABLED !== 'true', 'Requires enabled international preview routes');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/products?category_id=17&sort=price_asc');
    const hero = page.getByTestId('products-discovery-hero');
    await expect(hero.getByRole('button', { name: 'Search', exact: true })).toBeVisible();
    await hero.getByRole('searchbox').fill('AIKO');
    await hero.getByRole('searchbox').press('Enter');
    await expect(page).toHaveURL(/\/en\/products\?/);
    await expect(page).toHaveURL(/category_id=17/);
    await expect(page).toHaveURL(/sort=price_asc/);
    await expect(page).toHaveURL(/search=AIKO/);
  });
});
