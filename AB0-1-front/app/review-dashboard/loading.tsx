/** Esqueleto compacto exibido dentro do shell enquanto um segmento do painel carrega. */
export default function ReviewDashboardLoading() {
  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-4"
      role="status"
      aria-label="Carregando painel"
    >
      <div className="space-y-2">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="h-7 w-72 max-w-full animate-pulse rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[92px] animate-pulse rounded-xl border border-border/70 bg-card"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-72 animate-pulse rounded-xl border border-border/70 bg-card" />
        <div className="h-72 animate-pulse rounded-xl border border-border/70 bg-card" />
      </div>
    </div>
  );
}
