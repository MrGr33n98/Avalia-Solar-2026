import { test, expect } from '@playwright/test';

const widths = [320, 360, 375, 390, 393, 414, 430, 768, 1024, 1440];

for (const width of widths) {
  test(`article header stays compact at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const articlePath = process.env.PLAYWRIGHT_BLOG_ARTICLE_PATH;
    if (articlePath) {
      await page.goto(articlePath);
    } else {
      await page.goto('/blog');
      const articleLink = page.locator('a[href^="/blog/"]').filter({
        has: page.locator('h2, h3'),
      }).first();
      await expect(articleLink).toBeVisible();
      await articleLink.click();
    }

    const header = page.getByTestId('article-header');
    const actions = page.getByTestId('article-actions');
    const buttons = actions.getByRole('button');
    await expect(header).toBeVisible();
    await expect(buttons).toHaveCount(6);
    const boxes = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return { x, y, width, height };
      })
    );
    for (const box of boxes) {
      expect(Math.abs(box.y - boxes[0].y)).toBeLessThanOrEqual(1);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(boxes[5].x + boxes[5].width).toBeLessThanOrEqual(width + 1);
    expect(await actions.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

    const hero = page.getByTestId('article-hero');
    if (await hero.count()) {
      const headerBox = await header.boundingBox();
      const heroBox = await hero.boundingBox();
      expect(headerBox).not.toBeNull();
      expect(heroBox).not.toBeNull();
      const gap = heroBox!.y - (headerBox!.y + headerBox!.height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(width < 768 ? 17 : 25);
    }
  });
}
