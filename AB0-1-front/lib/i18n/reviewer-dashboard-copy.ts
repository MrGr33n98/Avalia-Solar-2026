import type { Locale } from './navigation';

const TARGETS: readonly Locale[] = ['en', 'es', 'pt-PT', 'zh-CN'];

export const REVIEWER_DASHBOARD_COPY: Record<string, readonly [string, string, string, string]> = {
  'Voltar ao painel': ['Back to dashboard', 'Volver al panel', 'Voltar ao painel', '返回控制台'],
};

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

export function reviewerDashboardText(
  locale: Locale,
  source: string,
  params?: Record<string, string | number>
): string {
  const index = TARGETS.indexOf(locale);
  const translated =
    index < 0 || !Object.prototype.hasOwnProperty.call(REVIEWER_DASHBOARD_COPY, source)
      ? source
      : REVIEWER_DASHBOARD_COPY[source][index] || source;
  return interpolate(translated, params);
}
