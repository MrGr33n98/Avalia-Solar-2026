import { test, expect } from '@playwright/test';

const widths = [320, 375, 390, 430, 768, 1440];

test.describe('Compact category navigation geometry', () => {
  for (const width of widths) {
    test(`intrinsic width, accessible targets and contained overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/categories/energia-solar-residencial');
      const nav = page.getByTestId('category-navigation');
      await expect(nav).toBeVisible();
      await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);

      const geometry = await nav.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const rootFont = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        return {
          left: bounds.left,
          right: bounds.right,
          overflow: getComputedStyle(element).overflowX,
          snap: getComputedStyle(element).scrollSnapType,
          rootFont,
          links: Array.from(element.querySelectorAll('a')).map(link => {
            const rect = link.getBoundingClientRect();
            const surface = link.querySelector('[data-testid="category-navigation-surface"]')!;
            const visual = surface.getBoundingClientRect();
            return { width: rect.width, height: rect.height, visualHeight: visual.height, visualWidth: visual.width };
          }),
        };
      });

      expect(geometry.links.length).toBeGreaterThanOrEqual(3);
      expect(geometry.left).toBeGreaterThanOrEqual(-1);
      expect(geometry.right).toBeLessThanOrEqual(width + 1);
      expect(geometry.overflow).toBe('auto');
      expect(geometry.snap).toBe('none');
      for (const link of geometry.links) {
        expect(link.height).toBeGreaterThanOrEqual(44);
        expect(link.width).toBeGreaterThanOrEqual(44);
        expect(link.visualHeight).toBeCloseTo(2.25 * geometry.rootFont, 0);
        expect(link.visualWidth).toBeCloseTo(link.width, 0);
      }
      if (width < 768) {
        expect(geometry.links[0].width).toBeGreaterThan(geometry.links[1].width);
        expect(geometry.links[0].width).toBeLessThan(width / 3);
      }

      // The last destination stays reachable even if its link starts off-screen.
      const lastLink = nav.getByRole('link').last();
      await lastLink.focus();
      await expect(lastLink).toBeFocused();
      await expect(lastLink).toBeInViewport();
    });
  }
});
