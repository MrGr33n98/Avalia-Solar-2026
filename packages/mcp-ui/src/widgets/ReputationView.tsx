import { useWidgetCopy } from '../bridge/localization';
import React from 'react';
import type { GetIntegratorReputationPayload } from '../contracts/schemas';
import { ReviewDistribution } from '../blocks/ReviewDistribution';
import {
  AppFrame,
  Button,
  EmptyState,
  ErrorState,
  LogoAvatar,
  Metric,
  RatingInline,
  SectionHeader,
  SkeletonList,
  SourceNote,
  VerificationBadge,
} from '../design/primitives';

export interface ReputationViewProps {
  companyName?: string;
  verificationState?: 'platform_verified' | 'unverified';
  payload: GetIntegratorReputationPayload | null;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onBack?: () => void;
}

export const ReputationView: React.FC<ReputationViewProps> = ({
  companyName,
  verificationState,
  payload,
  loading = false,
  errorMessage = null,
  onRetry,
  onBack,
}) => {
  const { t } = useWidgetCopy();
  if (loading && !payload) {
    return (
      <AppFrame label={t("Reputação pública")} busy>
        <SectionHeader title={companyName ?? t('Reputação Pública')} subtitle={t("Carregando avaliações aprovadas...")} />
        <SkeletonList count={1} />
      </AppFrame>
    );
  }

  if (errorMessage && !payload) {
    return (
      <AppFrame label={t("Reputação pública")}>
        <ErrorState message={errorMessage} onRetry={onRetry} />
      </AppFrame>
    );
  }

  if (!payload) {
    return (
      <AppFrame label={t("Reputação pública")}>
        <EmptyState
          title={t("Reputação indisponível")}
          description={t("Nenhuma empresa selecionada para exibir reputação pública.")}
        />
      </AppFrame>
    );
  }

  const { total_approved, average_rating, rating_distribution, verified_total, replied_total, sample_size } =
    payload.data;
  // A identidade vem do próprio payload; as props só a completam quando o host
  // já conhece a empresa (fluxo de busca → reputação).
  const identity = payload.data.company;
  const resolvedName = companyName ?? identity?.name ?? null;
  const resolvedVerification = verificationState ?? identity?.verification_state;

  return (
    <AppFrame label={`${t('Reputação pública')} ${resolvedName ?? ''}`.trim()}>
      <SectionHeader
        title={t('Reputação pública')}
        subtitle={t("Somente avaliações aprovadas pela moderação Avalia Solar")}
        action={
          onBack ? (
            <Button variant="ghost" onClick={onBack}>
              {t("← Voltar")}
            </Button>
          ) : undefined
        }
      />

      {resolvedName ? (
        <div className="as-row" style={{ alignItems: 'flex-start', gap: '12px' }} data-testid="reputation-identity">
          <LogoAvatar name={resolvedName} logoUrl={identity?.logo_url} imageVersion={identity?.image_version} />
          <div className="as-stack" style={{ gap: '4px', flex: 1, minWidth: 0 }}>
            <h2 className="as-title-md as-name">{resolvedName}</h2>
            {resolvedVerification ? (
              <div className="as-row as-wrap">
                <VerificationBadge state={resolvedVerification} showExplanation />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="as-card as-stack" style={{ gap: '12px' }}>
        <div className="as-row as-between as-wrap">
          <RatingInline average={average_rating} count={total_approved} size="lg" />
          <span className="as-meta as-tabular">{t('Amostra:')} {sample_size}</span>
        </div>

        {total_approved > 0 && total_approved <= 5 ? (
          <div className="as-meta" role="note" style={{ color: 'var(--as-brand-solar)' }}>
            Amostra reduzida ({total_approved}{' '}
            {total_approved === 1 ? 'avaliação aprovada' : 'avaliações aprovadas'}). Avalie com cautela.
          </div>
        ) : null}

        <ReviewDistribution data={{ totalApproved: total_approved, distribution: rating_distribution }} />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '8px',
        }}
      >
        <Metric label={t("Avaliações verificadas")} value={verified_total} />
        <Metric label={t("Respondidas pela empresa")} value={replied_total} />
      </div>

      <SourceNote
        sourceType={payload.source_type}
        dataAsOf={payload.data_as_of}
        limitations={payload.limitations}
      />
    </AppFrame>
  );
};
