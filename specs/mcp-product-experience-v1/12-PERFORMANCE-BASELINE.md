# 12 — Performance Baseline & Medições Reais (W0)

Todas as métricas abaixo foram efetivamente medidas antes das correções de W0/W1 no SHA `e3837a596` em produção (`api.avaliasolar.com.br` / `ab0-backend`) e nos artefatos compilados de `mcp-ui`.

## 1. Endpoints de Produtos (Medição Direta Pré-Otimização)

| Endpoint / Operação | HTTP Status | Tamanho | Latência / Queries Observadas | Diagnóstico |
|---|---:|---:|---:|---|
| `GET /api/v1/products?per_page=10` | `200` | `14.317 B` | `2.298 ms` | Acima da meta de `600 ms` |
| `GET /api/v1/products?per_page=10&include_specs=true` | `200` | `22.776 B` | `1.330 ms` (`22 SQL` na amostra de 10 itens, `103,56 ms` em Ruby/SQL local) | N+1 de `public_company_relationships` + `Incremental Sort` com `Seq Scan` |
| `GET /api/v1/products/filters` | `000` (Timeout) | `0 B` | **`21.057 ms`** | 54 templates × queries individuais + N+1 `company.logo_url` + 2 scans de preço |
| `GET /api/v1/products/filters?product_type=solar.painel` | `503` | `47 B` | `3.644 ms` | `PRODUCT_FILTER_ENGINE_V2_ENABLED` desligada (`TECHNICAL_FILTERS_DISABLED`) |
| `GET /api/v1/products/7740` | `200` | `1.890 B` | `3.854 ms` | Serialização sem cache + consulta não precarregada em `company_products` |

## 2. Planos `EXPLAIN` PostgreSQL (Planner Read-Only em `ab0-backend`)

- **`index_default_sort`:** `Parallel Seq Scan on products` -> `Incremental Sort` (custo `23459.05..23485.93`) + `SubPlan 2` em `active_storage_attachments`.
- **`filters_spec_value_string`:** `Hash Join` com `Seq Scan on products` (`cost=0.00..3045.94`) + `Bitmap Heap Scan on product_specifications` repetido por template.
- **`filter_query_numeric`:** `Index Scan using index_product_specifications_on_spec_template_id` (`cost=1208.20`) com filtro `value_number >= 500.0` em memória.
- **`brand_facets`:** `Seq Scan on products` (`cost=3045.94..3240.08`) filtrando `status='active' AND brand_id IS NOT NULL`.

## 3. Bundles `mcp-ui` em Produção (`AB0-1-back/public/mcp-ui/manifest.json`)

- **Hard caps em [bundle-budgets.json](../../packages/mcp-ui/scripts/bundle-budgets.json):** `warningKiB: 120`, caps de `150 KiB` (`search`, `reputation`, `categories`), `180 KiB` (`profile`, `compare`, `public-commerce-match`), `200 KiB` (`battlecard`, `market-radar`, `reputation-intelligence`, `company-copilot`, `public-quote-analyzer`), `256 KiB` (`storefront`, `company-*`, `enterprise-*`).
- **Tamanhos reais em produção (todos dentro do hard cap; `categories` e `market-radar` acima do target ideal `120 KiB`):**
  - `categories.v1.html`: `122.807 B` gzip (`443.683 B` raw)
  - `market-radar.v1.html`: `122.476 B` gzip (`441.871 B` raw)
  - `search.v1.html`: `122.342 B` gzip (`441.766 B` raw)
  - `enterprise-analytics.v1.html`: `121.947 B` gzip (`440.039 B` raw)
  - `public-quote-analyzer.v1.html`: `121.789 B` gzip (`438.654 B` raw)
  - `compare.v1.html`: `117.831 B` gzip (`424.448 B` raw)
  - `reputation.v1.html`: `117.609 B` gzip (`423.713 B` raw)
  - `storefront.v1.html`: `117.354 B` gzip (`424.325 B` raw)

## 4. Metas Pós-Merge em Staging (Não Extrapoladas Antes do CI/Staging)
- Redução de SQL em `/api/v1/products/filters` validada via spec de regressão (`<= 16` queries independente do número de templates).
- Validação de latência `p95 <= 600 ms` e `EXPLAIN ANALYZE` pós-migration ocorrerá em staging após aprovação e deploy controlado em `avalia-solar-mcp-staging`.
