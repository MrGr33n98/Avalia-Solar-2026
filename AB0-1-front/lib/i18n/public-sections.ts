import { LOCALES, type Locale } from './navigation';

type Faq = { id: number; question: string; answer: string };
type Service = { id: number; name: string; description: string };
function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 4000 && !/[<>]/.test(value);
}
function validId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
export function readPublicSections(record: Record<string, unknown>) {
  const availableLocales = LOCALES.filter((locale): locale is Locale =>
    Array.isArray(record.available_locales) && record.available_locales.includes(locale));
  const faqs: Faq[] = (Array.isArray(record.faqs) ? record.faqs.slice(0, 20) : [])
    .filter((item): item is Faq => !!item && validId(item.id) && text(item.question) && text(item.answer))
    .map(({ id, question, answer }) => ({ id, question, answer }));
  const services: Service[] = (Array.isArray(record.services) ? record.services.slice(0, 12) : [])
    .filter((item): item is Service => !!item && validId(item.id) && text(item.name) && text(item.description))
    .map(({ id, name, description }) => ({ id, name, description }));
  return { availableLocales, faqs, services };
}

export const SECTION_COPY = {
  en: { languages: 'Available languages', faq: 'Reviewed frequently asked questions', services: 'Reviewed service descriptions', directory: 'Back to directory' },
  es: { languages: 'Idiomas disponibles', faq: 'Preguntas frecuentes revisadas', services: 'Descripciones de servicios revisadas', directory: 'Volver al directorio' },
  'pt-PT': { languages: 'Idiomas disponíveis', faq: 'Perguntas frequentes revistas', services: 'Descrições de serviços revistas', directory: 'Voltar ao diretório' },
  'zh-CN': { languages: '可用语言', faq: '已审核的常见问题', services: '已审核的服务描述', directory: '返回目录' },
};
