import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Spec 032 — Verificação geométrica (320..1024px), indivisibilidade numérica e WCAG (Axe)
// para módulos representativos dos 4 SDKs UI v2 no Playground isolado.
const SDK_REPRESENTATIVE_ITEMS = [
  'mi-market-quadrant',
  'mi-competitive-battlecard',
  'mi-executive-company-scorecard',
  'cd-company-copilot',
  'cd-lead-opportunity-matrix',
  'ei-competitor-gap-intelligence',
  'ei-revenue-opportunity-simulator',
  'pc-smart-company-match',
  'pc-solar-quote-analyzer',
];

const WIDTHS = [320, 360, 390, 480, 768, 1024];
const THEMES = ['light', 'dark'] as const;

test.beforeEach(async ({ request }) => {
  const res = await request.get('/playground.html');
  test.skip(res.status() !== 200, 'dist/playground.html ausente: rode npm run build:playground');
});

for (const item of SDK_REPRESENTATIVE_ITEMS) {
  for (const theme of THEMES) {
    test(`SDK ${item} (${theme}) sem overflow, números indivisíveis e 0 violações axe`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      for (const width of WIDTHS) {
        await page.goto(`/playground.html?item=${item}&theme=${theme}&width=${width}&state=ready`);
        const frame = page.locator(`[data-registry-preview="${item}"]`);
        await expect(frame).toBeVisible();

        const brandHeader = frame.locator('[data-sdk-primitive="ASWidgetBrandHeader"]');
        await expect(brandHeader).toBeVisible();

        const geometry = await frame.evaluate((el) => {
          const overflow = el.scrollWidth - el.clientWidth;
          const brokenNums: string[] = [];
          const nums = el.querySelectorAll('.as-num-indivisible');
          for (const numEl of nums) {
            const rect = numEl.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const range = document.createRange();
            range.selectNodeContents(numEl);
            const rects = Array.from(range.getClientRects()).filter(
              (r) => r.width > 0.5 && r.height > 0.5
            );
            const lines = new Set(rects.map((r) => Math.round(r.top)));
            if (lines.size > 1) {
              brokenNums.push(`${numEl.textContent ?? ''} (${lines.size} lines)`);
            }
          }
          return { overflow, brokenNums };
        });

        expect(geometry.overflow, `${item} ${theme} ${width}px overflow`).toBeLessThanOrEqual(1);
        expect(geometry.brokenNums, `${item} ${theme} ${width}px wrapped numbers`).toEqual([]);
      }

      await page.goto(`/playground.html?item=${item}&theme=${theme}&width=360&state=ready`);
      const axe = await new AxeBuilder({ page }).include('[data-testid="preview"]').analyze();
      const blocking = axe.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );
      expect(blocking.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }
}
