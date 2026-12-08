import { test, expect } from '@playwright/test';

// Opt-in release smoke: no login, favorites mutation, RFQ or production writes.
// Provide two distinct real public product paths and the deployed origin.
const origin = process.env.MARKETPLACE_SMOKE_URL;
const first = process.env.MARKETPLACE_SMOKE_PRODUCT_A;
const second = process.env.MARKETPLACE_SMOKE_PRODUCT_B;

for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
  test.describe('Marketplace release decision journey ' + viewport.width, () => {
    test.use({ viewport });
    test.skip(!origin || !first || !second, 'Requires explicit deployed origin and two public product paths');
    test('preserves selection and renders a usable comparison', async ({ page }) => {
      await page.goto(new URL(first!, origin!).href);
      const a = page.getByRole('checkbox', { name: /Adicionar .*|Add .*|Comparar .*/i }).first();
      await expect(a).toBeEnabled();
      await a.locator('xpath=..').click();
      await expect(a).toBeChecked();
      await page.screenshot({ path: test.info().outputPath('first-selection.png') });
      const dock = page.getByTestId('product-comparison-dock');
      await expect(dock).toHaveAttribute('data-dock-mode', 'compact');
      const bounds = await dock.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.height).toBeLessThanOrEqual(64);
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
      if (viewport.width < 768) {
        const navBounds = await page.getByTestId('mobile-bottom-nav').boundingBox();
        expect(navBounds).not.toBeNull();
        expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(navBounds!.y + 1);
      }
      await page.getByRole('button', { name: 'Minimizar', exact: true }).click();
      await expect(dock).toHaveAttribute('data-dock-mode', 'minimized');
      await page.goto(new URL(second!, origin!).href);
      const b = page.getByRole('checkbox', { name: /Adicionar .*|Add .*|Comparar .*/i }).first();
      await expect(b).toBeEnabled();
      await b.locator('xpath=..').click();
      await dock.getByRole('button', { name: 'Comparar', exact: true }).click();
      const modal = page.getByRole('dialog');
      await expect(modal).toBeVisible();
      await expect(modal.getByRole('heading', { name: 'Comparar produtos' })).toBeVisible();
      await expect(modal.getByText('Visão geral', { exact: true })).toBeVisible();
      await expect(modal.getByRole('button', { name: 'Diferenças validadas' })).toBeVisible();
      const matrix = modal.getByTestId('comparison-matrix');
      await expect(matrix).toBeVisible();
      expect(await matrix.evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(viewport.width);
      await modal.getByRole('button', { name: 'Diferenças validadas' }).click();
      await modal.getByRole('button', { name: 'Todos os critérios' }).click();
      if (viewport.width < 768) await expect(page.getByTestId('mobile-nav-compare')).not.toBeVisible();
      await page.screenshot({ path: test.info().outputPath('comparison-modal.png') });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
      await page.reload();
      await expect(page.getByRole('checkbox', { name: /Remover .*/i }).first()).toBeChecked();
      await page.screenshot({ path: test.info().outputPath('marketplace-release.png'), fullPage: false });
    });
  });
}
