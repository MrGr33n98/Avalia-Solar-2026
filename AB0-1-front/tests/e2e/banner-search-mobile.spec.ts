import { test, expect } from '@playwright/test';

const bannerPayload = [
  {
    id: 902,
    title: 'Oferta patrocinada na busca',
    alt_text: 'Oferta de energia solar',
    image_url: '/images/home-hero-avalia-solar-1330x230.webp',
    link_url: 'https://example.com/oferta',
    position: 'search_top',
    sponsored: true,
    active: true,
    width: 1200,
    height: 180,
  },
];

test.describe('Placement search_top em viewport mobile', () => {
  test('renderiza banner, registra impressão e não cria overflow', async ({ page }) => {
    const impressionRequests: string[] = [];

    await page.route('**/api/v1/banners**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(bannerPayload),
      });
    });
    await page.route('**/api/v1/banner_events**', async (route) => {
      impressionRequests.push(route.request().postData() || '');
      await route.fulfill({ status: 202, body: JSON.stringify({ accepted: true }) });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/search?q=solar', { waitUntil: 'domcontentloaded' });

    await expect(page.getByAltText('Oferta de energia solar')).toBeVisible();
    await expect.poll(() => impressionRequests.length).toBeGreaterThan(0);
    expect(impressionRequests.join('\n')).toContain('search_top');
    const toolbar = page.getByTestId('search-results-toolbar');
    await expect(toolbar).toBeVisible();
    const sort = toolbar.getByRole('combobox');
    const filters = toolbar.getByRole('button', { name: 'Filtros' });
    await expect(sort).toBeVisible();
    await expect(filters).toBeVisible();
    const sortBox = await sort.boundingBox();
    const filtersBox = await filters.boundingBox();
    expect(sortBox).not.toBeNull();
    expect(filtersBox).not.toBeNull();
    expect(Math.abs(sortBox!.y - filtersBox!.y)).toBeLessThanOrEqual(2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true);
  });
});
