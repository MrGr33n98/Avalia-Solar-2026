import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  FIXTURE_PRODUCT_COMPARE,
  FIXTURE_PRODUCT_DETAIL,
  FIXTURE_PRODUCTS_SEARCH,
} from '../../src/fixtures/product-fixtures';

const WIDTHS = [280, 320, 360, 390, 480, 720, 960, 1120];
const THEMES = ['light', 'dark'] as const;

// SVG válido e leve para validar carregamento real de ativos remotos sem depender da rede externa
const MOCK_IMAGE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#155EEF"/></svg>';

async function installAssetRoutes(page: import('@playwright/test').Page) {
  await page.route('https://www.avaliasolar.com.br/product-templates/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: MOCK_IMAGE_SVG })
  );
  await page.route('https://api.avaliasolar.com.br/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: MOCK_IMAGE_SVG })
  );
  await page.route('https://avalia-backups.nyc3.digitaloceanspaces.com/**', (route) => {
    if (route.request().url().includes('404-')) {
      return route.fulfill({ status: 404, body: 'Not found' });
    }
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: MOCK_IMAGE_SVG });
  });
}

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
      await installAssetRoutes(page);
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

test('renderiza imagens ilustrativas, logo de marca, foto oficial e fallback HTTP 404 sem overflow', async ({
  page,
}) => {
  await installAssetRoutes(page);
  const mixedPayload = {
    ...FIXTURE_PRODUCTS_SEARCH,
    data: {
      ...FIXTURE_PRODUCTS_SEARCH.data,
      total_count: 2,
      products: [
        {
          ...FIXTURE_PRODUCTS_SEARCH.data.products[0],
          identity: {
            ...FIXTURE_PRODUCTS_SEARCH.data.products[0].identity,
            image_url: 'https://avalia-backups.nyc3.digitaloceanspaces.com/404-panel.png',
            visual: null,
            brand: {
              ...FIXTURE_PRODUCTS_SEARCH.data.products[0].identity.brand!,
              logo_url: 'https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/logo.png',
            },
          },
        },
        {
          ...FIXTURE_PRODUCTS_SEARCH.data.products[1],
          identity: {
            ...FIXTURE_PRODUCTS_SEARCH.data.products[1].identity,
            id: 7799,
            name: 'Inversor ZK Official',
            sku: 'ZK-OFICIAL',
            image_url: 'https://avalia-backups.nyc3.digitaloceanspaces.com/zk-fd600.png',
            visual: {
              kind: 'official' as const,
              src: 'https://avalia-backups.nyc3.digitaloceanspaces.com/zk-fd600.png',
              is_illustrative: false,
              label: 'Imagem oficial do catálogo',
              template_key: null,
              alt: 'Inversor ZK Official',
              reason: 'official_sku_media',
              image_status: 'official' as const,
            },
            product_family: { product_type: 'solar.inversor', label: 'Inversores Solares' },
          },
        },
      ],
    },
  };

  await page.addInitScript((payload) => {
    window.__AVALIA_MCP_HARNESS__ = {
      toolOutput: payload,
      theme: 'dark',
      displayMode: 'inline',
    };
  }, mixedPayload);

  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/products.v1.html');
  await expect(page.getByText(/Inversor ZK Official/i)).toBeVisible();

  await expect(page.locator('.as-product-thumb-wrap[data-visual-kind="illustrative"] img')).toHaveAttribute(
    'src',
    'https://www.avaliasolar.com.br/product-templates/solar-panel/bifacial.webp'
  );
  await expect(page.locator('.as-product-thumb-wrap[data-visual-kind="official"] img')).toHaveAttribute(
    'src',
    'https://avalia-backups.nyc3.digitaloceanspaces.com/zk-fd600.png'
  );
  await expect(page.locator('.as-brand-logo-box img').first()).toHaveAttribute(
    'src',
    'https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/logo.png'
  );

  const loadedImgs = await page.evaluate(() =>
    Array.from(document.querySelectorAll('img')).every((img) => img.complete && img.naturalWidth > 0)
  );
  expect(loadedImgs).toBe(true);
});

test('fluxo interativo products.v1.html -> ficha técnica e comparador funciona e respeita reduced-motion', async ({
  page,
}) => {
  await installAssetRoutes(page);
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
