'use client';

import { useEffect, useState } from 'react';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { readPreviewFields } from '@/lib/i18n/content-preview';
import type { PreviewResource } from '@/lib/i18n/content-preview';

const enabled = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true';

export function useLocalizedContent({
  resource, id,
}: { resource: PreviewResource; id: number | string }) {
  const { locale } = useLocale();
  const numericId = Number(id);
  const active = enabled && locale !== 'pt-BR' && Number.isSafeInteger(numericId) && numericId > 0;
  const key = `${resource}:${numericId}:${locale}`;
  const [result, setResult] = useState<{ key: string; fields: Record<string, string> } | null>(null);

  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    const params = new URLSearchParams({ locale });
    fetch(`/api/v1/localized_content/${resource}/${numericId}?${params}`, {
      signal: abort.signal, cache: 'no-store', credentials: 'omit',
    }).then(async (response) => {
      const payload: unknown = response.ok ? await response.json() : null;
      if (!abort.signal.aborted) setResult({ key, fields: readPreviewFields(payload, resource, numericId, locale) });
    }).catch(() => {
      if (!abort.signal.aborted) setResult({ key, fields: {} });
    });
    return () => abort.abort();
  }, [active, key, locale, numericId, resource]);

  return active && result?.key === key ? result.fields : undefined;
}
