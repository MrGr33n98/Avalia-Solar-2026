import Link from 'next/link';
import { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { BreadcrumbSchema } from '@/components/seo/BreadcrumbSchema';
import { absoluteUrl } from '@/lib/site';
import { groupLocalRankings } from '@/lib/seo/local-rankings/domain';
import {
  fetchCategoryNameMap,
  fetchEligibleLocalRankings,
} from '@/lib/seo/local-rankings/repository';

export const revalidate = 3600; // 1 hora (alinhado ao cache do backend)

export const metadata: Metadata = {
  title: 'Melhores Empresas de Energia Solar por Cidade e Categoria | Avalia Solar',
  description:
    'Confira os rankings reais das melhores empresas e instaladores de energia solar organizados por cidade e categoria em todo o Brasil.',
  alternates: {
    canonical: absoluteUrl('/melhores-empresas'),
  },
};

export default async function MelhoresEmpresasIndexPage() {
  const [rawRankings, categoryNameBySlug] = await Promise.all([
    fetchEligibleLocalRankings(),
    fetchCategoryNameMap(),
  ]);

  // INV-01: Renderiza exclusivamente combinações reais elegíveis do backend (zero produto cartesiano / zero 404).
  const categoryGroups = groupLocalRankings(rawRankings, categoryNameBySlug);
  const totalRankings = categoryGroups.reduce((sum, group) => sum + group.totalRankings, 0);

  return (
    <div className="min-h-screen bg-slate-50/50 py-12">
      <BreadcrumbSchema
        items={[
          { name: 'Início', item: '/' },
          { name: 'Empresas', item: '/companies' },
          { name: 'Melhores Empresas por Cidade', item: '/melhores-empresas' },
        ]}
      />
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <span className="text-blue-600 font-bold tracking-widest text-xs uppercase bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            Rankings Locais Verificados
          </span>
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight leading-none sm:text-5xl">
            Melhores Empresas de Energia Solar por Cidade
          </h1>
          <p className="text-lg text-slate-600">
            Explore apenas rankings locais ativos com empresas avaliadas na sua região.
            {totalRankings > 0
              ? ` Atualmente ${totalRankings} ${totalRankings === 1 ? 'ranking local disponível' : 'rankings locais disponíveis'} em ${categoryGroups.length} ${categoryGroups.length === 1 ? 'categoria' : 'categorias'}.`
              : ''}
          </p>
        </div>

        {categoryGroups.length > 0 ? (
          <div className="space-y-16">
            {categoryGroups.map((category) => (
              <section key={category.slug} className="space-y-6">
                <div className="flex items-center gap-4">
                  <h2 className="text-2xl font-bold text-slate-900">
                    Ranking de {category.name}
                  </h2>
                  <span className="text-xs font-semibold text-slate-500">
                    ({category.totalRankings}{' '}
                    {category.totalRankings === 1 ? 'cidade' : 'cidades'})
                  </span>
                  <div className="flex-grow h-px bg-slate-200"></div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {category.states.map((stateGroup) => (
                    <Card
                      key={`${category.slug}-${stateGroup.stateCode}`}
                      className="border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow"
                    >
                      <CardHeader className="pb-3 flex flex-row items-center justify-between">
                        <CardTitle className="text-lg text-slate-950 font-bold">
                          {stateGroup.stateName}
                        </CardTitle>
                        <span className="text-xs font-bold text-slate-400 border border-slate-200 px-2 py-0.5 rounded uppercase">
                          {stateGroup.stateCode}
                        </span>
                      </CardHeader>
                      <Separator className="bg-slate-100" />
                      <CardContent className="pt-4">
                        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                          {stateGroup.cities.map((city) => (
                            <li key={city.href} className="truncate">
                              <Link
                                href={city.href}
                                className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-600 hover:underline transition-colors"
                              >
                                <span className="truncate">{city.name}</span>
                                {city.companiesCount ? (
                                  <span className="text-xs text-slate-400">
                                    ({city.companiesCount})
                                  </span>
                                ) : null}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-xl border border-dashed border-slate-200">
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              Rankings locais em atualização
            </h2>
            <p className="text-slate-500 max-w-md mx-auto">
              Consulte o diretório completo de empresas de energia solar para comparar instaladores na sua cidade.
            </p>
            <Button asChild className="mt-6 rounded-full px-6">
              <Link href="/companies">Ver Diretório de Empresas</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
