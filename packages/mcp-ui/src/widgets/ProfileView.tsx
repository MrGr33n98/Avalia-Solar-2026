import { useWidgetCopy } from '../bridge/localization';
import React, { useState } from 'react';
import type { ShowIntegratorProfilePayload } from '../contracts/schemas';
import {
  AppFrame,
  Button,
  CategoryChip,
  EmptyState,
  ErrorState,
  LinkButton,
  LogoAvatar,
  RatingInline,
  SectionHeader,
  SkeletonList,
  SourceNote,
  VerificationBadge,
} from '../design/primitives';
import { formatDeclaredCoverage } from './shared/IntegratorCard';

export interface ProfileViewProps {
  payload: ShowIntegratorProfilePayload | null;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  onBack?: () => void;
  hero?: React.ReactNode;
  portfolio?: React.ReactNode;
  onOpenReputation?: (companyId: number, companyName: string, state: 'platform_verified' | 'unverified') => void;
  onOpenExternal?: (url: string, companyId: number) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  payload,
  loading = false,
  errorMessage = null,
  onRetry,
  onBack,
  hero,
  portfolio,
  onOpenReputation,
  onOpenExternal,
}) => {
  const { t } = useWidgetCopy();
  const [expandedBio, setExpandedBio] = useState(false);

  if (loading && !payload) {
    return (
      <AppFrame label={t("Perfil do integrador")} busy>
        <SectionHeader title={t("Perfil do Integrador")} subtitle={t("Carregando informações públicas...")} />
        <SkeletonList count={1} />
      </AppFrame>
    );
  }

  if (errorMessage && !payload) {
    return (
      <AppFrame label={t("Perfil do integrador")}>
        <ErrorState message={errorMessage} onRetry={onRetry} />
      </AppFrame>
    );
  }

  if (!payload) {
    return (
      <AppFrame label={t("Perfil do integrador")}>
        <EmptyState
          title={t("Empresa não encontrada")}
          description={t("Nenhuma empresa ativa foi localizada para exibir o perfil.")}
        />
      </AppFrame>
    );
  }

  const company = payload.data.integrator;
  const hq = [company.headquarters.city, company.headquarters.state].filter(Boolean).join(' – ') || t('Não informada');
  const description = company.description?.trim() ?? '';
  const shouldCollapse = description.length > 220;
  const displayedBio = shouldCollapse && !expandedBio ? `${description.slice(0, 220)}…` : description;

  return (
    <AppFrame label={`${t('Perfil do integrador')} — ${company.name}`}>
      <SectionHeader
        title={t("Perfil Público")}
        subtitle={t("Dados cadastrais públicos no Avalia Solar")}
        action={
          onBack ? (
            <Button variant="ghost" onClick={onBack}>
              {t("← Voltar")}
            </Button>
          ) : undefined
        }
      />

      <div className="as-card as-stack" style={{ gap: '12px' }}>
        {hero}
        <div className="as-row" style={{ alignItems: 'flex-start', gap: '12px' }}>
          <LogoAvatar name={company.name} logoUrl={company.logo_url} size={56} />
          <div className="as-stack" style={{ gap: '4px', flex: 1, minWidth: 0 }}>
            <h2 className="as-title-lg as-break">{company.name}</h2>
            <div className="as-row as-wrap" style={{ gap: '6px' }}>
              <VerificationBadge state={company.verification_state} showExplanation />
              <RatingInline average={company.rating_average} count={company.rating_count} />
            </div>
          </div>
        </div>

        <div className="as-stack" style={{ gap: '6px' }}>
          <div className="as-meta">
            <strong>{t("Sede:")}</strong> {hq}
          </div>
          <div className="as-meta">
            <strong>{t("Cobertura geográfica:")}</strong> {formatDeclaredCoverage(company, t)}
          </div>
        </div>

        <div
          className="as-card"
          style={{
            padding: '10px',
            background: 'var(--as-bg)',
            fontSize: '12px',
            color: 'var(--as-text-muted)',
          }}
        >
          <strong>{t("Transparência de verificação:")}</strong>{' '}
          {company.verification_state === 'platform_verified'
            ? t('Cadastro validado pela plataforma; não substitui vistoria técnica ou garantia contratual.')
            : t('Empresa ativa sem verificação cadastral completa concluída.')}
        </div>

        {description ? (
          <div className="as-stack" style={{ gap: '4px' }}>
            <h3 className="as-title-md">{t("Sobre")}</h3>
            <p className="as-break" style={{ margin: 0, color: 'var(--as-text)' }}>
              {displayedBio}
              {company.translation?.fallback_fields.includes('description') && <span className="as-meta"> · {t('Conteúdo no idioma original')}</span>}
            </p>
            {shouldCollapse ? (
              <div>
                <Button variant="ghost" onClick={() => setExpandedBio((v) => !v)}>
                  {t(expandedBio ? 'Recolher descrição' : 'Ler descrição completa')}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {portfolio}

        {company.categories.length > 0 ? (
          <div className="as-stack" style={{ gap: '6px' }}>
            <h3 className="as-title-md">{t("Categorias")}</h3>
            <div className="as-row as-wrap" style={{ gap: '6px' }}>
              {company.categories.map((cat) => (
                <CategoryChip key={cat.id} label={cat.name} />
              ))}
            </div>
          </div>
        ) : null}

        {company.services && company.services.length > 0 ? (
          <div className="as-stack" style={{ gap: '6px' }}>
            <h3 className="as-title-md">{t("Serviços declarados")}</h3>
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              {company.services.map((srv, idx) => (
                <li key={idx} className="as-break">
                  {srv}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="as-row as-wrap" style={{ paddingTop: '4px' }}>
          {onOpenReputation ? (
            <Button
              variant="secondary"
              onClick={() => onOpenReputation(company.id, company.name, company.verification_state)}
            >
              {t("Ver reputação detalhada")}
            </Button>
          ) : null}
          <LinkButton
            href={company.profile_url}
            variant="primary"
            onOpen={(url) => onOpenExternal?.(url, company.id)}
          >
            {t("Abrir perfil oficial")}
          </LinkButton>
        </div>
      </div>

      <SourceNote
        sourceType={payload.source_type}
        dataAsOf={payload.data_as_of}
        limitations={payload.limitations}
      />
    </AppFrame>
  );
};
