import { usBrand } from '@/lib/markets/us-brand';
import { usPreviewMetadata } from '@/lib/markets/us-seo';

describe('US branding and SEO preview', () => {
  it('validates brand name and CSS color', () => {
    expect(usBrand('Solar US', '#123456')).toMatchObject({ name: 'Solar US', primary: '#123456' });
    expect(usBrand('<script>', 'url(evil)')).toMatchObject({ name: 'Avalia Solar', primary: '#0b1b36' });
  });
  it('only emits a canonical on a configured US origin; never fabricated hreflang', () => {
    const metadata = usPreviewMetadata('https://www.avaliasolar.com', true, true);
    expect(metadata.alternates).toEqual({ canonical: 'https://www.avaliasolar.com/' });
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.manifest).toBe('/us-market-manifest.webmanifest');
    expect(usPreviewMetadata('https://www.avaliasolar.com', false, true).manifest).toBeNull();
  });
});
