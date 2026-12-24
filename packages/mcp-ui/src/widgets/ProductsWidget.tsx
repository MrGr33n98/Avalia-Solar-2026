import React, { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { recordMcpUiEvent } from '../analytics/telemetry';
import { useHostBridge } from '../bridge/host-adapter';
import { useWidgetCopy } from '../bridge/localization';
import {
  CompareProductsPayloadSchema,
  GetProductDetailsPayloadSchema,
  GetProductFacetsPayloadSchema,
  SearchProductsPayloadSchema,
  type ProductSummary,
} from '../contracts/products';
import {
  AppFrame,
  Button,
  CategoryChip,
  Checkbox,
  EmptyState,
  ErrorState,
  LiveRegion,
  SectionHeader,
  Select,
  SkeletonList,
  SourceNote,
} from '../design/primitives';
import { ProductCompareView } from './ProductCompareView';
import { ProductDetailView } from './ProductDetailView';
import { formatSpecValue, isStaleSnapshot } from './shared/productHelpers';
import { BrandIdentityBadge } from './shared/BrandIdentityBadge';
import { ProductThumb } from './shared/ProductThumb';

type SearchProductsPayload = z.infer<typeof SearchProductsPayloadSchema>;
type GetProductDetailsPayload = z.infer<typeof GetProductDetailsPayloadSchema>;
type CompareProductsPayload = z.infer<typeof CompareProductsPayloadSchema>;
type GetProductFacetsPayload = z.infer<typeof GetProductFacetsPayloadSchema>;

type ProductSubView =
  | { kind: 'list' }
  | { kind: 'detail'; payload: GetProductDetailsPayload }
  | { kind: 'compare'; payload: CompareProductsPayload };

const FALLBACK_FAMILIES = [
  { product_type: 'solar.painel', label: 'Painéis Solares' },
  { product_type: 'solar.inversor', label: 'Inversores Solares' },
  { product_type: 'solar.bateria', label: 'Baterias e Armazenamento' },
  { product_type: 'ev.wallbox', label: 'Carregadores EV Wallbox' },
  { product_type: 'ev.dc_rapido', label: 'Carregadores Rápidos DC' },
  { product_type: 'ev.ocpp_software', label: 'Software OCPP' },
];

export interface ProductsWidgetViewProps {
  initialOverride?: SearchProductsPayload;
  initialFacetsOverride?: GetProductFacetsPayload;
}

export const ProductsWidgetView: React.FC<ProductsWidgetViewProps> = ({
  initialOverride,
  initialFacetsOverride,
}) => {
  const { t, locale } = useWidgetCopy();
  const {
    rawToolOutput,
    toolInput,
    status,
    errorMessage,
    displayMode,
    capabilities,
    callTool,
    requestDisplayMode,
  } = useHostBridge();

  const initialSearch = useMemo(() => {
    const candidate = initialOverride ?? rawToolOutput;
    const parsed = SearchProductsPayloadSchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
  }, [initialOverride, rawToolOutput]);

  const initialFacets = useMemo(() => {
    if (initialFacetsOverride) return initialFacetsOverride;
    const parsed = GetProductFacetsPayloadSchema.safeParse(rawToolOutput);
    return parsed.success ? parsed.data : null;
  }, [initialFacetsOverride, rawToolOutput]);

  const [payload, setPayload] = useState<SearchProductsPayload | null>(initialSearch);
  const [facetsPayload, setFacetsPayload] = useState<GetProductFacetsPayload | null>(initialFacets);
  const [queryText, setQueryText] = useState<string>(String(toolInput.query ?? ''));
  const [productType, setProductType] = useState<string>(String(toolInput.product_type ?? ''));
  const [sortBy, setSortBy] = useState<string>(String(toolInput.sort ?? 'relevance'));
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [subView, setSubView] = useState<ProductSubView>({ kind: 'list' });
  const [loadingList, setLoadingList] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (initialSearch) {
      setPayload(initialSearch);
      recordMcpUiEvent({
        surface: 'products',
        action: 'widget_rendered',
        dedupeKey: `products:rendered:${initialSearch.data_as_of}`,
      });
    }
  }, [initialSearch]);

  useEffect(() => {
    if (initialFacets) {
      setFacetsPayload(initialFacets);
    }
  }, [initialFacets]);

  const runSearch = async (overrides?: {
    query?: string;
    product_type?: string;
    sort?: string;
    cursor?: string;
    brand_slug?: string;
    category_id?: number;
    append?: boolean;
  }) => {
    const args: Record<string, unknown> = {
      sort: overrides?.sort ?? sortBy,
      limit: 10,
    };
    const q = (overrides?.query ?? queryText).trim();
    const fam = (overrides?.product_type ?? productType).trim();
    if (q) args.query = q;
    if (fam) args.product_type = fam;
    if (overrides?.brand_slug) args.brand_slug = overrides.brand_slug;
    if (overrides?.category_id) args.category_id = overrides.category_id;
    if (overrides?.cursor) args.cursor = overrides.cursor;

    setLoadingList(true);
    setLocalError(null);
    const next = await callTool('search_products', args, SearchProductsPayloadSchema);
    setLoadingList(false);

    if (!next) {
      setLocalError('Não foi possível atualizar a busca de produtos neste host.');
      return;
    }

    setPayload((prev) => {
      if (overrides?.append && prev) {
        const seen = new Set(prev.data.products.map((p) => p.identity.id));
        const merged = [
          ...prev.data.products,
          ...next.data.products.filter((p) => !seen.has(p.identity.id)),
        ];
        return {
          ...next,
          data: {
            ...next.data,
            products: merged,
          },
        };
      }
      return next;
    });
    setAnnouncement(`${next.data.products.length} produtos exibidos.`);
    recordMcpUiEvent({
      surface: 'products',
      action: overrides?.append ? 'pagination_loaded' : 'filter_applied',
    });
  };

  const handleFamilyChange = async (nextFamily: string) => {
    setProductType(nextFamily);
    void runSearch({ product_type: nextFamily });
    if (nextFamily) {
      const nextFacets = await callTool(
        'get_product_facets',
        { product_type: nextFamily },
        GetProductFacetsPayloadSchema
      );
      if (nextFacets) setFacetsPayload(nextFacets);
    }
  };

  const handleOpenDetail = async (productId: number) => {
    setLoadingList(true);
    const detail = await callTool(
      'get_product_details',
      { product_id: productId },
      GetProductDetailsPayloadSchema
    );
    setLoadingList(false);
    if (detail) {
      setSubView({ kind: 'detail', payload: detail });
    } else {
      setLocalError('Ficha técnica indisponível neste momento.');
    }
  };

  const handleCompare = async (idsToCompare: number[] = selectedIds) => {
    if (idsToCompare.length < 2 || idsToCompare.length > 4) return;
    setLoadingList(true);
    const comparison = await callTool(
      'compare_products',
      { product_ids: idsToCompare },
      CompareProductsPayloadSchema
    );
    setLoadingList(false);
    if (comparison) {
      setSubView({ kind: 'compare', payload: comparison });
      recordMcpUiEvent({
        surface: 'products',
        action: 'comparison_started',
      });
    } else {
      setLocalError('Não foi possível abrir o comparador técnico.');
    }
  };

  const toggleSelect = (productId: number, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(productId)) return prev;
        if (prev.length >= 4) {
          setAnnouncement('Máximo de 4 produtos por comparação.');
          return prev;
        }
        return [...prev, productId];
      }
      return prev.filter((id) => id !== productId);
    });
  };

  if (subView.kind === 'detail') {
    return (
      <ProductDetailView
        initialOverride={subView.payload}
        onBack={() => setSubView({ kind: 'list' })}
        onSelectVariant={(id) => void handleOpenDetail(id)}
        onCompareWith={(ids) => void handleCompare(ids)}
      />
    );
  }

  if (subView.kind === 'compare') {
    return (
      <ProductCompareView
        initialOverride={subView.payload}
        onBack={() => setSubView({ kind: 'list' })}
        onSelectProduct={(id) => void handleOpenDetail(id)}
      />
    );
  }

  const effectiveLoading = loadingList || (!payload && !facetsPayload && status === 'loading');
  const effectiveError =
    localError ||
    (status === 'offline' ? 'Sem conexão para consultar o catálogo público de produtos.' : errorMessage);

  if (!payload && effectiveLoading) {
    return (
      <AppFrame label={t('Catálogo público de produtos')} busy>
        <SectionHeader
          title="Catálogo Técnico de Produtos"
          subtitle="Carregando equipamentos solares e EV ativos..."
        />
        <SkeletonList count={3} />
      </AppFrame>
    );
  }

  if (!payload && !facetsPayload) {
    return (
      <AppFrame label={t('Catálogo público de produtos')}>
        {effectiveError ? (
          <ErrorState message={effectiveError} onRetry={() => void runSearch()} />
        ) : (
          <EmptyState
            title="Nenhum resultado carregado"
            description="Pesquise por nome, marca ou família técnica para explorar equipamentos."
            action={
              <Button variant="primary" onClick={() => void runSearch({ query: '' })}>
                Carregar produtos ativos
              </Button>
            }
          />
        )}
      </AppFrame>
    );
  }

  const familyOptions = facetsPayload?.data.families.length
    ? facetsPayload.data.families
    : FALLBACK_FAMILIES;
  const products: ProductSummary[] = payload?.data.products ?? [];
  const totalCount = payload?.data.total_count ?? products.length;
  const anyVerified = products.some((p) => p.verification_summary.verified_specs_count > 0);
  const activeEnvelope = payload ?? facetsPayload;
  const stale = activeEnvelope ? isStaleSnapshot(activeEnvelope.data_as_of) : false;

  return (
    <AppFrame label={t('Catálogo público de produtos')} busy={loadingList}>
      <LiveRegion message={announcement} />

      <SectionHeader
        title="Catálogo Técnico de Produtos"
        subtitle={
          payload
            ? `${totalCount} produto(s) ativo(s) encontrado(s)`
            : 'Explore famílias técnicas e facetas ativas'
        }
        action={
          capabilities.canRequestDisplayMode && displayMode !== 'fullscreen' ? (
            <Button
              variant="secondary"
              onClick={() => void requestDisplayMode('fullscreen')}
            >
              Tela cheia
            </Button>
          ) : undefined
        }
      />

      {stale ? (
        <div className="as-banner-warn" role="status">
          Snapshot com mais de 72h. Aplique uma nova busca para atualizar os registros.
        </div>
      ) : null}

      {effectiveError ? (
        <ErrorState message={effectiveError} onRetry={() => void runSearch()} />
      ) : null}

      <form
        className="as-filter-bar"
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
      >
        <div className="as-stack" style={{ gap: '4px', minWidth: 0 }}>
          <label htmlFor="as-product-query" className="as-meta" style={{ fontWeight: 500 }}>
            Buscar produto ou marca
          </label>
          <input
            id="as-product-query"
            type="search"
            className="as-input"
            placeholder="Ex.: 585W, inversor, wallbox..."
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
          />
        </div>

        <Select
          id="as-product-family"
          label="Família técnica"
          value={productType}
          onChange={(e) => void handleFamilyChange(e.target.value)}
        >
          <option value="">Todas as famílias</option>
          {familyOptions.map((fam) => (
            <option key={fam.product_type} value={fam.product_type}>
              {fam.label}
            </option>
          ))}
        </Select>

        <Select
          id="as-product-sort"
          label="Ordenação"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            void runSearch({ sort: e.target.value });
          }}
        >
          <option value="relevance">Relevância cadastral</option>
          <option value="name_asc">Nome (A–Z)</option>
          <option value="newest">Mais recentes</option>
        </Select>

        <div className="as-row as-wrap">
          <Button type="submit" variant="primary" disabled={loadingList}>
            {loadingList ? 'Buscando...' : 'Buscar'}
          </Button>
          {queryText || productType ? (
            <Button
              variant="ghost"
              onClick={() => {
                setQueryText('');
                setProductType('');
                void runSearch({ query: '', product_type: '' });
              }}
            >
              Limpar filtros
            </Button>
          ) : null}
        </div>
      </form>

      {facetsPayload ? (
        <div className="as-card as-stack" style={{ gap: '8px' }}>
          <span className="as-meta" style={{ fontWeight: 600 }}>
            Famílias e filtros disponíveis
          </span>
          <div className="as-row as-wrap" style={{ gap: '6px' }}>
            {facetsPayload.data.brands.slice(0, 6).map((b) => (
              <Button
                key={b.slug}
                variant="secondary"
                onClick={() => void runSearch({ brand_slug: b.slug })}
              >
                {b.name} ({b.products_count})
              </Button>
            ))}
            {facetsPayload.data.facets.slice(0, 4).map((f) => {
              const summary = Array.isArray(f.options)
                ? `${f.options.length} opções`
                : f.options && typeof f.options === 'object'
                  ? `${f.options.min ?? '—'}–${f.options.max ?? '—'}${f.unit ? ` ${f.unit}` : ''}`
                  : `${f.available_count} ativos`;
              return <CategoryChip key={f.key} label={`${f.label}: ${summary}`} />;
            })}
          </div>
        </div>
      ) : null}

      {products.length > 0 && !anyVerified ? (
        <div className="as-banner-warn" role="status">
          Atributos exibidos em caráter informativo (<code>source_reported</code>). Vínculos com empresas não representam estoque ou oferta fechada.
        </div>
      ) : null}

      {selectedIds.length > 0 ? (
        <div className="as-card as-row as-between as-wrap" role="region" aria-label="Bandeja de comparação">
          <span className="as-meta" style={{ color: 'var(--as-text)', fontWeight: 600 }}>
            {selectedIds.length}/4 selecionado(s) para comparação técnica
          </span>
          <div className="as-row as-wrap">
            <Button variant="ghost" onClick={() => setSelectedIds([])}>
              Limpar seleção
            </Button>
            <Button
              variant="primary"
              disabled={selectedIds.length < 2 || loadingList}
              onClick={() => void handleCompare()}
            >
              Comparar ({selectedIds.length})
            </Button>
          </div>
        </div>
      ) : null}

      {payload && products.length === 0 ? (
        <EmptyState
          title="Nenhum produto ativo encontrado"
          description="Tente remover um filtro ou escolher outra família técnica."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQueryText('');
                setProductType('');
                void runSearch({ query: '', product_type: '' });
              }}
            >
              Ver catálogo completo
            </Button>
          }
        />
      ) : null}

      {products.length > 0 ? (
        <div className="as-product-grid">
          {products.map((item) => {
            const checked = selectedIds.includes(item.identity.id);
            const partialSpecs = item.key_specifications.length === 0;
            return (
              <article key={item.identity.id} className="as-card as-stack" style={{ gap: '8px' }}>
                <div className="as-row" style={{ alignItems: 'flex-start', gap: '10px' }}>
                  <ProductThumb
                    name={item.identity.name}
                    imageUrl={item.identity.image_url}
                    visual={item.identity.visual}
                    productType={item.identity.product_family.product_type}
                    categories={item.categories}
                    specs={item.key_specifications}
                    size={56}
                    illustrativeLabelMode="compact"
                  />
                  <div className="as-stack" style={{ gap: '2px', flex: 1, minWidth: 0 }}>
                    <h2 className="as-title-md as-name">{item.identity.name}</h2>
                    <div className="as-row as-wrap" style={{ gap: '6px', alignItems: 'center' }}>
                      <BrandIdentityBadge brand={item.identity.brand} size={18} />
                      <span className="as-meta as-break">· SKU {item.identity.sku}</span>
                    </div>
                    {item.identity.product_family.label ? (
                      <CategoryChip label={item.identity.product_family.label} />
                    ) : null}
                  </div>
                </div>

                {partialSpecs ? (
                  <span className="as-meta">Especificações principais não cadastradas.</span>
                ) : (
                  <div className="as-row as-wrap" style={{ gap: '6px' }}>
                    {item.key_specifications.slice(0, 3).map((spec) => (
                      <span
                        key={spec.key}
                        className={spec.verification_status === 'verified' ? 'as-badge-verified' : 'as-chip'}
                      >
                        {spec.label}:{' '}
                        {formatSpecValue(spec.value, spec.normalized_unit ?? spec.original_unit, locale)}
                      </span>
                    ))}
                  </div>
                )}

                <div className="as-meta">
                  {item.declared_suppliers_count} vínculo(s) cadastral(is) ·{' '}
                  {item.offer_available ? 'Oferta declarada' : 'Oferta não cadastrada'}
                </div>

                <div className="as-row as-between as-wrap" style={{ marginTop: 'auto' }}>
                  <Checkbox
                    id={`compare-${item.identity.id}`}
                    label="Comparar"
                    checked={checked}
                    disabled={!checked && selectedIds.length >= 4}
                    onChange={(next) => toggleSelect(item.identity.id, next)}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => void handleOpenDetail(item.identity.id)}
                  >
                    Ver ficha
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {payload?.data.next_cursor ? (
        <div className="as-row" style={{ justifyContent: 'center' }}>
          <Button
            variant="secondary"
            disabled={loadingList}
            onClick={() => void runSearch({ cursor: payload.data.next_cursor ?? undefined, append: true })}
          >
            {loadingList ? 'Carregando...' : 'Carregar mais produtos'}
          </Button>
        </div>
      ) : null}

      {activeEnvelope ? (
        <SourceNote
          sourceType={activeEnvelope.source_type}
          dataAsOf={activeEnvelope.data_as_of}
          limitations={activeEnvelope.limitations}
        />
      ) : null}
    </AppFrame>
  );
};
