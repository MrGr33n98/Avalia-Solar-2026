import React, { useEffect, useMemo } from 'react';
import { z } from 'zod';
import { sanitizeExternalHttpsUrl } from '../bridge/capabilities';
import { recordMcpUiEvent } from '../analytics/telemetry';
import { useHostBridge } from '../bridge/host-adapter';
import { useWidgetCopy } from '../bridge/localization';
import { GetProductDetailsPayloadSchema } from '../contracts/products';
import {
  AppFrame,
  Button,
  CategoryChip,
  EmptyState,
  ErrorState,
  LinkButton,
  LiveRegion,
  SectionHeader,
  SkeletonList,
  SourceNote,
  VerificationBadge,
} from '../design/primitives';
import {
  formatSpecValue,
  isStaleSnapshot,
  relationshipTypeLabel,
  verificationStatusLabel,
} from './shared/productHelpers';
import { BrandIdentityBadge } from './shared/BrandIdentityBadge';
import { ProductThumb } from './shared/ProductThumb';

type GetProductDetailsPayload = z.infer<typeof GetProductDetailsPayloadSchema>;

export interface ProductDetailViewProps {
  initialOverride?: GetProductDetailsPayload | null;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onBack?: () => void;
  onSelectVariant?: (productId: number) => void;
  onCompareWith?: (productIds: number[]) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  initialOverride,
  loading: externalLoading = false,
  errorMessage: externalError = null,
  onRetry,
  onBack,
  onSelectVariant,
  onCompareWith,
}) => {
  const { t, locale } = useWidgetCopy();
  const { rawToolOutput, status, errorMessage: hostError } = useHostBridge();

  const parsedPayload = useMemo(() => {
    const candidate = initialOverride ?? rawToolOutput;
    const parsed = GetProductDetailsPayloadSchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
  }, [initialOverride, rawToolOutput]);

  const effectiveError =
    externalError || (status === 'offline' ? 'Host offline: reconecte para consultar a ficha técnica.' : hostError);
  const effectiveLoading =
    externalLoading || (!parsedPayload && !effectiveError && status === 'loading');

  useEffect(() => {
    if (!parsedPayload) return;
    recordMcpUiEvent({
      surface: 'product',
      action: 'widget_rendered',
      dedupeKey: `product:${parsedPayload.data.product.identity.id}:${parsedPayload.data_as_of}`,
    });
  }, [parsedPayload]);

  if (!parsedPayload) {
    return (
      <AppFrame label={t('Ficha técnica do produto')} busy={effectiveLoading}>
        {effectiveLoading ? (
          <>
            <SectionHeader
              title={t('Ficha Técnica do Produto')}
              subtitle={t('Carregando especificações e vínculos declarados...')}
            />
            <SkeletonList count={2} />
          </>
        ) : effectiveError ? (
          <ErrorState message={effectiveError} onRetry={onRetry} />
        ) : (
          <EmptyState
            title={t('Produto não localizado')}
            description={t('Nenhum produto ativo foi encontrado para os parâmetros informados.')}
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

  const product = parsedPayload.data.product;
  const { identity, commercial_offer: offer } = product;
  const safeDetailUrl = sanitizeExternalHttpsUrl(identity.detail_url);
  const stale = isStaleSnapshot(parsedPayload.data_as_of);
  const hasVerifiedSpecs = product.specifications.some((s) => s.verification_status === 'verified');
  const firstVariant = product.variants[0];

  return (
    <AppFrame label={`Ficha técnica — ${identity.name}`}>
      <LiveRegion message={`Exibindo ficha técnica de ${identity.name}.`} />

      <SectionHeader
        title="Ficha Técnica do Produto"
        subtitle={`${identity.product_family.label ?? 'Equipamento'} · SKU ${identity.sku}`}
        action={
          <div className="as-row as-wrap">
            {onBack ? (
              <Button variant="ghost" onClick={onBack}>
                ← Voltar
              </Button>
            ) : null}
            {safeDetailUrl ? (
              <LinkButton href={safeDetailUrl} variant="secondary">
                Ver no catálogo
              </LinkButton>
            ) : null}
          </div>
        }
      />

      {stale ? (
        <div className="as-banner-warn" role="status">
          Snapshot com mais de 72h. Recarregue a consulta para confirmar especificações recentes.
        </div>
      ) : null}

      <div className="as-card as-stack" style={{ gap: '10px' }}>
        <div className="as-row" style={{ alignItems: 'flex-start', gap: '12px' }}>
          <ProductThumb
            name={identity.name}
            imageUrl={identity.image_url}
            visual={identity.visual}
            productType={identity.product_family.product_type}
            categories={product.categories}
            specs={product.specifications}
            size={64}
            illustrativeLabelMode="full"
          />
          <div className="as-stack" style={{ gap: '4px', flex: 1, minWidth: 0 }}>
            <h2 className="as-title-lg as-name">{identity.name}</h2>
            <div className="as-row as-wrap" style={{ gap: '6px' }}>
              <span className="as-chip">
                <BrandIdentityBadge brand={identity.brand} size={18} prefix="Marca:" />
              </span>
              <span className="as-chip">SKU: {identity.sku}</span>
              {identity.product_family.label ? <CategoryChip label={identity.product_family.label} /> : null}
            </div>
            {identity.manufacturer ? (
              <div className="as-row as-wrap" style={{ gap: '6px', marginTop: '2px' }}>
                <span className="as-meta">Empresa fabricante cadastrada: {identity.manufacturer.name}</span>
                <VerificationBadge state={identity.manufacturer.verification_state} />
              </div>
            ) : (
              <span className="as-meta">Fabricante independente não vinculado explicitamente.</span>
            )}
          </div>
        </div>

        {product.short_description ? (
          <p className="as-meta" style={{ margin: 0, color: 'var(--as-text)' }}>
            {product.short_description}
          </p>
        ) : null}

        {product.categories.length > 0 ? (
          <div className="as-row as-wrap" style={{ gap: '6px' }}>
            {product.categories.map((cat) => (
              <CategoryChip key={cat.id} label={cat.name} />
            ))}
          </div>
        ) : null}
      </div>

      <div className="as-card as-stack" style={{ gap: '8px' }}>
        <div className="as-row as-between as-wrap">
          <h3 className="as-title-md">Especificações Técnicas ({product.specifications.length})</h3>
          {onCompareWith && firstVariant ? (
            <Button variant="secondary" onClick={() => onCompareWith([identity.id, firstVariant.id])}>
              Comparar com {firstVariant.name}
            </Button>
          ) : null}
        </div>

        {product.specifications.length === 0 ? (
          <p className="as-meta" style={{ margin: 0 }}>
            Nenhuma especificação estruturada cadastrada para este produto.
          </p>
        ) : (
          <>
            {!hasVerifiedSpecs ? (
              <div className="as-banner-warn" role="status">
                Especificações exibidas com status <code>source_reported</code> (declaradas pela fonte, sem auditoria documental concluída).
              </div>
            ) : null}
            <div className="as-spec-list">
              {product.specifications.map((spec) => {
                const safeDocUrl = sanitizeExternalHttpsUrl(spec.evidence?.source_url);
                return (
                  <div key={spec.key} className="as-card as-stack" style={{ padding: '10px', gap: '4px' }}>
                    <div className="as-row as-between as-wrap">
                      <span className="as-meta" style={{ fontWeight: 600 }}>
                        {spec.label}
                      </span>
                      <span className={spec.verification_status === 'verified' ? 'as-badge-verified' : 'as-badge-warn'}>
                        {verificationStatusLabel(spec.verification_status)}
                      </span>
                    </div>
                    <div className="as-tabular" style={{ fontSize: '15px', fontWeight: 600 }}>
                      {formatSpecValue(spec.value, spec.normalized_unit ?? spec.original_unit, locale)}
                    </div>
                    {spec.measurement_condition ? (
                      <span className="as-meta">Condição de medição: {spec.measurement_condition}</span>
                    ) : null}
                    {spec.evidence?.document_revision ? (
                      <span className="as-meta">Revisão doc.: {spec.evidence.document_revision}</span>
                    ) : null}
                    {safeDocUrl ? (
                      <div className="as-row" style={{ marginTop: '4px' }}>
                        <LinkButton href={safeDocUrl} variant="ghost">
                          Fonte / Datasheet
                        </LinkButton>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="as-card as-stack" style={{ gap: '8px' }}>
        <h3 className="as-title-md">Oferta Comercial e Vínculos Cadastrais</h3>
        {offer.availability === 'unknown' || offer.price === null ? (
          <div className="as-banner-info" role="status">
            <strong>Oferta comercial indisponível:</strong> preço, estoque e prazo não estão cadastrados em <code>ProductOffer</code> neste momento.
          </div>
        ) : (
          <div className="as-row as-wrap" style={{ gap: '10px' }}>
            <span className="as-chip">Preço declarado: R$ {offer.price.toLocaleString(locale)}</span>
            {offer.stock !== null ? <span className="as-chip">Estoque: {offer.stock}</span> : null}
            {offer.lead_time_days !== null ? <span className="as-chip">Prazo: {offer.lead_time_days} dias</span> : null}
          </div>
        )}

        {product.declared_suppliers.length === 0 ? (
          <p className="as-meta" style={{ margin: 0 }}>
            Nenhuma empresa vinculada ao cadastro deste item.
          </p>
        ) : (
          <div className="as-card-list">
            {product.declared_suppliers.map((sup) => {
              const safeProfile = sanitizeExternalHttpsUrl(sup.profile_url);
              return (
                <div key={`${sup.company_id}-${sup.relationship_type}`} className="as-card as-stack" style={{ padding: '10px', gap: '6px' }}>
                  <div className="as-row as-between as-wrap">
                    <div className="as-stack" style={{ gap: '2px', minWidth: 0 }}>
                      <strong className="as-break">{sup.company_name}</strong>
                      <span className="as-meta">{relationshipTypeLabel(sup.relationship_type)}</span>
                    </div>
                    <VerificationBadge state={sup.verification_state} />
                  </div>
                  <div className="as-row as-wrap" style={{ gap: '6px' }}>
                    {sup.declaration_only ? (
                      <span className="as-badge-warn">Apenas vínculo cadastral (sem estoque/preço comprovado)</span>
                    ) : null}
                    {!sup.authorized ? (
                      <span className="as-chip">Revenda autorizada não comprovada</span>
                    ) : (
                      <span className="as-badge-verified">Autorizado</span>
                    )}
                    {sup.territories.length > 0 ? (
                      <span className="as-chip">Regiões: {sup.territories.join(', ')}</span>
                    ) : null}
                  </div>
                  {safeProfile ? (
                    <div className="as-row">
                      <LinkButton href={safeProfile} variant="ghost">
                        Ver empresa
                      </LinkButton>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {product.variants.length > 0 ? (
        <div className="as-card as-stack" style={{ gap: '8px' }}>
          <h3 className="as-title-md">Modelos da mesma marca ({product.variants.length})</h3>
          <div className="as-card-list">
            {product.variants.map((variant) => {
              const safeVariantUrl = sanitizeExternalHttpsUrl(variant.detail_url);
              return (
                <div key={variant.id} className="as-row as-between as-wrap" style={{ padding: '6px 0', borderBottom: '1px solid var(--as-border-subtle)' }}>
                  <div className="as-stack" style={{ gap: '2px', minWidth: 0 }}>
                    <strong className="as-break">{variant.name}</strong>
                    <span className="as-meta">
                      SKU {variant.sku}
                      {variant.distinguishing_specs[0]
                        ? ` · ${variant.distinguishing_specs[0].label}: ${formatSpecValue(
                            variant.distinguishing_specs[0].value,
                            variant.distinguishing_specs[0].normalized_unit,
                            locale
                          )}`
                        : ''}
                    </span>
                  </div>
                  {onSelectVariant ? (
                    <Button variant="secondary" onClick={() => onSelectVariant(variant.id)}>
                      Abrir ficha
                    </Button>
                  ) : safeVariantUrl ? (
                    <LinkButton href={safeVariantUrl} variant="secondary">
                      Abrir
                    </LinkButton>
                  ) : null}
                </div>
              );
            })}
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
