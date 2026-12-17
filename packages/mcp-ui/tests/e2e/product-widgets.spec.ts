import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  FIXTURE_PRODUCT_COMPARE,
  FIXTURE_PRODUCT_DETAIL,
  FIXTURE_PRODUCTS_SEARCH,
} from '../../src/fixtures/product-fixtures';

const WIDTHS = [280, 320, 360, 390, 480, 720, 960, 1120];
const THEMES = ['light', 'dark'] as const;

const PRODUCT_SURFACES = [
  {
    file: 'products.v1.html',
    fixture: FIXTURE_PRODUCTS_SEARCH,
    heading: /Catálogo Técnico de Produtos/i,
  },
  {
    file: 'product.v1.html',
    fixture: FIXTURE_PRODUCT_DETAIL,
    heading: /Ficha Técnica do Produto/i,
  },
  {
    file: 'product-compare.v1.html',
    fixture: FIXTURE_PRODUCT_COMPARE,
    heading: /Comparação técnica \(2 produtos\)/i,
  },
];

for (const surface of PRODUCT_SURFACES) {
  for (const theme of THEMES) {
    test(`${surface.file} (${theme}) passa WCAG AA (axe) e sem overflow horizontal`, async ({ page }) => {
      await page.addInitScript(
        ({ payload, mode }) => {
          window.__AVALIA_MCP_HARNESS__ = {
            toolOutput: payload,
            theme: mode,
            displayMode: 'inline',
          };
        },
        { payload: surface.fixture, mode: theme }
      );

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/${surface.file}`);
        await expect(page.getByRole('heading', { name: surface.heading })).toBeVisible();

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth
        );
        expect(overflow, `${surface.file} ${theme} ${width}px`).toBe(false);
      }

      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(`/${surface.file}`);
      const results = await new AxeBuilder({ page }).analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );
      expect(blocking).toEqual([]);
    });
  }
}

test('fluxo interativo products.v1.html -> ficha técnica e comparador funciona e respeita reduced-motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 768, height: 900 });

  await page.addInitScript(
    ({ initialPayload, detailPayload, comparePayload }) => {
      window.__AVALIA_MCP_HARNESS__ = {
        toolOutput: initialPayload,
        theme: 'light',
        displayMode: 'inline',
        callTool: async (name: string) => {
          if (name === 'get_product_details') return { structuredContent: detailPayload };
          if (name === 'compare_products') return { structuredContent: comparePayload };
          return { structuredContent: initialPayload };
        },
      };
    },
    {
      initialPayload: FIXTURE_PRODUCTS_SEARCH,
      detailPayload: FIXTURE_PRODUCT_DETAIL,
      comparePayload: FIXTURE_PRODUCT_COMPARE,
    }
  );

  await page.goto('/products.v1.html');
  await expect(page.getByText(/Módulo Fotovoltaico ZN 585W/i)).toBeVisible();

  const checkboxes = page.getByRole('checkbox', { name: /Comparar/i });
  await checkboxes.nth(0).check();
  await checkboxes.nth(1).check();
  await page.getByRole('button', { name: /Comparar \(2\)/i }).click();
  await expect(page.getByRole('heading', { name: /Comparação técnica \(2 produtos\)/i })).toBeVisible();

  await page.getByRole('button', { name: /← Voltar/i }).click();
  await page.getByRole('button', { name: /Ver ficha/i }).first().click();
  await expect(page.getByRole('heading', { name: /Ficha Técnica do Produto/i })).toBeVisible();
});
