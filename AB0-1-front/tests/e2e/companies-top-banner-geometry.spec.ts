import { expect, test } from '@playwright/test';

const campaign = {
  id: 9201,
  title: 'Campanha de teste',
  alt_text: 'Arte completa de teste',
  image_url: '/images/home-hero-avalia-solar-1330x230.webp',
  image_mobile_url: '/images/home-hero-avalia-solar-1330x230.webp?variant=mobile',
  link_url: 'https://example.com/oferta',
  position: 'companies_top',
  sponsored: true,
  active: true,
  width: 1500,
  height: 200,
  creative_mode: 'image_only',
};

test.describe('companies_top banner — geometry contract', () => {
  for (const width of [320, 375, 390, 430, 768, 1280]) {
    test(`preserves artwork and disclosure at ${width}px`, async ({ page }) => {
      await page.route('**/api/v1/banners**', async (route) => {
        const position = new URL(route.request().url()).searchParams.get('position');
        await route.fulfill({ status: 200, contentType: 'application/json',
          body: JSON.stringify(position === 'companies_top' ? [campaign] : []) });
      });
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/companies', { waitUntil: 'domcontentloaded' });
      const frame = page.getByTestId('companies-top-banner-frame');
      const artwork = frame.getByTestId('companies-top-banner-artwork');
      const disclosure = frame.getByTestId('companies-top-banner-disclosure');
      const image = artwork.getByAltText(campaign.alt_text);
      await expect(frame).toBeVisible();
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
      await expect(disclosure.getByText('Patrocinado')).toBeVisible();
      expect(await image.evaluate((el) => getComputedStyle(el).objectFit)).toBe('contain');
      expect(await image.evaluate((el: HTMLImageElement) => el.currentSrc.includes('variant=mobile'))).toBe(width < 768);
      const art = (await artwork.boundingBox())!;
      const badge = (await disclosure.boundingBox())!;
      const expectedRatio = width >= 1024 ? 7.5 : width >= 768 ? 6 : 4;
      expect(Math.abs(art.height - art.width / expectedRatio)).toBeLessThanOrEqual(2);
      expect(badge.y + badge.height).toBeLessThanOrEqual(art.y + 1);
      expect(await frame.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    });
  }

  test('editorial creative preserves full copy and CTA at 320px', async ({ page }) => {
    const editorial = {
      ...campaign, creative_mode: 'photo_with_html',
      headline: 'Compare empresas de energia solar e faça a escolha certa',
      subtitle: 'Encontre instaladoras, compare avaliações e solicite orçamentos para seu projeto.',
      cta_label: 'Comparar empresas',
    };
    await page.route('**/api/v1/banners**', async (route) => {
      const position = new URL(route.request().url()).searchParams.get('position');
      await route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify(position === 'companies_top' ? [editorial] : []) });
    });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto('/companies', { waitUntil: 'domcontentloaded' });
    const frame = page.getByTestId('companies-top-banner-frame');
    const creative = frame.getByTestId('horizontal-banner-creative');
    const cta = creative.getByRole('link', { name: editorial.cta_label });
    await expect(creative.getByText(editorial.headline)).toBeVisible();
    await expect(creative.getByText(editorial.subtitle)).toBeVisible();
    await expect(cta).toBeVisible();
    const frameBox = (await frame.boundingBox())!;
    const ctaBox = (await cta.boundingBox())!;
    expect(ctaBox.y + ctaBox.height).toBeLessThanOrEqual(frameBox.y + frameBox.height + 1);
    expect(ctaBox.x + ctaBox.width).toBeLessThanOrEqual(frameBox.x + frameBox.width + 1);
    expect(await frame.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  });
});
