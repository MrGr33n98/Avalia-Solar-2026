import { wizardText, wizardReviewText } from '@/lib/i18n/wizard-copy';

describe('wizard display-only localization', () => {
  it('preserves canonical values in Brazilian Portuguese', () => {
    expect(wizardReviewText('pt-BR', 'Ate R$ 300')).toBe('Ate R$ 300');
    expect(wizardReviewText('en', 'Ate R$ 300')).toBe('Up to R$ 300/month');
    expect(wizardText('zh-CN', 'Confirmar código')).toBe('确认验证码');
  });
  it('preserves unknown dynamic messages and interpolation', () => {
    expect(wizardText('en', 'unexpected server message')).toBe('unexpected server message');
    expect(wizardText('es', 'Sua solicitação será enviada com prioridade para {name}.')).toContain('{name}');
    expect(wizardText('en', 'constructor')).toBe('constructor');
  });
});
