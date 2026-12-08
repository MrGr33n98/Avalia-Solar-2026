import type { ProductSpecification } from '@/lib/api';
import { encodeTechnicalFilters } from './technical-filter-query';
import type { ProductSpecFilterValue } from '@/hooks/useProducts';

export const TECHNICAL_FAMILIES = [
  ['solar.painel', 'Painéis solares'],
  ['solar.inversor', 'Inversores'],
  ['solar.bateria', 'Baterias'],
  ['ev.wallbox', 'Wallbox'],
  ['ev.dc_rapido', 'Carregadores rápidos'],
  ['ev.ocpp_software', 'Software OCPP'],
] as const;
export type TechnicalFamily = typeof TECHNICAL_FAMILIES[number][0];

export function enabledTechnicalFamily(value: string | null | undefined, allFamilies: boolean, panelPilot: boolean): TechnicalFamily | null {
  if (value === 'solar.painel' && panelPilot) return value;
  return allFamilies && TECHNICAL_FAMILIES.some(([family]) => family === value) ? value as TechnicalFamily : null;
}

export function technicalAttributeHref(spec: ProductSpecification, allFamilies: boolean, panelPilot: boolean): string | null {
  const family = enabledTechnicalFamily(spec.product_type, allFamilies, panelPilot);
  if (!family || !spec.filterable || !/^[a-z0-9_]{1,100}$/.test(spec.key) || ['__proto__', 'constructor', 'prototype'].includes(spec.key)) return null;
  let value: ProductSpecFilterValue;
  const numeric = (input: unknown): number | null => {
    if (typeof input !== 'number' && (typeof input !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(input))) return null;
    const parsed = Number(input);
    return Number.isFinite(parsed) && Math.abs(parsed) < 1e9 ? parsed : null;
  };
  if (spec.type === 'decimal' || spec.type === 'integer') {
    const parsed = numeric(spec.value);
    if (parsed === null || !spec.unit || spec.unit !== spec.value_unit || (spec.type === 'integer' && !Number.isInteger(parsed))) return null;
    value = parsed;
  } else if (spec.type === 'range') {
    if (!spec.value || typeof spec.value !== 'object' || !spec.unit || spec.unit !== spec.value_unit) return null;
    const min = numeric(spec.value.min), max = numeric(spec.value.max);
    if (min === null || max === null || min > max) return null;
    value = [min, max];
  } else if (spec.type === 'boolean' && typeof spec.value === 'boolean') {
    value = spec.value;
  } else if ((spec.type === 'enum' || spec.type === 'string') && typeof spec.value === 'string' && spec.value.trim() && spec.value.length <= 100 && spec.value !== 'all') {
    value = spec.value;
  } else if (spec.type === 'multienum' && Array.isArray(spec.value) && spec.value.length > 0 && spec.value.length <= 20 && spec.value.every((item: unknown) => typeof item === 'string' && item.trim() && item.length <= 100)) {
    value = spec.value;
  } else return null;
  const query = encodeTechnicalFilters({ [spec.key]: value });
  if (!query.size) return null;
  query.set('product_type', family);
  return '/products?' + query.toString();
}
