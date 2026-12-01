import { describe, expect, it } from 'vitest';
import { explicitLocale, localize, readUiCopy } from '../../src/bridge/localization';
import { TranslationSchema } from '../../src/contracts/schemas';
describe('MCP locale contracts', () => {
  it('accepts only explicit supported locales and retains unknown text', () => {
    expect(explicitLocale('zh-CN')).toBe('zh-CN');
    expect(explicitLocale('fr')).toBeUndefined();
    expect(localize('zh-CN', 'Simulador', { Simulador: '计算器' })).toBe('计算器');
    expect(localize('zh-CN', 'Simulador')).toBe('Simulador');
    expect(readUiCopy({ data: { ui_copy: { locale: 'es', labels: { Simulador: 'Simulador' } } } }, 'en')).toEqual({});
    expect(localize('en', 'constructor')).toBe('constructor');
    expect(localize('pt-BR', 'Comparar')).toBe('Comparar');
  });
  it('preserves translation metadata', () => {
    const value = { requested_locale: 'en', source_locale: 'pt-BR', translated_fields: ['name'], fallback_fields: ['description'] };
    expect(TranslationSchema.parse(value)).toEqual(value);
  });
});
