import { expect, test } from '@playwright/test';

const filtersResponse = {
  filters: [],
  companies: [],
  brands: [
    { id: 7, name: 'Marca Ágil', products_count: 2, initials: 'MA', logo_url: null },
    { id: 8, name: 'Outra Solar', products_count: 1, initials: 'OS', logo_url: null },
  ],
  price_range: { min: 0, max: 0 },
  categories: [
    { id: 17, name: 'Inversores', slug: 'inversores', products_count: 1 },
    { id: 18, name: 'Baterias', slug: 'baterias', products_count: 1 },
    { id: 19, name: 'Estruturas e Fixação', slug: 'estruturas-e-fixacao', products_count: 0 },
    { id: 20, name: 'Carregadores VE', slug: 'carregadores-ve', products_count: 0 },
    { id: 21, name: 'Cabos e Acessórios', slug: 'cabos-e-acessorios', products_count: 0 },
    { id: 22, name: 'Microinversores', slug: 'microinversores', products_count: 0 },
  ],
};

test.describe('carrossel compacto de categorias de produtos', () => {
  test.beforeEach(async ({ page }) => {
    // Contrato da API preservado, sem depender de dados mutáveis de produção.
    await page.route(/\/api\/v1\/products(?:\/filters|\?|$)/, async (route) => {
      const isFilterRequest = route.request().url().includes('/filters');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          isFilterRequest
            ? filtersResponse
            : { data: [], meta: { total: 0, page: 1, per_page: 12, total_pages: 1 } }
        ),
      });
    });
    // The contextual route is registered last, so it takes precedence over the legacy filters matcher.
    await page.route(/\/api\/v1\/products\/filters\/brands(?:\?|$)/, async route => {
      const params = new URL(route.request().url()).searchParams;
      const query = (params.get('brand_q') || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const data = filtersResponse.brands.filter(brand => brand.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(query));
      const selected = filtersResponse.brands.filter(brand => (params.get('brand_id') || '').split(',').includes(String(brand.id)));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data, selected, meta: { page: 1, has_next_page: false, context_total: 0 } }) });
    });
  });

  test('mobile: seis cards em uma faixa e seleção preserva sorting', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products?sort=price_asc');

    const rail = page.getByTestId('product-category-rail');
    await expect(rail).toBeVisible();
    await expect(rail.locator('[data-testid^="product-category-"]')).toHaveCount(6);

    const bateria = page.getByTestId('product-category-baterias');
    await expect(bateria).toBeEnabled();
    await bateria.click();

    await expect(page).toHaveURL(/category_id=18/);
    await expect(page).toHaveURL(/sort=price_asc/);
    await expect(bateria).toHaveAttribute('aria-pressed', 'true');

    await bateria.click();
    await expect(page).not.toHaveURL(/category_id=18/);

    const sizes = await rail.locator('[data-testid^="product-category-"]').evaluateAll((cards) =>
      cards.map((card) => ({
        top: Math.round(card.getBoundingClientRect().top),
        height: Math.round(card.getBoundingClientRect().height),
      }))
    );
    expect(new Set(sizes.map((item) => item.top)).size).toBe(1);
    expect(sizes.every((item) => item.height <= 80)).toBe(true);
  });

  test('toolbar compacta sem overflow e alternador funcional em mobile', async ({ page }) => {
    for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/products');
      const toolbar = page.getByTestId('products-results-toolbar');
      await expect(toolbar).toBeVisible();
      await expect(page.getByTestId('products-view-toggle').locator('button').nth(1)).toHaveAttribute('aria-pressed', 'true');
      const bounds = await toolbar.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.height).toBeLessThanOrEqual(100);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      const buttons = page.getByTestId('products-view-toggle').locator('button');
      await buttons.nth(0).click();
      await expect(buttons.nth(0)).toHaveAttribute('aria-pressed', 'true');
      await buttons.nth(1).click();
      await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('grade mobile adapta colunas e lista continua disponível', async ({ page }) => {
    const data = [
      { id: 901, name: 'Bateria de teste A', price: 1000, status: 'active', featured: true, company: { id: 1, name: 'Fornecedor de teste', verified: true } },
      { id: 902, name: 'Bateria de teste B com nome longo', price: 2000, status: 'active', company: { id: 2, name: 'Fornecedor de teste B' } },
    ];
    await page.route(/\/api\/v1\/products(?:\?|$)/, (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data, meta: { total: 2, page: 1, per_page: 12, total_pages: 1 } }),
    }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products');
    // Alterar ordenação força uma consulta client-side mesmo com dados SSR.
    await page.getByRole('combobox', { name: 'Ordenar por' }).click();
    await page.getByRole('option', { name: 'Menor preço' }).click();
    const grid = page.getByTestId('products-results-grid');
    await expect(grid.getByRole('heading', { name: data[0].name })).toBeVisible();
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      const rects = await grid.locator(':scope > div').evaluateAll((els) =>
        els.map(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right }; })
      );
      expect(rects).toHaveLength(2);
      if (width < 360) {
        expect(rects[1].y).toBeGreaterThan(rects[0].y);
      } else {
        expect(Math.abs(rects[0].y - rects[1].y)).toBeLessThanOrEqual(1);
        expect(rects[1].x).toBeGreaterThanOrEqual(rects[0].right);
      }
      expect(rects[1].right).toBeLessThanOrEqual(width);
    }
    await page.getByTestId('products-view-toggle').locator('button').nth(0).click();
    await expect(grid).toHaveAttribute('data-view', 'list');
    await page.getByTestId('products-view-toggle').locator('button').nth(1).click();
    await expect(grid).toHaveAttribute('data-view', 'grid');
  });

  test('seletor mobile: pesquisa sem acentos, seleção múltipla, aplicar e cancelar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products');
    const trigger = page.getByTestId('brand-selector-mobile');
    await expect(trigger).toBeVisible();
    await trigger.click();
    const dialog = page.getByRole('dialog');
    const search = dialog.getByRole('textbox', { name: 'Buscar marca...' });
    await search.fill('agil');
    await expect(dialog.getByRole('checkbox', { name: /Marca Ágil/ })).toBeVisible();
    await dialog.getByRole('checkbox', { name: /Marca Ágil/ }).check();
    await search.fill('outra');
    await dialog.getByRole('checkbox', { name: /Outra Solar/ }).check();
    await dialog.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('brand_id')).toBe('7,8');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Limpar filtros' }).click();
    await page.keyboard.press('Escape');
    await expect.poll(() => new URL(page.url()).searchParams.get('brand_id')).toBe('7,8');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Limpar filtros' }).click();
    await dialog.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('brand_id')).toBeNull();
  });

  test('desktop: seis cards completos na mesma fileira', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/products');

    const rail = page.getByTestId('product-category-rail');
    await expect(page.getByTestId('product-category-inversores')).toBeEnabled();
    const rects = await rail.locator('[data-testid^="product-category-"]').evaluateAll((cards) =>
      cards.map((card) => {
        const rect = card.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top };
      })
    );

    expect(rects).toHaveLength(6);
    expect(new Set(rects.map((rect) => Math.round(rect.top))).size).toBe(1);
    expect(rects[0].left).toBeGreaterThanOrEqual(0);
    expect(rects[5].right).toBeLessThanOrEqual(1440);
  });
});
