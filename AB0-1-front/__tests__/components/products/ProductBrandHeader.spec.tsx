import React from 'react';
import { render, screen } from '@testing-library/react';
import { ProductBrandHeader } from '@/components/products/ProductVisualIdentity';

describe('ProductBrandHeader', () => {
  it('renders horizontal brand logo without circular wrapper in both default and compact modes', () => {
    const brand = {
      name: 'Restar Solar',
      logo_url: 'https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/test/restar.png',
      initials: 'RS',
    };

    const { rerender } = render(<ProductBrandHeader brand={brand} compact />);
    let img = screen.getByRole('img', { name: 'Restar Solar' });
    expect(img).toHaveAttribute('src', brand.logo_url);
    expect(img.className).toContain('object-contain');
    expect(img.closest('.rounded-full')).toBeNull();

    rerender(<ProductBrandHeader brand={brand} compact={false} />);
    img = screen.getByRole('img', { name: 'Restar Solar' });
    expect(img).toHaveAttribute('src', brand.logo_url);
    expect(img.closest('.rounded-full')).toBeNull();
  });

  it('renders clean brand text fallback when logo_url is null', () => {
    render(
      <ProductBrandHeader
        brand={{ name: 'Solahart', logo_url: null, initials: 'SO' }}
        compact
      />
    );
    expect(screen.getByText('Solahart')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });
});
