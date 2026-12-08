import type { ProductSpecFilterValue } from '@/hooks/useProducts';

// The v2 API accepts scalar numeric intervals, categorical in[] and booleans.
export function encodeTechnicalFilters(filters: Record<string, ProductSpecFilterValue>): URLSearchParams {
  const query = new URLSearchParams();
  for (const key of Object.keys(filters).sort()) {
    if (!/^[a-z0-9_]+$/.test(key)) continue;
    const value = filters[key];
    const prefix = 'specs[' + key + ']';
    if (value === null || value === '' || value === 'all' || value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length === 2 && typeof value[0] === 'number' && typeof value[1] === 'number' && value.every(Number.isFinite) && value[0] <= value[1]) {
        query.set(prefix + '[min]', String(value[0]));
        query.set(prefix + '[max]', String(value[1]));
      } else if (value.every(item => typeof item === 'string')) {
        Array.from(new Set<string>(value.filter((item): item is string => typeof item === 'string'))).sort().forEach(item => query.append(prefix + '[in][]', item));
      }
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      if (typeof value === 'boolean' || Number.isFinite(value)) query.set(prefix + '[eq]', String(value));
    } else {
      query.append(prefix + '[in][]', value);
    }
  }
  return query;
}

export function decodeTechnicalFilters(query: URLSearchParams): Record<string, ProductSpecFilterValue> {
  const result: Record<string, ProductSpecFilterValue> = {};
  const options = new Map<string, string[]>();
  const ranges = new Map<string, { min?: number; max?: number }>();
  query.forEach((value, param) => {
    const match = /^specs\[([a-z0-9_]+)\]\[(min|max|eq|in)\](\[\])?$/.exec(param);
    if (!match || ['__proto__', 'constructor', 'prototype'].includes(match[1])) return;
    const [, key, operator] = match;
    if (operator === 'in' && value) options.set(key, [...(options.get(key) || []), value]);
    if (operator === 'eq') {
      if (value === 'true' || value === 'false') result[key] = value === 'true';
      else if (value.trim() && Number.isFinite(Number(value))) result[key] = Number(value);
    }
    if ((operator === 'min' || operator === 'max') && value.trim() && Number.isFinite(Number(value))) {
      const range = ranges.get(key) || {};
      range[operator] = Number(value);
      ranges.set(key, range);
    }
  });
  options.forEach((values, key) => { const unique = Array.from(new Set(values)).sort(); result[key] = unique.length === 1 ? unique[0] : unique; });
  ranges.forEach(({ min, max }, key) => {
    if (min !== undefined && max !== undefined && min <= max) result[key] = [min, max];
  });
  return result;
}
