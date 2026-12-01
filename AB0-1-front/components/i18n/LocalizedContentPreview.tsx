'use client';

import { useEffect, useState } from 'react';
import { useLocale } from './LocaleProvider';
import { PREVIEW_FIELDS, PREVIEW_MESSAGES, readPreviewFields } from '@/lib/i18n/content-preview';
import type { PreviewResource } from '@/lib/i18n/content-preview';

const enabled = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true';

export default function LocalizedContentPreview({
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

  if (!active) return null;

  const messages = PREVIEW_MESSAGES[locale];
  const current = result?.key === key ? result : null;
  const fields = current?.fields || {};
  return (
    <section lang={locale} aria-label={messages.title} className="my-4 rounded-lg border border-slate-200 bg-white p-4 text-slate-800">
      <h2 className="text-sm font-semibold">{messages.title}</h2>
      <p className="mt-1 text-xs text-slate-600">{messages.partial}</p>
      <div aria-live="polite" className="mt-3 space-y-3">
        {!current ? <p className="text-sm">{messages.loading}</p> : null}
        {current && Object.keys(fields).length === 0 ? <p className="text-sm">{messages.missing}</p> : null}
        {PREVIEW_FIELDS[resource].map((field) => fields[field] ? (
          <section key={field}>
            <h3 className="text-xs font-medium text-slate-600">{messages[field === 'title' ? 'articleTitle' : field]}</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{fields[field]}</p>
          </section>
        ) : null)}
      </div>
    </section>
  );
}
