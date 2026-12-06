# User Journeys — Descoberta de Rankings Locais & Crawl Zero-404

## 1. Jornada do Consumidor Orgânico (Busca Local)

```mermaid
flowchart LR
    A["Busca no Google: melhores empresas energia solar Cuiaba"] --> B["Landing em /melhores-empresas/energia-solar/mt/cuiaba (200 OK)"]
    B --> C["Leitura do ranking real + empresas avaliadas"]
    C --> D["Clique no perfil /companies/[slug] ou pedido de orcamento"]
    E["Navegacao via Home -> /melhores-empresas"] --> F["Visualiza apenas categorias e cidades com >= 3 empresas reais"]
    F --> B
```

- **Antes:** o usuário clicava em uma cidade no hub `/melhores-empresas` (ex.: `Carregadores Residenciais → João Pessoa`) e caía em página `404` frustrante.
- **Depois:** 100% dos links exibidos levam a rankings reais com `>= 3` empresas ativas; Time-to-Value (TTV) cai para 1 clique útil sem becos sem saída.

---

## 2. Jornada do Googlebot / Agentes IA (SEO & AEO)

```mermaid
sequenceDiagram
    participant Bot as Googlebot / LLM Crawler
    participant Next as Next.js (/melhores-empresas)
    participant API as Rails API (/api/v1/sitemaps/local_rankings)

    Bot->>Next: GET /melhores-empresas
    Next->>API: Fetch cached (ISR 1h, timeout 6s)
    API-->>Next: Lista real de combinacoes (COUNT >= 3)
    Next-->>Bot: HTML com BreadcrumbSchema + links 100% validos (200 OK)
    Bot->>Next: GET /melhores-empresas/:cat/:uf/:cidade
    Next-->>Bot: 200 OK + ItemList JSON-LD + empresas reais
```

- **Consistência Sitemap ↔ HTML:** o hub HTML `/melhores-empresas` e o XML `/sitemaps/local-rankings/sitemap.xml` passam a consumir **exatamente a mesma fonte de verdade**.
- **Rotas legadas:** se o Googlebot revisitar `/advertise`, `/categories/:slug/reviews` ou `/blog/www.avaliasolar.com.br`, recebe `301 Permanent Redirect` imediato para a URL canônica.

---

## 3. Jornada de Falha / Degradação Controlada (Resiliência)

```mermaid
flowchart TD
    Req["GET /melhores-empresas"] --> Repo["fetchEligibleLocalRankings() (timeout 6s)"]
    Repo -->|200 OK| Group["groupLocalRankings() (DDD Domain)"]
    Repo -->|Timeout / 503 / Network Error| Empty["Retorna [] (Fail-Closed)"]
    Group --> Render["Renderiza cards apenas de rankings reais"]
    Empty --> Fallback["Renderiza estado vazio limpo + CTA para /companies (Zero links 404)"]
```

- Mesmo se o backend estiver sob manutenção ou latência extrema, `/melhores-empresas` **nunca** volta a emitir links quebrados nem derruba o servidor com `500`.
