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

const LOGO_SVGS: Record<string, string> = {
  'solar-alfa-horizontal.svg':
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100" viewBox="0 0 400 100"><rect width="400" height="100" fill="#0f766e"/><text x="200" y="64" font-size="48" text-anchor="middle" fill="#fff">ALFA</text></svg>',
  'helios-quadrada.svg':
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#f59e0b"/></svg>',
};

test.beforeEach(async ({ page, request }) => {
  const res = await request.get('/playground.html');
  test.skip(res.status() !== 200, 'dist/playground.html ausente: rode npm run build:playground');
  // Logos dos fixtures: servidas localmente para o teste enxergar o caminho real do <img>.
  await page.route('https://logos.avaliasolar.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    const body = LOGO_SVGS[file];
    if (!body) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body });
  });
});

// A logo precisa aparecer de fato: <img> carregada e ocupando o avatar, nunca 20×5 px.
for (const item of ['pc-smart-company-match', 'mi-market-quadrant']) {
  test(`SDK ${item} mostra logos legíveis e iniciais só para quem não tem logo`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/playground.html?item=${item}&theme=light&width=360&state=ready`);
    const frame = page.locator(`[data-registry-preview="${item}"]`);
    await expect(frame).toBeVisible();
    const images = frame.locator('[data-sdk-primitive="CompanyAvatar"] img');
    await expect(images.first()).toBeAttached();
    const imageCount = await images.count();
    for (let index = 0; index < imageCount; index += 1) {
      const image = images.nth(index);
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 10000 }).toBe(true);
    }

    const avatars = await frame.evaluate((el) => {
      return Array.from(el.querySelectorAll<HTMLElement>('[data-sdk-primitive="CompanyAvatar"]')).map((avatar) => {
        const box = avatar.getBoundingClientRect();
        const img = avatar.querySelector('img');
        const imgBox = img?.getBoundingClientRect();
        return {
          companyId: avatar.dataset.companyId ?? '',
          size: Math.round(box.width),
          fallback: avatar.dataset.fallback === 'true',
          loaded: img ? img.naturalWidth > 0 : false,
          imgRatio: img && imgBox ? imgBox.width / box.width : 0,
        };
      });
    });

    expect(avatars.length).toBeGreaterThan(0);
    for (const avatar of avatars) {
      expect(avatar.size, `avatar ${avatar.companyId}`).toBeGreaterThanOrEqual(32);
      if (avatar.companyId === '103' || avatar.fallback) {
        expect(avatar.companyId, 'só a empresa sem logo pode cair nas iniciais').toBe('103');
      } else {
        expect(avatar.loaded, `logo ${avatar.companyId} carregada`).toBe(true);
        // Área útil = avatar − borda de 1 px − padding de 8% de cada lado (≈ 78% em 32 px).
        expect(avatar.imgRatio, `logo ${avatar.companyId} ocupa o avatar`).toBeGreaterThanOrEqual(0.75);
      }
    }

    // Nomes nunca quebram letra a letra: nenhum nome usa overflow-wrap: anywhere.
    const anywhere = await frame.evaluate((el) =>
      Array.from(el.querySelectorAll<HTMLElement>('.as-name')).filter(
        (n) => getComputedStyle(n).overflowWrap === 'anywhere'
      ).length
    );
    expect(anywhere).toBe(0);
  });
}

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
      expect(blocking.map((v) => ({ id: v.id, nodes: v.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) }))).toEqual([]);
    });
  }
}
