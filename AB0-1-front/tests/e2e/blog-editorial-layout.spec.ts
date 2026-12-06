import { test, expect } from '@playwright/test';

test.describe('Blog editorial compact layout', () => {
  for (const width of [320, 375, 390, 430, 768, 1280]) {
    test(`responsive geometry at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/blog');
      const hero = page.getByTestId('blog-editorial-hero');
      await expect(hero).toBeVisible();
      await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(hero.getByRole('button', { name: /simular economia/i })).toBeVisible();
      await expect(hero.getByRole('link', { name: /explorar guias/i })).toHaveAttribute('href', '/blog?category=guias');
      await expect(hero.locator('.lucide-sparkles')).toHaveCount(0);
      const geometry = await hero.boundingBox();
      expect(geometry).not.toBeNull();
      if (width >= 375 && width <= 430) {
        expect(geometry!.height).toBeLessThanOrEqual(250);
        const buttons = await Promise.all([
          hero.getByRole('button', { name: /simular economia/i }).boundingBox(),
          hero.getByRole('link', { name: /explorar guias/i }).boundingBox(),
        ]);
        expect(Math.abs(buttons[0]!.y - buttons[1]!.y)).toBeLessThan(2);
      }
      const ribbon = page.getByRole('navigation', { name: 'Categorias do blog' });
      await expect(ribbon.getByRole('link', { name: 'Todos os Artigos' })).toHaveAttribute('aria-current', 'page');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await expect(page.getByRole('button', { name: 'Abrir assistente de IA (inteligência artificial)' })).toHaveCount(0);
      const featured = page.getByRole('heading', { name: 'Em Destaque', exact: true });
      if (width === 390 && await featured.count()) {
        const box = await featured.boundingBox();
        expect(box!.y + box!.height).toBeLessThan(700);
      }
    });
  }
});
