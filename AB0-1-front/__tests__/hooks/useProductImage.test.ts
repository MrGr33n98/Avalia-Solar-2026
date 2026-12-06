import { act, renderHook } from '@testing-library/react';
import { needsDirectProductImage, productImageCandidates, useProductImage } from '@/hooks/useProductImage';

describe('product media', () => {
  it('deduplicates gallery images and ignores invalid and ephemeral URLs', () => {
    expect(productImageCandidates({
      id: 1, image_url: 'blob:temp', image_urls: ['https://api.avaliasolar.com.br/a', '/b.webp', '/b.webp', '//bad.example/a', 'javascript:alert(1)']
    })).toEqual(['https://api.avaliasolar.com.br/a', '/b.webp']);
  });

  it('tries gallery alternatives and resets for another SKU', () => {
    const { result, rerender } = renderHook(({ product }) => useProductImage(product), {
      initialProps: { product: { id: 1, image_url: '/a.webp', image_urls: ['/b.webp'] } },
    });
    expect(result.current.src).toBe('/a.webp');
    act(() => result.current.onError());
    expect(result.current.src).toBe('/b.webp');
    act(() => result.current.onError());
    expect(result.current.src).toBe('');
    rerender({ product: { id: 2, image_url: '/a.webp', image_urls: [] } });
    expect(result.current.src).toBe('/a.webp');
  });

  it('does not extend the optimizer allowlist for external images', () => {
    expect(needsDirectProductImage('https://api.avaliasolar.com.br/a')).toBe(false);
    expect(needsDirectProductImage('https://cdn.example.org/a')).toBe(true);
  });
});
