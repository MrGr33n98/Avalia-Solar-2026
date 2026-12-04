import { expect, test } from '@playwright/test';

const companies = [
  { id: 71001, slug: 'e2e-kaju-layout', name: 'Kaju Energia Solar e Soluções Fotovoltaicas', city: 'Florianópolis', state: 'SC', rating_avg: 0, rating_count: 0, verified: true, status: 'active' },
  { id: 71002, slug: 'e2e-atthos-layout', name: 'Atthos Energy', city: 'Florianópolis', state: 'SC', rating_avg: 4.5, rating_count: 8, verified: false, status: 'active' },
];

test('active compare: same-row actions, identity alignment and progressive criteria', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: ShareData) => {
        document.documentElement.dataset.compareSharedUrl = data.url || '';
      },
    });
  });
  await page.route(/\/companies(?:\/by_slug\/[^/?]+|\?.*)$/, async (route) => {
    const url = new URL(route.request().url());
    const headers = {
      'access-control-allow-origin': route.request().headers().origin || 'http://localhost:3000',
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const slug = url.pathname.split('/').pop();
    const company = companies.find((item) => item.slug === slug);
    await route.fulfill({ status: 200, headers, contentType: 'application/json',
      body: JSON.stringify(company ? { company } : companies) });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/compare?companies=e2e-kaju-layout,e2e-atthos-layout', { waitUntil: 'domcontentloaded' });
  const toolbar = page.getByTestId('compare-active-toolbar');
  await expect(toolbar).toBeVisible();
  const clear = toolbar.getByRole('button', { name: 'Limpar comparação' });
  const share = toolbar.getByRole('button', { name: 'Compartilhar comparação' });
  const headers = page.getByTestId('compare-company-header');
  await expect(headers).toHaveCount(2);

  for (const width of [320, 360, 375, 390, 414, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(toolbar).toBeVisible();
    const geometry = await toolbar.evaluate((element) => {
      const actions = element.querySelector('[data-testid="compare-active-actions"]')!;
      const [clear, share] = Array.from(actions.querySelectorAll('button')).map((button) => button.getBoundingClientRect());
      const title = element.querySelector('h2')!.getBoundingClientRect();
      const area = element.getBoundingClientRect();
      const locations = Array.from(document.querySelectorAll('[data-testid="compare-company-location"]')).map((item) => item.getBoundingClientRect());
      const ratings = Array.from(document.querySelectorAll('[data-testid="compare-company-rating"]')).map((item) => item.getBoundingClientRect());
      return {
        actionCenters: Math.abs((clear.top + clear.height / 2) - (share.top + share.height / 2)),
        shareHeight: share.height, shareWidth: share.width,
        clearHeight: clear.height, clearWidth: clear.width,
        titleRight: title.right, clearLeft: clear.left, clearRight: clear.right,
        shareLeft: share.left, shareRight: share.right, toolbarRight: area.right,
        locationDelta: Math.abs(locations[0].top - locations[1].top),
        ratingDelta: Math.abs(ratings[0].top - ratings[1].top),
        pageOverflow: document.documentElement.scrollWidth > innerWidth + 2,
        toolbarOverflow: element.scrollWidth > element.clientWidth + 2,
      };
    });
    expect(geometry.actionCenters, String(width)).toBeLessThanOrEqual(2);
    expect(geometry.titleRight, String(width)).toBeLessThanOrEqual(geometry.clearLeft + 1);
    expect(geometry.clearRight, String(width)).toBeLessThanOrEqual(geometry.shareLeft + 1);
    expect(geometry.shareRight, String(width)).toBeLessThanOrEqual(geometry.toolbarRight + 1);
    expect(geometry.pageOverflow, String(width)).toBe(false);
    expect(geometry.toolbarOverflow, String(width)).toBe(false);
    expect(geometry.locationDelta, String(width)).toBeLessThanOrEqual(2);
    expect(geometry.ratingDelta, String(width)).toBeLessThanOrEqual(2);
    for (const size of [geometry.shareHeight, geometry.shareWidth, geometry.clearHeight, geometry.clearWidth]) {
      expect(size, String(width)).toBeGreaterThanOrEqual(44);
    }
    if (width === 390 || width === 1280) {
      await testInfo.attach('compare-active-' + width, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      });
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const rating = page.getByRole('button', { name: /Avaliação geral/i });
  const trust = page.getByRole('button', { name: /Confiança/i });
  const progress = page.getByRole('progressbar', { name: 'Critérios explorados' });
  await expect(rating).toHaveAttribute('aria-expanded', 'false');
  await expect(trust).toHaveAttribute('aria-expanded', 'false');
  await expect(progress).toHaveAttribute('aria-valuenow', '0');
  await rating.click();
  await expect(progress).toHaveAttribute('aria-valuenow', '1');
  await trust.click();
  await expect(rating).toHaveAttribute('aria-expanded', 'false');
  await expect(progress).toHaveAttribute('aria-valuenow', '2');
  await share.click();
  await expect(page.locator('html')).toHaveAttribute('data-compare-shared-url', /\/compare\?companies=/);
  await clear.click();
  await expect(toolbar).toBeHidden();
});
