import type { Locale } from '@/lib/i18n/navigation';

export const familySlugs = {
  solar: ['energia-solar','instaladores-energia-solar','energia-solar-residencial','energia-solar-comercial-industrial','energia-solar-rural','carport-solar','baterias-armazenamento','inversores-solares','paineis-solares','monitoramento-operacao-manutencao','financiamento-energia-solar','estruturas-fixacao'],
  mobility: ['mobilidade-eletrica','carregadores-residenciais','carregadores-comerciais','estacoes-publicas','instaladores-carregadores','veiculos-eletricos','integracao-solar-ev','hubs-eletromobilidade-recarga'],
  fleet: ['frotas-eletricas','frotas-eletricas-logistica','frotas-eletricas-empresas','frotas-eletricas-mobilidade-urbana','infraestrutura-recarga-frotas','gestao-frotas-eletricas'],
  market: ['mercado-livre-de-energia','comercializadoras-varejistas-energia','consultoria-migracao-mercado-livre','gestao-energia-mercado-livre','compra-energia-contratos-longo-prazo','gestao-riscos-portfolio-energia','medicao-adequacao-mercado-livre','software-gestao-energia-acl','energia-renovavel-certificados-origem'],
  software: ['apps-software-plataformas','gestao-recarga-ev','simulacao-projeto','smart-grid'],
  home: ['casa-sustentavel-offgrid','kits-offgrid','reuso-agua'],
  finance: ['mercado-legislacao-financas','legislacao-normas','seguradoras','tendencias-mercado'],
  esg: ['sustentabilidade-esg','carbono-neutro','selos-verdes','esg-corporativo'],
} as const;
export type BannerFamily = keyof typeof familySlugs | 'default';
const lookup = new Map<string, BannerFamily>();
for (const [family, slugs] of Object.entries(familySlugs)) {
  for (const slug of slugs) lookup.set(slug, family as BannerFamily);
}
export function resolveBannerFamily(slug?: string | null, parentSlug?: string | null): BannerFamily {
  return lookup.get(slug ?? '') ?? lookup.get(parentSlug ?? '') ?? 'default';
}
export const bannerCopy: Record<Locale, {headline:string;description:string}> = {
  'pt-BR': {headline:'Compare. Avalie. Escolha.',description:'Empresas, soluções e avaliações em um só lugar.'},
  'pt-PT': {headline:'Compare. Avalie. Escolha.',description:'Empresas, soluções e avaliações num só lugar.'},
  en: {headline:'Compare. Review. Choose.',description:'Companies, solutions and reviews in one place.'},
  es: {headline:'Compara. Evalúa. Elige.',description:'Empresas, soluciones y reseñas en un solo lugar.'},
  'zh-CN': {headline:'比较、评价、选择。',description:'一站式了解企业、解决方案和评价。'},
};
