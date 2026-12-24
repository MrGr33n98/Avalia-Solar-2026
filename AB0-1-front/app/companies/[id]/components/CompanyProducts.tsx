import ProductCard from '@/components/ProductCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import { Button } from '@/components/ui/button';
import { AlertCircle, ChevronLeft, ChevronRight, PackageOpen, RefreshCw } from 'lucide-react';
import { Product } from '@/lib/api';

interface CompanyProductsProps {
  products?: Product[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (page: number) => void;
}

export default function CompanyProducts({
  products = [],
  loading = false,
  error = false,
  onRetry,
  page = 1,
  totalPages = 1,
  total = products.length,
  onPageChange,
}: CompanyProductsProps) {
  if (loading) {
    return (
      <div className="flex justify-center py-20" role="status" aria-label="Carregando produtos">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-16 text-center"
      >
        <div className="mb-4 rounded-full bg-amber-100 p-4 text-amber-800">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h3 className="mb-2 text-lg font-semibold text-slate-900">
          Não foi possível carregar os produtos agora
        </h3>
        <p className="mb-5 max-w-md text-sm text-slate-600">
          Ocorreu uma instabilidade temporária ao consultar o catálogo desta empresa.
        </p>
        {onRetry ? (
          <Button type="button" variant="outline" onClick={onRetry} className="min-h-[44px] gap-2">
            <RefreshCw className="h-4 w-4" />
            Tentar novamente
          </Button>
        ) : null}
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-muted/20 rounded-2xl border border-dashed border-border/60 animate-in fade-in zoom-in-95 duration-500">
        <div className="bg-muted p-6 rounded-full mb-6">
          <PackageOpen className="h-12 w-12 text-muted-foreground" />
        </div>
        <h3 className="text-xl font-semibold mb-2">Nenhum produto cadastrado</h3>
        <p className="text-muted-foreground max-w-sm">
          Esta empresa ainda não cadastrou seus produtos em nosso catálogo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {totalPages > 1 && onPageChange ? (
        <nav
          aria-label="Paginação de produtos da empresa"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
        >
          <span className="text-sm text-slate-600">
            Página {page} de {totalPages} ({total} {total === 1 ? 'produto' : 'produtos'})
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="min-h-[44px] gap-1 px-3"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="min-h-[44px] gap-1 px-3"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
