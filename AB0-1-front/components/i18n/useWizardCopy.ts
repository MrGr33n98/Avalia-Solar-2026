'use client';
import { useLocale } from './LocaleProvider';
import { wizardText, wizardReviewText } from '@/lib/i18n/wizard-copy';
export function useWizardCopy() {
  const { locale: selected } = useLocale();
  const locale = process.env.NEXT_PUBLIC_I18N_CONTENT_PREVIEW === 'true' ? selected : 'pt-BR';
  return { locale, t: (source: string) => wizardText(locale, source), reviewText: (source: string) => wizardReviewText(locale, source) };
}
