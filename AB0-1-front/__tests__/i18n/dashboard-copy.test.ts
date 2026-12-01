import { dashboardText } from '@/lib/i18n/dashboard-copy';

describe('dashboard labels', () => {
  it('preserves source labels and unknown values', () => {
    expect(dashboardText('pt-BR', 'Configurações')).toBe('Configurações');
    expect(dashboardText('en', 'company_42')).toBe('company_42');
    expect(dashboardText('en', 'constructor')).toBe('constructor');
  });
  it('translates dashboard and sales navigation without altering identifiers', () => {
    expect(dashboardText('zh-CN', 'CRM / Vendas')).toBe('CRM／销售');
    expect(dashboardText('en', 'Intenção de Compra')).toBe('Buyer intent');
    expect(dashboardText('es', 'Suas Notificações ({count})')).toContain('{count}');
  });
});
