import { test, expect } from '@playwright/test';

test.describe('Discovery Grid V3 (flag-enabled staging)', () => {
  test.skip(process.env.NEXT_PUBLIC_COMPANY_DISCOVERY_GRID_V3 !== 'true', 'Requires a V3-enabled frontend build');

  for (const [width, columns] of [[320, 1], [360, 2], [390, 2], [430, 2], [768, 3]] as const) {
    test(`directory at ${width}px: ${columns} columns, no horizontal overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/companies?view=grid');
      const grid = page.getByTestId('companies-grid');
      await expect(grid).toBeVisible();
      const cards = grid.locator('[data-testid="company-card"][data-discovery="true"]');
      await expect(cards.first()).toBeVisible();
      expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length)).toBe(columns);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      const first = cards.first();
      const cta = first.getByRole('button', { name: /Ver perfil|Solicitar orçamento/i }).first();
      await expect(cta).toBeVisible();
      const bounds = await cta.boundingBox();
      expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(await first.getByText('Sem avaliações', { exact: true }).count()).toBeLessThanOrEqual(1);
      await expect(first.getByRole('checkbox')).toBeVisible();
    });
  }

  test('explicit list selection remains available', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/companies?view=list');
    await expect(page.getByTestId('companies-list')).toBeVisible();
  });
});
