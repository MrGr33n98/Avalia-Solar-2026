'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchApi } from '@/lib/api';
import { LOCALES, LOCALE_LABELS, resolveLocale } from '@/lib/i18n/navigation';
import type { Locale } from '@/lib/i18n/navigation';
import { useLocale } from './LocaleProvider';

const labels = {
  'pt-BR': ['Idioma dos e-mails da conta', 'Salvar idioma', 'Idioma salvo', 'Não foi possível salvar o idioma.'],
  en: ['Account email language', 'Save language', 'Language saved', 'Could not save language.'],
  es: ['Idioma de correos de la cuenta', 'Guardar idioma', 'Idioma guardado', 'No se pudo guardar el idioma.'],
  'pt-PT': ['Idioma dos e-mails da conta', 'Guardar idioma', 'Idioma guardado', 'Não foi possível guardar o idioma.'],
  'zh-CN': ['账户邮件语言', '保存语言', '语言已保存', '无法保存语言。'],
} satisfies Record<Locale, string[]>;

export default function EmailLocalePreference() {
  const { user, loading } = useAuth();
  if (loading || !user || process.env.NEXT_PUBLIC_I18N_EMAIL_PREFERENCE_ENABLED !== 'true') return null;
  return <AccountEmailLocalePreference key={user.id} />;
}

function AccountEmailLocalePreference() {
  const { locale } = useLocale();
  const [selected, setSelected] = useState<Locale | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'saved' | 'error' | null>(null);
  const enabled = process.env.NEXT_PUBLIC_I18N_EMAIL_PREFERENCE_ENABLED === 'true';

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetchApi<{ email_locale: Locale }>('/locale_preference', { noCache: true, silent: true, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setSelected(resolveLocale(data.email_locale)); })
      .catch(() => { /* Do not display an unavailable setting. */ });
    return () => controller.abort();
  }, [enabled]);

  if (!enabled || selected === null) return null;
  const copy = labels[locale];
  const save = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const data = await fetchApi<{ email_locale: Locale }>('/locale_preference', {
        method: 'PATCH', body: { email_locale: selected }, silent: true,
      });
      setSelected(resolveLocale(data.email_locale));
      setStatus('saved');
    } catch {
      setStatus('error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section lang={locale} className="space-y-2 rounded-lg border border-slate-200 p-3">
      <label className="block text-xs font-medium">
        {copy[0]}
        <select className="mt-1 block w-full rounded border bg-white p-2 text-xs text-slate-800"
          disabled={busy} value={selected} onChange={(event) => {
            setSelected(resolveLocale(event.target.value)); setStatus(null);
          }}>
          {LOCALES.map((item) => <option key={item} lang={item} value={item}>{LOCALE_LABELS[item]}</option>)}
        </select>
      </label>
      <button type="button" disabled={busy} onClick={() => void save()}
        className="rounded bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{copy[1]}</button>
      {status && <p role="status" className="text-xs">{status === 'saved' ? copy[2] : copy[3]}</p>}
    </section>
  );
}
