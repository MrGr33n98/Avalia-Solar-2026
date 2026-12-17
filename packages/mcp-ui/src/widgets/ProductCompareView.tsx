import React, { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { recordMcpUiEvent } from '../analytics/telemetry';
import { useHostBridge } from '../bridge/host-adapter';
import { useWidgetCopy } from '../bridge/localization';
import {
  CompareProductsPayloadSchema,
  type ProductComparisonRowSchema,
} from '../contracts/products';
import {
  AppFrame,
  Button,
  EmptyState,
  ErrorState,
  LiveRegion,
  SectionHeader,
  SkeletonList,
  SourceNote,
} from '../design/primitives';
import {
  formatSpecValue,
  isStaleSnapshot,
  nonComparableReasonLabel,
  verificationStatusLabel,
} from './shared/productHelpers';
import { BrandIdentityBadge } from './shared/BrandIdentityBadge';
import { ProductThumb } from './shared/ProductThumb';

type CompareProductsPayload = z.infer<typeof CompareProductsPayloadSchema>;
type ProductComparisonRow = z.infer<typeof ProductComparisonRowSchema>;

export interface ProductCompareViewProps {
  initialOverride?: CompareProductsPayload | null;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onBack?: () => void;
  onSelectProduct?: (productId: number) => void;
}

export const ProductCompareView: React.FC<ProductCompareViewProps> = ({
  initialOverride,
  loading: externalLoading = false,
  errorMessage: externalError = null,
  onRetry,
  onBack,
  onSelectProduct,
}) => {
  const { t, locale } = useWidgetCopy();
  const {
    rawToolOutput,
    status,
    errorMessage: hostError,
    displayMode,
    capabilities,
    requestDisplayMode,
  } = useHostBridge();

  const parsedPayload = useMemo(() => {
    const candidate = initialOverride ?? rawToolOutput;
    const parsed = CompareProductsPayloadSchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
  }, [initialOverride, rawToolOutput]);

  const effectiveError =
    externalError || (status === 'offline' ? 'Host offline: reconecte para comparar produtos.' : hostError);
  const effectiveLoading =
    externalLoading || (!parsedPayload && !effectiveError && status === 'loading');

  const [mode, setMode] = useState<'conclusive' | 'descriptive'>('descriptive');
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [focusedKey, setFocusedKey] = useState('');

  useEffect(() => {
    if (!parsedPayload) return;
    setMode(parsedPayload.data.conclusive_rows.length > 0 ? 'conclusive' : 'descriptive');
    recordMcpUiEvent({
      surface: 'product-compare',
      action: 'widget_rendered',
      dedupeKey: `product-compare:${parsedPayload.data_as_of}:${parsedPayload.data.products.map((p) => p.id).join('-')}`,
    });
  }, [parsedPayload]);

  if (!parsedPayload) {
    return (
      <AppFrame label={t('Comparador técnico de produtos')} busy={effectiveLoading}>
        {effectiveLoading ? (
          <>
            <SectionHeader
              title={t('Comparador Técnico de Produtos')}
              subtitle={t('Carregando matriz comparativa...')}
            />
            <SkeletonList count={2} />
          </>
        ) : effectiveError ? (
          <ErrorState message={effectiveError} onRetry={onRetry} />
        ) : (
          <EmptyState
            title={t('Nenhuma comparação de produtos carregada')}
            description={t('Selecione de 2 a 4 produtos ativos para comparar especificações lado a lado.')}
            action={
              onBack ? (
                <Button variant="secondary" onClick={onBack}>
                  {t('← Voltar ao catálogo')}
                </Button>
              ) : undefined
            }
          />
        )}
      </AppFrame>
    );
  }

  const data = parsedPayload.data;
  const sourceRows: ProductComparisonRow[] =
    mode === 'conclusive' ? data.conclusive_rows : data.descriptive_rows;

  const visibleRows = differencesOnly
    ? sourceRows.filter((row) => {
        const formatted = data.products.map((prod) => {
          const cell = row.values.find((v) => v.product_id === prod.id);
          return cell ? formatSpecValue(cell.value, cell.normalized_unit ?? row.unit, locale) : 'missing';
        });
        return new Set(formatted).size > 1;
      })
    : sourceRows;

  const activeRow = visibleRows.find((r) => r.key === focusedKey) ?? visibleRows[0] ?? null;
  const stale = isStaleSnapshot(parsedPayload.data_as_of);

  return (
    <AppFrame label={t('Comparador técnico de produtos')}>
      <LiveRegion
        message={`Comparando ${data.products.length} produtos em modo ${mode === 'conclusive' ? 'conclusivo' : 'descritivo'}.`}
      />

      <SectionHeader
        title={`Comparação técnica (${data.products.length} produtos)`}
        subtitle={`Modo ${data.comparison_mode} · sem ranking automático`}
        action={
          <div className="as-row as-wrap">
            {onBack ? (
              <Button variant="ghost" onClick={onBack}>
                ← Voltar
              </Button>
            ) : null}
            {capabilities.canRequestDisplayMode && displayMode !== 'fullscreen' ? (
              <Button
                variant="secondary"
                onClick={() => void requestDisplayMode('fullscreen')}
              >
                Tela cheia
              </Button>
            ) : null}
          </div>
        }
      />

      {stale ? (
        <div className="as-banner-warn" role="status">
          Snapshot com mais de 72h. Solicite nova comparação se precisar de dados atualizados.
        </div>
      ) : null}

      <div className="as-banner-info" role="note">
        <strong>Governança técnica:</strong> {data.ranking_disabled_reason}
      </div>

      {data.conclusive_rows.length === 0 ? (
        <div className="as-banner-warn" role="status">
          Nenhuma especificação possui evidência verificada conclusiva nesta amostra. Exibindo valores declarados pela fonte (<code>source_reported</code>) em caráter estritamente descritivo.
        </div>
      ) : null}

      <div className="as-row as-between as-wrap">
        <div className="as-row as-wrap" role="group" aria-label="Camada de evidência">
          <Button
            variant={mode === 'descriptive' ? 'primary' : 'secondary'}
            aria-pressed={mode === 'descriptive'}
            onClick={() => setMode('descriptive')}
          >
            Descritiva ({data.descriptive_rows.length})
          </Button>
          <Button
            variant={mode === 'conclusive' ? 'primary' : 'secondary'}
            aria-pressed={mode === 'conclusive'}
            onClick={() => setMode('conclusive')}
          >
            Conclusiva verificada ({data.conclusive_rows.length})
          </Button>
          <Button
            variant={differencesOnly ? 'primary' : 'secondary'}
            aria-pressed={differencesOnly}
            onClick={() => setDifferencesOnly((prev) => !prev)}
          >
            {differencesOnly ? 'Mostrando diferenças' : 'Apenas diferenças'}
          </Button>
        </div>
      </div>

      {mode === 'conclusive' && data.conclusive_rows.length === 0 ? (
        <EmptyState
          title="Sem linhas conclusivas elegíveis"
          description="Nenhuma linha atende ao critério estrito de evidência verificada em condições compatíveis. Alterne para a visão descritiva para inspecionar os dados declarados."
          action={
            <Button variant="primary" onClick={() => setMode('descriptive')}>
              Ver matriz descritiva
            </Button>
          }
        />
      ) : visibleRows.length === 0 ? (
        <EmptyState
          title="Nenhuma diferença encontrada"
          description="Os valores exibidos neste conjunto coincidem nos critérios selecionados."
          action={
            <Button variant="secondary" onClick={() => setDifferencesOnly(false)}>
              Mostrar todos os critérios
            </Button>
          }
        />
      ) : (
        <>
          <div className="as-table-wrap" tabIndex={0} role="region" aria-label="Matriz técnica de produtos">
            <table className="as-table" data-count={data.products.length}>
              <caption className="as-sr-only">Matriz comparativa de especificações técnicas</caption>
              <thead>
                <tr>
                  <th scope="col">Especificação</th>
                  {data.products.map((prod) => {
                    const cov = data.technical_coverage[String(prod.id)];
                    return (
                      <th key={prod.id} scope="col">
                        <div className="as-stack" style={{ gap: '4px' }}>
                          <div className="as-row" style={{ gap: '8px', alignItems: 'flex-start' }}>
                            <ProductThumb
                              name={prod.name}
                              imageUrl={prod.image_url}
                              visual={prod.visual}
                              productType={prod.product_family.product_type}
                              size={32}
                              illustrativeLabelMode="compact"
                            />
                            <div className="as-stack" style={{ gap: '2px', minWidth: 0 }}>
                              {onSelectProduct ? (
                                <button
                                  type="button"
                                  className="as-btn-ghost as-break"
                                  style={{ textAlign: 'left', padding: 0, minHeight: '24px', border: 0, font: 'inherit', fontWeight: 600 }}
                                  onClick={() => onSelectProduct(prod.id)}
                                >
                                  {prod.name}
                                </button>
                              ) : (
                                <span className="as-name" style={{ fontWeight: 600 }}>
                                  {prod.name}
                                </span>
                              )}
                              <div className="as-row as-wrap" style={{ gap: '4px', alignItems: 'center' }}>
                                <BrandIdentityBadge brand={prod.brand} size={18} />
                                <span className="as-meta">· SKU {prod.sku}</span>
                              </div>
                            </div>
                          </div>
                          {cov ? (
                            <span className="as-meta as-tabular">
                              Cobertura: {cov.verified} verif. · {cov.reported} decl.
                            </span>
                          ) : null}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">
                      <div className="as-stack" style={{ gap: '2px' }}>
                        <span>{row.label}</span>
                        {row.unit ? <span className="as-meta">({row.unit})</span> : null}
                      </div>
                    </th>
                    {data.products.map((prod) => {
                      const cell = row.values.find((v) => v.product_id === prod.id);
                      const statusLabel = cell ? verificationStatusLabel(cell.verification_status) : 'Não informado';
                      return (
                        <td key={prod.id}>
                          <div className="as-stack" style={{ gap: '4px' }}>
                            <strong className="as-tabular">
                              {cell ? formatSpecValue(cell.value, cell.normalized_unit ?? row.unit, locale) : 'Não informado'}
                            </strong>
                            <span className={cell?.verification_status === 'verified' ? 'as-badge-verified' : 'as-badge-warn'}>
                              {statusLabel}
                            </span>
                            {cell?.measurement_condition ? (
                              <span className="as-meta">Condição: {cell.measurement_condition}</span>
                            ) : null}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {activeRow ? (
            <div className="as-card as-stack" style={{ gap: '8px' }}>
              <div className="as-row as-between as-wrap">
                <span className="as-title-md">Inspeção por critério</span>
                <label className="as-row" style={{ gap: '6px' }}>
                  <span className="as-meta">Critério:</span>
                  <select
                    aria-label="Selecionar critério em foco"
                    className="as-select"
                    style={{ width: 'auto', minHeight: '36px' }}
                    value={activeRow.key}
                    onChange={(e) => setFocusedKey(e.target.value)}
                  >
                    {visibleRows.map((row) => (
                      <option key={row.key} value={row.key}>
                        {row.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="as-spec-list">
                {data.products.map((prod) => {
                  const cell = activeRow.values.find((v) => v.product_id === prod.id);
                  return (
                    <div key={prod.id} className="as-card as-stack" style={{ padding: '8px', gap: '2px' }}>
                      <span className="as-meta">{prod.name}</span>
                      <strong className="as-tabular">
                        {cell
                          ? formatSpecValue(cell.value, cell.normalized_unit ?? activeRow.unit, locale)
                          : 'Não informado'}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </>
      )}

      {data.non_comparable.length > 0 ? (
        <div className="as-card as-stack" style={{ gap: '6px' }}>
          <h2 className="as-title-md">Critérios excluídos da comparação conclusiva ({data.non_comparable.length})</h2>
          <div className="as-row as-wrap" style={{ gap: '6px' }}>
            {data.non_comparable.map((item) => (
              <span key={item.key} className="as-chip">
                {item.label}: {nonComparableReasonLabel(item.reason)}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <SourceNote
        sourceType={parsedPayload.source_type}
        dataAsOf={parsedPayload.data_as_of}
        limitations={parsedPayload.limitations}
      />
    </AppFrame>
  );
};
