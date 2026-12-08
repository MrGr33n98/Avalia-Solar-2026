'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { MARKETPLACE_UI } from '@/lib/products/marketplace-ui';
import Link from 'next/link';
import { BannerSlot } from '@/components/banners/BannerSlot';
import { ProductComparisonPanel } from '@/components/products/ProductComparisonPanel';
import { SavedProductComparisons } from '@/components/products/SavedProductComparisons';
import { useCompareCopy } from '@/components/i18n/useCompareCopy';
import {
  productsApiSafe,
  type ProductComparisonReason,
  type ProductComparisonResponse,
} from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const EMPTY_COMPARISON: ProductComparisonResponse = {
  products: [],
  comparisons: [],
  non_comparable: [],
};

const COMPARISON_REASON_LABELS: Record<ProductComparisonReason, string> = {
  conditions_unverified: 'As condições de medição não estão registradas.',
  template_not_shared: 'A especificação não está disponível para todos os produtos.',
  unit_unverified: 'A unidade de medida não está comprovada.',
  unit_mismatch: 'Os produtos usam unidades diferentes.',
  value_unknown: 'Há valores desconhecidos para esta especificação.',
};

function parseProductIds(value: string): number[] | null {
  const entries = value.split(',').map((entry) => entry.trim());
  if (entries.length < 2 || entries.length > 4 || entries.some((entry) => !/^\d+$/.test(entry))) {
    return null;
  }

  const ids = entries.map(Number);
  if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size !== ids.length) {
    return null;
  }

  return ids;
}

function CompareContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('ids') || '';
  const initialIds = initialQuery ? parseProductIds(initialQuery) : null;
  const [ids, setIds] = useState<number[]>(initialIds || []);
  const [input, setInput] = useState(initialQuery);
  const [data, setData] = useState<ProductComparisonResponse>(EMPTY_COMPARISON);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState(
    initialQuery && !initialIds ? 'Informe de dois a quatro IDs distintos e positivos.' : ''
  );
  const [requestError, setRequestError] = useState('');

  useEffect(() => {
    if (!ids.length) {
      setData(EMPTY_COMPARISON);
      setRequestError('');
      return;
    }

    let current = true;
    setLoading(true);
    setRequestError('');
    void productsApiSafe
      .compare(ids)
      .then((response) => {
        if (!current) return;
        setData(response);
        if (response.error) setRequestError('Não foi possível carregar esta comparação.');
      })
      .catch(() => {
        if (current) setRequestError('Não foi possível carregar esta comparação.');
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [ids]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseProductIds(input);
    if (!parsed) {
      setValidationError('Informe de dois a quatro IDs distintos e positivos.');
      return;
    }

    setValidationError('');
    setIds(parsed);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">Comparar Produtos</h1>
      <form onSubmit={handleSubmit} className="flex gap-3 mb-6">
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="IDs separados por vírgula (ex: 1,2,3)" />
        <Button type="submit">Comparar</Button>
      </form>
      {validationError ? <p role="alert" className="mb-4 text-sm text-red-700">{validationError}</p> : null}
      {requestError ? <p role="alert" className="mb-4 text-sm text-red-700">{requestError}</p> : null}
      {loading ? <p role="status" className="mb-4 text-sm text-muted-foreground">Carregando comparação...</p> : null}

      {data.products.length > 0 ? (
        <Card className="overflow-x-auto">
          {data.comparisons.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Especificação</TableHead>
                  {data.products.map((product) => (
                    <TableHead key={product.id}>{product.name}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.comparisons.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="font-medium">
                      {row.label} {row.unit ? `(${row.unit})` : ''}
                    </TableCell>
                    {row.values.map((value) => (
                      <TableCell key={`${row.key}-${value.product_id}`}>
                        {value.value === null || value.value === undefined ? 'Desconhecido' : String(value.value)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p role="status" className="p-4 text-sm text-muted-foreground">
              Nenhuma especificação tem unidades e condições suficientes para uma comparação validada.
            </p>
          )}
          {data.non_comparable.length ? (
            <section aria-labelledby="non-comparable-title" className="border-t p-4">
              <h2 id="non-comparable-title" className="font-semibold">Dimensões sem comparação validada</h2>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {data.non_comparable.map((row) => (
                  <li key={row.key}>
                    <span className="font-medium text-foreground">{row.label}</span>
                    {row.unit ? ` (${row.unit})` : ''}: {row.reason ? COMPARISON_REASON_LABELS[row.reason] : 'Critério não confirmado.'}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </Card>
      ) : !loading && !requestError ? (
        <p className="text-sm text-muted-foreground">Selecione pelo menos um produto para comparar.</p>
      ) : null}
    </div>
  );
}

function PremiumCompareContent() {
  const { t } = useCompareCopy();
  const params = useSearchParams();
  const ids = parseProductIds(params.get('ids') || '');
  const router = useRouter();
  const pathname = usePathname();
  const updateIds = (next: number[]) => {
    if (next.length < 2 || next.length > 4 || new Set(next).size !== next.length) return;
    const query = new URLSearchParams(params.toString()); query.set('ids', next.join(','));
    router.replace(pathname + '?' + query.toString(), { scroll: false });
  };
  return (
    <main className="mx-auto max-w-7xl space-y-3 px-3 py-4 sm:px-6">
      <BannerSlot placement="compare_page_top" page="product_comparison" limit={3} showDisclosure showLoadingSkeleton={false} lazy={false} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className={MARKETPLACE_UI.pageTitle}>{t("Comparar produtos")}</h1>
        <Button asChild variant="outline" size="sm"><Link href="/products">{t("Explorar produtos")}</Link></Button>
      </div>
      {ids ? <ProductComparisonPanel ids={ids} onAdd={product => updateIds([...ids, product.id])} onReplace={(id, product) => updateIds(ids.map(existing => existing === id ? product.id : existing))} onRemove={ids.length > 2 ? id => updateIds(ids.filter(existing => existing !== id)) : undefined} /> : <p role="status" className="text-sm">{t("Selecione de dois a quatro produtos ativos no catálogo.")}</p>}
      {process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_SAVES_V1 === 'true' && <SavedProductComparisons ids={[]} list />}
    </main>
  );
}

export default function ProductsComparePage() {
  return (
    <Suspense fallback={<div className="container mx-auto px-4 py-8 text-center">Carregando comparador...</div>}>
      {process.env.NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1 === 'true' ? <PremiumCompareContent /> : <CompareContent />}
    </Suspense>
  );
}
