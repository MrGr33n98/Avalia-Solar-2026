type ProductLocale = 'pt-BR' | 'en' | 'es' | 'pt-PT' | 'zh-CN';

const VALUE_LABELS: Record<ProductLocale, { yes: string; no: string; unknown: string }> = {
  'pt-BR': { yes: 'Sim', no: 'Não', unknown: 'Não informado' },
  en: { yes: 'Yes', no: 'No', unknown: 'Not provided' },
  es: { yes: 'Sí', no: 'No', unknown: 'Sin información' },
  'pt-PT': { yes: 'Sim', no: 'Não', unknown: 'Não indicado' },
  'zh-CN': { yes: '是', no: '否', unknown: '未提供' },
};

export function formatProductSpecificationValue(value: unknown, locale: ProductLocale = 'pt-BR', type?: string): string {
  const labels = VALUE_LABELS[locale];
  if (value === null || value === undefined || value === '') return labels.unknown;
  if (typeof value === 'boolean') return value ? labels.yes : labels.no;
  if (typeof value === 'number') {
    return Number.isFinite(value)
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)
      : labels.unknown;
  }
  if (typeof value === 'string') {
    if ((type === 'integer' || type === 'decimal') && /^-?\d+(?:\.\d+)?$/.test(value.trim())) {
      return formatProductSpecificationValue(Number(value), locale);
    }
    return value.trim() || labels.unknown;
  }
  if (Array.isArray(value) && value.length && value.every(item => typeof item === 'string' && item.trim())) return value.join(', ');
  if (typeof value === 'object' && !Array.isArray(value) && 'min' in value && 'max' in value) {
    const { min, max } = value;
    if (typeof min === 'number' && typeof max === 'number' && Number.isFinite(min) && Number.isFinite(max) && min <= max) {
      return formatProductSpecificationValue(min, locale) + ' – ' + formatProductSpecificationValue(max, locale);
    }
  }
  return labels.unknown;
}
