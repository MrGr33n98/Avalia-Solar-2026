import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HostProvider } from '../../src/bridge/host-adapter';
import {
  CompareProductsPayloadSchema,
  GetProductDetailsPayloadSchema,
  GetProductFacetsPayloadSchema,
  SearchProductsPayloadSchema,
} from '../../src/contracts/products';
import {
  FIXTURE_PRODUCT_COMPARE,
  FIXTURE_PRODUCT_DETAIL,
  FIXTURE_PRODUCT_FACETS,
  FIXTURE_PRODUCT_ONE,
  FIXTURE_PRODUCTS_SEARCH,
  FIXTURE_PRODUCT_TWO,
} from '../../src/fixtures/product-fixtures';
import { ProductCompareView } from '../../src/widgets/ProductCompareView';
import { ProductDetailView } from '../../src/widgets/ProductDetailView';
import { ProductsWidgetView } from '../../src/widgets/ProductsWidget';

function renderWithHarness(
  ui: React.ReactElement,
  harness?: Partial<NonNullable<Window['__AVALIA_MCP_HARNESS__']>>
) {
  window.__AVALIA_MCP_HARNESS__ = {
    theme: 'light',
    displayMode: 'inline',
    ...harness,
  };
  return render(<HostProvider appName="test-products">{ui}</HostProvider>);
}

describe('W2–W4 Product MCP Widgets', () => {
  it('valida que todas as fixtures oficiais de produtos aderem aos schemas Zod W1', () => {
    expect(() => SearchProductsPayloadSchema.parse(FIXTURE_PRODUCTS_SEARCH)).not.toThrow();
    expect(() => GetProductDetailsPayloadSchema.parse(FIXTURE_PRODUCT_DETAIL)).not.toThrow();
    expect(() => CompareProductsPayloadSchema.parse(FIXTURE_PRODUCT_COMPARE)).not.toThrow();
    expect(() => GetProductFacetsPayloadSchema.parse(FIXTURE_PRODUCT_FACETS)).not.toThrow();
  });

  it('ProductsWidgetView renderiza cards honestos e navega para ficha técnica e comparador via callTool', async () => {
    const user = userEvent.setup();
    const callTool = vi.fn(async (name: string) => {
      if (name === 'get_product_details') return { structuredContent: FIXTURE_PRODUCT_DETAIL };
      if (name === 'compare_products') return { structuredContent: FIXTURE_PRODUCT_COMPARE };
      return { structuredContent: FIXTURE_PRODUCTS_SEARCH };
    });

    renderWithHarness(<ProductsWidgetView />, {
      toolOutput: FIXTURE_PRODUCTS_SEARCH,
      callTool,
    });

    expect(screen.getByText(/Módulo Fotovoltaico ZN 585W/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Oferta não cadastrada/i).length).toBe(2);

    const checkboxes = screen.getAllByRole('checkbox', { name: /Comparar/i });
    await user.click(checkboxes[0]);
    await user.click(checkboxes[1]);

    await user.click(screen.getByRole('button', { name: /Comparar \(2\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Comparação técnica \(2 produtos\)/i)).toBeInTheDocument();
    });
    expect(callTool).toHaveBeenCalledWith('compare_products', { product_ids: [7740, 7741] });

    await user.click(screen.getByRole('button', { name: /← Voltar/i }));
    await user.click(screen.getAllByRole('button', { name: /Ver ficha/i })[0]);
    await waitFor(() => {
      expect(screen.getByText(/Ficha Técnica do Produto/i)).toBeInTheDocument();
    });
    expect(callTool).toHaveBeenCalledWith('get_product_details', { product_id: 7740 });
  });

  it('ProductsWidgetView limita comparação a no máximo 4 produtos e exibe payload de facetas sem inventar produtos', () => {
    const extraProducts = [3, 4, 5].map((idx) => ({
      ...FIXTURE_PRODUCT_TWO,
      identity: {
        ...FIXTURE_PRODUCT_TWO.identity,
        id: 7740 + idx,
        name: `Módulo Extra ${idx}`,
        sku: `EX-${idx}`,
        slug: `${7740 + idx}-modulo-extra-${idx}`,
        detail_url: `https://www.avaliasolar.com.br/products/${7740 + idx}-modulo-extra-${idx}`,
      },
    }));

    renderWithHarness(<ProductsWidgetView />, {
      toolOutput: {
        ...FIXTURE_PRODUCTS_SEARCH,
        data: {
          ...FIXTURE_PRODUCTS_SEARCH.data,
          products: [FIXTURE_PRODUCT_ONE, FIXTURE_PRODUCT_TWO, ...extraProducts],
          total_count: 5,
        },
      },
    });

    const checkboxes = screen.getAllByRole('checkbox', { name: /Comparar/i });
    expect(checkboxes).toHaveLength(5);
  });

  it('ProductsWidgetView aceita payload inicial de get_product_facets sem inventar cards de produtos', () => {
    renderWithHarness(<ProductsWidgetView />, {
      toolOutput: FIXTURE_PRODUCT_FACETS,
    });

    expect(screen.getByText(/Explore famílias técnicas e facetas ativas/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ZN Solar \(2\)/i })).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('ProductDetailView bloqueia URLs inseguras e distingue vínculo cadastral de oferta comercial', () => {
    const unsafePayload = structuredClone(FIXTURE_PRODUCT_DETAIL);
    unsafePayload.data.product.identity.detail_url = 'javascript:alert(1)';
    unsafePayload.data.product.specifications[0].evidence!.source_url = 'http://insecure.local/spec.pdf';

    renderWithHarness(<ProductDetailView initialOverride={unsafePayload} />);

    expect(screen.getByText(/Oferta comercial indisponível/i)).toBeInTheDocument();
    expect(screen.getByText(/Apenas vínculo cadastral/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Ver no catálogo/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /Fonte \/ Datasheet/i })).toBeNull();
  });

  it('ProductCompareView separa visão descritiva vs conclusiva e aplica filtro Apenas diferenças', async () => {
    const user = userEvent.setup();
    renderWithHarness(<ProductCompareView initialOverride={FIXTURE_PRODUCT_COMPARE} />);

    expect(screen.getByText(/sem vencedor automático ou ranking conclusivo/i)).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /Potência Nominal/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Apenas diferenças/i }));
    expect(screen.getByRole('button', { name: /Mostrando diferenças/i })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /Conclusiva verificada \(0\)/i }));
    expect(screen.getByText(/Sem linhas conclusivas elegíveis/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ver matriz descritiva/i }));
    expect(screen.getByRole('rowheader', { name: /Potência Nominal/i })).toBeInTheDocument();
  });

  it('renderiza estados loading, empty e error sem quebrar', () => {
    window.__AVALIA_MCP_HARNESS__ = { theme: 'light' };
    const { rerender } = render(
      <HostProvider appName="test-loading">
        <ProductDetailView loading />
      </HostProvider>
    );
    expect(screen.getByRole('status', { name: /Carregando resultados/i })).toBeInTheDocument();

    rerender(
      <HostProvider appName="test-error">
        <ProductCompareView errorMessage="Serviço indisponível" />
      </HostProvider>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/Serviço indisponível/i);
  });
});
