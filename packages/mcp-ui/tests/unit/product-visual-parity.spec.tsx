import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import manifestJson from '../../../../AB0-1-front/public/product-templates/solar-panel/manifest.json';
import { HostProvider } from '../../src/bridge/host-adapter';
import {
  FIXTURE_PRODUCT_COMPARE,
  FIXTURE_PRODUCT_DETAIL,
  FIXTURE_PRODUCT_ONE,
  FIXTURE_PRODUCTS_SEARCH,
} from '../../src/fixtures/product-fixtures';
import {
  SOLAR_PANEL_TEMPLATES as MCP_TEMPLATES,
} from '../../src/visual/solar-panel-visual-engine';
import { ProductCompareView } from '../../src/widgets/ProductCompareView';
import { ProductDetailView } from '../../src/widgets/ProductDetailView';
import { ProductsWidgetView } from '../../src/widgets/ProductsWidget';
import { BrandIdentityBadge } from '../../src/widgets/shared/BrandIdentityBadge';
import { ProductThumb } from '../../src/widgets/shared/ProductThumb';

function renderWithHarness(
  ui: React.ReactElement,
  harness?: Partial<NonNullable<Window['__AVALIA_MCP_HARNESS__']>>
) {
  window.__AVALIA_MCP_HARNESS__ = {
    theme: 'light',
    displayMode: 'inline',
    ...harness,
  };
  return render(<HostProvider appName="test-visual-parity">{ui}</HostProvider>);
}

describe('Paridade com Manifest WebP', () => {
  it('mantém chaves, caminhos e labels idênticos ao manifest.json', () => {
    const manifestEntries = Object.values(manifestJson.templates);
    const manifestKeys = manifestEntries.map((t) => t.key).sort();

    expect(Object.keys(MCP_TEMPLATES).sort()).toEqual(manifestKeys);

    for (const item of manifestEntries) {
      const mcpEntry = MCP_TEMPLATES[item.key as keyof typeof MCP_TEMPLATES];
      expect(mcpEntry.path).toBe(item.path);
      expect(mcpEntry.label).toBe(item.label);
    }
  });
});

describe('ProductThumb — cadeia oficial -> 404 -> ilustrativa -> neutro', () => {
  it('exibe imagem oficial válida sem selo de ilustrativa', () => {
    const officialUrl =
      'https://avalia-backups.nyc3.digitaloceanspaces.com/products/zk-inverter/zk-fd600.png';
    const { container } = render(
      <ProductThumb
        name="ZK FD600"
        imageUrl={officialUrl}
        visual={{
          kind: 'official',
          src: officialUrl,
          is_illustrative: false,
          label: 'Imagem oficial do catálogo',
          template_key: null,
          alt: 'ZK FD600',
          reason: 'official_sku_media',
          image_status: 'official',
        }}
        productType="solar.inversor"
      />
    );

    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', officialUrl);
    expect(container.querySelector('[data-visual-kind="official"]')).toBeInTheDocument();
    expect(screen.queryByText(/Ilustrativa/i)).not.toBeInTheDocument();
  });

  it('degrada foto oficial HTTP 404 para template ilustrativo em solar.painel e para neutro em família não-painel', () => {
    const badPanelUrl = 'https://avalia-backups.nyc3.digitaloceanspaces.com/404-panel.png';
    const panelView = render(
      <ProductThumb name="Painel Bifacial 585W" imageUrl={badPanelUrl} productType="solar.painel" />
    );
    const panelImg = panelView.container.querySelector('img') as HTMLImageElement;
    expect(panelImg).toHaveAttribute('src', badPanelUrl);

    fireEvent.error(panelImg);
    const fallbackImg = panelView.container.querySelector('img') as HTMLImageElement;
    expect(fallbackImg).toHaveAttribute(
      'src',
      'https://www.avaliasolar.com.br/product-templates/solar-panel/bifacial.webp'
    );
    expect(panelView.container.querySelector('[data-visual-kind="illustrative"]')).toBeInTheDocument();
    expect(screen.getByText(/Ilustrativa/i)).toBeInTheDocument();

    const badInvUrl = 'https://avalia-backups.nyc3.digitaloceanspaces.com/404-inv.png';
    const invView = render(
      <ProductThumb name="Inversor 5kW" imageUrl={badInvUrl} productType="solar.inversor" />
    );
    fireEvent.error(invView.container.querySelector('img') as HTMLImageElement);
    expect(invView.container.querySelector('img')).toBeNull();
    expect(invView.container.querySelector('[data-visual-kind="none"]')).toBeInTheDocument();
    expect(invView.getByText('I5')).toBeInTheDocument();
  });

  it('recusa URLs inválidas e não promove templates como imagem oficial', () => {
    const { container } = render(
      <ProductThumb
        name="Painel Bloqueado"
        imageUrl="https://www.avaliasolar.com.br/product-templates/solar-panel/generic.webp"
        productType="solar.painel"
      />
    );
    expect(container.querySelector('[data-visual-kind="illustrative"]')).toBeInTheDocument();

    const invalidView = render(
      <ProductThumb name="Equipamento Desconhecido" imageUrl="javascript:alert(1)" productType={null} />
    );
    expect(invalidView.container.querySelector('img')).toBeNull();
    expect(invalidView.container.querySelector('[data-visual-kind="none"]')).toBeInTheDocument();
  });
});

