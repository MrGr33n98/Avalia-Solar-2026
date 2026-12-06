# TDD Evidence Report — Eliminação de Vazamentos `Bloqueada pelo robots.txt` (P0 + P1 + P2)

## 1. Origem e Objetivo
Derivado da análise de causa raiz do relatório do Google Search Console (`sc-domain:avaliasolar.com.br` — **663 URLs** em *Bloqueada pelo robots.txt*, salto de `68` → `663` entre `2026-09-13` e `2026-11-29`):
- **33,3% (`221` URLs, `79%` do fluxo recente):** filtros facetados `?project_types=` / `?category_ids=` expostos como `<Link href>` em `CategoryCarousel.tsx` e `local-page.tsx`.
- **20,7% (`137` URLs):** links `<a href="/api/v1/outbound/redirect...">` (`134`) e `/api/v1/banner_clicks/...` (`3`) expostos no HTML SSR apontando para `/api/` bloqueado em `robots.txt`.
- **65,5% (`434` URLs, sendo `128` limpas históricas):** origem `https://avaliasolar.com.br` (apex sem `www`) ainda presente em fallbacks de compartilhamento, badges e metadados OG.

## 2. User Journeys Cobertas
1. **Comprador visitando o site oficial de uma empresa:** clica no website no perfil/catálogo/busca → abre `/api/v1/outbound/redirect?company_id=...&source_context=...` em nova aba (`noopener,noreferrer`), mantendo 100% da atribuição `as_click_id` no `OutboundController`, sem expor `<a href="/api/...">` ao Googlebot.
2. **Comprador filtrando por tipo de projeto em página local:** clica em um card do `CategoryCarousel` → navega client-side via `router.push` sem empilhar `category_ids`, mantendo "Ver todas" como `<a href>` limpo para a URL canônica; na seção "Categorias mais buscadas", navega diretamente para `/categories/:seo_url`.
3. **Crawler / Googlebot:** não encontra `<a href="/api/v1/outbound/redirect">` nem `<a href="...?project_types=...">` / `?category_ids=`, vê `rel="sponsored nofollow noopener noreferrer"` + `prefetch={false}` em banners patrocinados e recebe URLs canônicas `https://www.avaliasolar.com.br` em badges e verificações.

## 3. Evidência RED → GREEN

### RED Checkpoint (`ed3e5862b`)
- **Frontend:** `npx jest lib/seo/__tests__/robots-leak-prevention.test.tsx --no-coverage` → **FAIL** (`Cannot find module '../outbound-links'`).
- **Backend:** `bundle exec rspec spec/models/badge_canonical_url_spec.rb` → **FAIL** (`2 examples, 2 failures`: esperado `https://www.avaliasolar.com.br`, obtido `https://avaliasolar.com.br`).

### GREEN Validation
- **Frontend TDD + Coverage:**
  `npx jest lib/seo/__tests__/robots-leak-prevention.test.tsx --coverage --collectCoverageFrom="lib/seo/outbound-links.ts" --collectCoverageFrom="components/company/OutboundWebsiteButton.tsx" --collectCoverageFrom="app/companies/[id]/CategoryCarousel.tsx"`
  - Resultado: **PASS (`8/8` testes)**
  - Cobertura: **Statements 100% | Branches 86,66% | Functions 100% | Lines 100%**
- **Frontend Regression (SEO + Banners + Conquistas):**
  `npx jest lib/seo/__tests__/robots-leak-prevention.test.tsx lib/seo/__tests__/facets-and-pagination.test.tsx lib/seo/__tests__/category-metadata.test.ts lib/seo/__tests__/category-sitemap.test.ts lib/seo/__tests__/local-and-locale-policy.test.ts __tests__/lib/seo/seo-gsc-crawl-ctr.test.tsx __tests__/lib/seo/local-rankings-ddd.test.ts components/banners/BannerContainerPlacementLayout.spec.tsx __tests__/components/SidebarEditorialCreative.test.tsx __tests__/components/home/HomeHeroBanner.test.tsx components/compare/ComparisonSponsoredRecommendation.test.tsx __tests__/components/AchievementVerificationPage.test.tsx --no-coverage`
  - Resultado: **PASS (`11 suites, 66/66 testes`)**
- **Frontend Strict ESLint:** `0 errors, 0 warnings` nos módulos novos e de contrato SEO.
- **Backend RSpec:** `bundle exec rspec spec/models/badge_canonical_url_spec.rb spec/serializers/company_badges_serialization_spec.rb spec/services/gamification/read_model_service_spec.rb`
  - Resultado: **PASS (`7 examples, 0 failures`)**
- **CI Contract Validators:** `test-verify-release-ci.sh`, `test-classify-rspec-scope.sh`, `test-verify-smart-ci-gate.sh` → **PASS**.

## 4. Tabela de Garantias

| # | Garantia verificada | Arquivo de teste | Tipo | Resultado |
|---|---|---|---|---|
| 1 | `OutboundWebsiteButton` abre `/api/v1/outbound/redirect` via `<button>` sem emitir `<a>` | `lib/seo/__tests__/robots-leak-prevention.test.tsx` | unit | PASS |
| 2 | Falhas síncronas/assíncronas em `onTrackClick` não bloqueiam a abertura do site | `lib/seo/__tests__/robots-leak-prevention.test.tsx` | unit | PASS |
| 3 | `CategoryCarousel` usa `<button>` + `router.push` sem vazar `?project_types=` no DOM | `lib/seo/__tests__/robots-leak-prevention.test.tsx` | unit | PASS |
| 4 | Zero `<a href="/api/v1/outbound/redirect">` nos 6 componentes de perfil/catálogo/busca | `lib/seo/__tests__/robots-leak-prevention.test.tsx` | contract | PASS |
| 5 | `local-page.tsx` linka para `/categories/:seo_url` sem `?category_ids=` | `lib/seo/__tests__/robots-leak-prevention.test.tsx` | contract | PASS |
| 6 | Todos os 9 componentes de banner usam `rel="sponsored nofollow noopener noreferrer"` | `lib/seo/__tests__/robots-leak-prevention.test.tsx` | contract | PASS |
| 7 | Origem canônica `https://www.avaliasolar.com.br` em compartilhamentos/OG e defaults Rails | `robots-leak-prevention.test.tsx` + `badge_canonical_url_spec.rb` | unit/contract | PASS |
| 8 | Suíte de contrato SEO executada em todo PR no `Category Discovery & SEO Contract Gate` | `.github/workflows/ci-web-backend.yml` | CI gate | PASS |
