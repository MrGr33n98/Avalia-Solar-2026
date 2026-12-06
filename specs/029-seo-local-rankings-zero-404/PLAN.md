# Plano Técnico & Arquitetura DDD — `029-seo-local-rankings-zero-404`

## 1. Arquitetura de Informação (`site-architecture` — Regra dos 3 Cliques)

```text
Homepage (/)  [L0]
├── /companies  [L1 — Pilar Nacional]
│   ├── /companies/[slug]  [L2 — Perfil da Empresa]
│   └── /companies/energia-solar/[uf]/[cidade]  [L2/L3 — Diretório Local]
├── /melhores-empresas  [L1 — Hub de Rankings Locais (100% elegíveis)]
│   └── /melhores-empresas/[category_slug]/[uf]/[city_slug]  [L2 — Ranking Local >= 3 empresas]
├── /categories  [L1]
│   └── /categories/[slug]  [L2 — Categoria Canônica]
└── /pricing  [L1 — Destino 301 de /advertise]
```

- Qualquer ranking local elegível fica a **2 cliques** da Home (`/` → `/melhores-empresas` → `/melhores-empresas/:cat/:uf/:cidade`).
- Nenhum link órfão ou morto é emitido no L1.

---

## 2. Modelagem DDD (Bounded Context: `LocalRankingsDiscovery`)

```text
AB0-1-front/lib/seo/local-rankings/
├── domain.ts       # Value Objects, invariantes (UF válida, slug limpo, dedup) e agrupamento puro
└── repository.ts   # Porta/Adaptador HTTP resiliente (AbortController timeout, ISR tags, fail-closed)
```

### 2.1 Camada de Domínio (`domain.ts`)
- **Value Objects:**
  - `RawLocalRankingRecord`: `{ category_slug, state, city_slug, city_name?, companies_count?, updated_at? }`
  - `CityRankingLink`: `{ slug, name, href, companiesCount?, updatedAt? }`
  - `StateRankingGroup`: `{ stateCode, stateName, cities: CityRankingLink[] }`
  - `CategoryRankingGroup`: `{ slug, name, totalRankings, states: StateRankingGroup[] }`
- **Serviço de Domínio (`groupLocalRankings`):**
  1. Valida cada registro contra `VALID_BR_STATES` (27 UFs) e regex de slug seguro (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`).
  2. Deduplica por chave canônica `${categorySlug}|${stateLower}|${citySlug}`.
  3. Resolve `cityName` com prioridade: `entry.city_name` (backend) → dicionário de nomes acentuados `SEO_CITIES` → `humanizeSlug(citySlug)`.
  4. Resolve `categoryName` com prioridade: mapa de categorias do backend → `humanizeSlug(categorySlug)`.
  5. Ordena deterministicamente: categorias por volume de rankings desc (desempate alfabético pt-BR), estados por nome pt-BR, cidades por nome pt-BR.

### 2.2 Camada de Infraestrutura Resiliente (`repository.ts`)
- **`fetchEligibleLocalRankings()`**:
  - Endpoint: `GET /api/v1/sitemaps/local_rankings`
  - Timeout via `AbortController` (`6000ms`), impedindo bloqueio do SSR em picos de latência.
  - Cache ISR: `next: { revalidate: 3600, tags: ['local-rankings-index'] }`.
  - Fail-closed: em HTTP `!= 200`, erro de rede ou payload inválido, registra `console.error` estruturado e retorna `[]` (nunca faz produto cartesiano de fallback).
- **`fetchCategoryNameMap()`**:
  - Endpoint: `GET /api/v1/categories?per_page=100`
  - Timeout via `AbortController` (`4000ms`), `next: { revalidate: 3600, tags: ['categories-index'] }`.
  - Degradação parcial: se falhar, retorna `{}` e a camada de domínio usa `humanizeSlug(category_slug)` sem derrubar a página!

### 2.3 Contrato Backend (`AB0-1-back/app/controllers/api/v1/sitemaps_controller.rb`)
- Enriquecer `local_ranking_entry` de forma 100% retrocompatível adicionando `city_name` (nome acentuado real do banco) e `companies_count` (`COUNT(companies.id)` já calculado na query agregada).
- Mantém o contrato existente (`category_slug`, `state`, `city_slug`, `updated_at`) sem breaking change.

---

## 3. Redirects Permanentes `301` (`AB0-1-front/next.config.js`)

| Origem | Destino | Código | Motivo (GSC `Tabela.csv`) |
|---|---|---|---|
| `/advertise` | `/pricing` | `301` (`permanent: true`) | Rota legada de anúncios (`2` URLs) |
| `/categories/:slug/reviews` | `/categories/:slug` | `301` | Sub-rota inexistente (`4` URLs) |
| `/categories/:slug/guides` | `/categories/:slug` | `301` | Sub-rota inexistente (`1` URL) |
| `/categories/:slug/about` | `/categories/:slug` | `301` | Sub-rota inexistente (`1` URL) |
| `/companies/:slug/reviews` | `/companies/:slug` | `301` | Sub-rota inexistente (`1` URL) |
| `/blog/www.avaliasolar.com.br` | `/` | `301` | Link relativo malformado no blog (`1` URL) |

---

## 4. Estratégia de Testes (TDD: Red → Green → Refactor)

1. **Testes Frontend (`AB0-1-front/__tests__/lib/seo/local-rankings-ddd.test.ts`):**
   - Invariante anti-produto-cartesiano (`INV-01`): 2 categorias × 2 cidades no payload gera exatamente 2 links, nunca 4.
   - Normalização e rejeição de entradas inválidas (`INV-02`): UF inválida (`XX`), slug malformado, duplicatas.
   - Resolução de nomes acentuados (`SEO_CITIES` + `city_name` do backend) e ordenação estável.
   - Resiliência do repositório (`INV-03`): HTTP 503, erro de rede e payload malformado retornam `[]` sem lançar exceção.
   - Validação dos redirects `301` em `next.config.js` (`INV-04`).
2. **Testes Backend (`AB0-1-back/spec/requests/api/v1/sitemaps_spec.rb`):**
   - Garantir que `GET /api/v1/sitemaps/local_rankings` retorna `city_name` e `companies_count >= 3` mantendo os campos existentes.
3. **Qualidade & Build:**
   - `bundle exec rspec spec/requests/api/v1/sitemaps_spec.rb`
   - `npx jest __tests__/lib/seo/local-rankings-ddd.test.ts`
   - `npx eslint ...`
   - `npm run build`
