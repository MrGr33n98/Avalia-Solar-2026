type ProductLocale = 'pt-BR' | 'en' | 'es' | 'pt-PT' | 'zh-CN';

const VALUE_LABELS: Record<ProductLocale, { yes: string; no: string; unknown: string }> = {
  'pt-BR': { yes: 'Sim', no: 'Não', unknown: 'Não informado' },
  en: { yes: 'Yes', no: 'No', unknown: 'Not provided' },
  es: { yes: 'Sí', no: 'No', unknown: 'Sin información' },
  'pt-PT': { yes: 'Sim', no: 'Não', unknown: 'Não indicado' },
  'zh-CN': { yes: '是', no: '否', unknown: '未提供' },
};

export function formatProductSpecificationValue(value: unknown, locale: ProductLocale = 'pt-BR'): string {
  const labels = VALUE_LABELS[locale];
  if (value === null || value === undefined || value === '') return labels.unknown;
  if (typeof value === 'boolean') return value ? labels.yes : labels.no;
  if (typeof value === 'number') {
    return Number.isFinite(value)
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)
      : labels.unknown;
  }
  if (typeof value === 'string') return value.trim() || labels.unknown;
  return labels.unknown;
}
