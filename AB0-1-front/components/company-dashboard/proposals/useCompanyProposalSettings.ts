'use client';

import { useEffect, useState } from 'react';
import { companyProposalSettingsApi, type CompanyProposalSettingsPayload } from '@/lib/api';

// Uma requisição por empresa, compartilhada entre painel de detalhes e prévia.
const settingsCache = new Map<string, Promise<CompanyProposalSettingsPayload | null>>();

function fetchSettings(companyId: string): Promise<CompanyProposalSettingsPayload | null> {
  const cached = settingsCache.get(companyId);
  if (cached) return cached;
  const request = Promise.resolve()
    .then(() => companyProposalSettingsApi?.get?.(companyId))
    .then((response) => response?.proposal_settings ?? null)
    .catch(() => {
      settingsCache.delete(companyId);
      return null;
    });
  settingsCache.set(companyId, request);
  return request;
}

/** Configurações de proposta da empresa (padrões herdados pelo Studio de cada proposta). */
export function useCompanyProposalSettings(companyId?: string | number | null) {
  const [settings, setSettings] = useState<CompanyProposalSettingsPayload | null>(null);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    void fetchSettings(String(companyId)).then((result) => {
      if (active) setSettings(result);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  return settings;
}

/** Limpa o cache após salvar as configurações da empresa. */
export function invalidateCompanyProposalSettings(companyId?: string | number | null) {
  if (companyId) settingsCache.delete(String(companyId));
}