describe('BrandIdentityBadge & integração W2–W4', () => {
  it('exibe logo da marca separado quando disponível, faz fallback em 404 e lida com marca ausente', () => {
    const logoUrl = 'https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/brand-1.png';
    const { container } = render(
      <BrandIdentityBadge
        brand={{ id: 10, name: 'ZK Inverter', slug: 'zk-inverter', logo_url: logoUrl, initials: 'ZK' }}
      />
    );
    const img = container.querySelector('.as-brand-logo-box img') as HTMLImageElement;
    expect(img).toHaveAttribute('src', logoUrl);
    expect(screen.getByText('ZK Inverter')).toBeInTheDocument();

    fireEvent.error(img);
    expect(container.querySelector('.as-brand-logo-box img')).toBeNull();
    expect(screen.getByText('ZK')).toBeInTheDocument();

    render(<BrandIdentityBadge brand={null} />);
    expect(screen.getByText('Marca não informada')).toBeInTheDocument();
  });

  it('padroniza ProductThumb e BrandIdentityBadge em ProductsWidget, ProductDetailView e ProductCompareView', () => {
    const brandLogo = 'https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/zn.png';
    const searchWithLogo = {
      ...FIXTURE_PRODUCTS_SEARCH,
      data: {
        ...FIXTURE_PRODUCTS_SEARCH.data,
        products: [
          {
            ...FIXTURE_PRODUCT_ONE,
            identity: {
              ...FIXTURE_PRODUCT_ONE.identity,
              brand: { ...FIXTURE_PRODUCT_ONE.identity.brand!, logo_url: brandLogo },
            },
          },
        ],
      },
    };

    const searchView = renderWithHarness(<ProductsWidgetView />, { toolOutput: searchWithLogo });
    expect(searchView.container.querySelectorAll('.as-product-thumb img').length).toBe(1);
    expect(searchView.container.querySelector('.as-brand-logo-box img')).toHaveAttribute('src', brandLogo);
    expect(searchView.getAllByText(/Ilustrativa/i).length).toBeGreaterThanOrEqual(1);

    const detailView = renderWithHarness(
      <ProductDetailView
        initialOverride={{
          ...FIXTURE_PRODUCT_DETAIL,
          data: {
            product: {
              ...FIXTURE_PRODUCT_DETAIL.data.product,
              identity: searchWithLogo.data.products[0].identity,
            },
          },
        }}
      />
    );
    expect(detailView.container.querySelector('.as-product-thumb img')).toHaveAttribute(
      'src',
      'https://www.avaliasolar.com.br/product-templates/solar-panel/bifacial.webp'
    );
    expect(detailView.getByText('Imagem ilustrativa')).toBeInTheDocument();

    const compareView = renderWithHarness(<ProductCompareView initialOverride={FIXTURE_PRODUCT_COMPARE} />);
    expect(compareView.container.querySelectorAll('.as-product-thumb img').length).toBe(2);
  });
});
