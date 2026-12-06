# Tasklist — `029-seo-local-rankings-zero-404`

## Fase A — Especificação & Contratos
- [x] **T01** — Gerar `PRD.md` com RCA blameless baseada nos CSVs do GSC (`1.447` 404s; `96,8%` em `/melhores-empresas`).
- [x] **T02** — Gerar `PLAN.md` com arquitetura DDD (`domain.ts` + `repository.ts`), Site Architecture (3-Click Rule) e tabela de redirects `301`.
- [x] **T03** — Gerar `USER_JOURNEY.md` com fluxos de usuário, Googlebot/AEO e degradação resiliente.

## Fase B — TDD (Red → Green → Refactor) & Backend
- [x] **T04** — Escrever testes TDD em `AB0-1-front/__tests__/lib/seo/local-rankings-ddd.test.ts` cobrindo `INV-01`..`INV-04` (Red).
- [x] **T05** — Implementar camada de domínio pura `AB0-1-front/lib/seo/local-rankings/domain.ts`.
- [x] **T06** — Implementar repositório resiliente `AB0-1-front/lib/seo/local-rankings/repository.ts` com `AbortController` timeout e ISR tags.
- [x] **T07** — Enriquecer `SitemapsController#local_ranking_entry` com `city_name` e `companies_count` retrocompatíveis + cobrir em `sitemaps_spec.rb`.

## Fase C — Refatoração da Página & Redirects `301`
- [x] **T08** — Refatorar `AB0-1-front/app/melhores-empresas/page.tsx` para usar `LocalRankingsDiscovery` (eliminando produto cartesiano cego) e adicionar `BreadcrumbSchema`.
- [x] **T09** — Adicionar redirects `301` permanentes em `AB0-1-front/next.config.js` (`/advertise`, `/categories/:slug/(reviews|guides|about)`, `/companies/:slug/reviews`, `/blog/www.avaliasolar.com.br`).

## Fase D — Verificação & Entrega
- [x] **T10** — Executar RSpec (`sitemaps_spec.rb`), Jest (`local-rankings-ddd.test.ts`), ESLint e `npm run build` com 0 erros.
- [x] **T11** — Commit Conventional Commits, push da branch `feat/seo-local-rankings-zero-404` e abertura do PR com evidências.

## Critérios de Aceite
1. Zero produto cartesiano em `AB0-1-front/app/melhores-empresas/page.tsx`.
2. 100% dos testes TDD frontend e RSpec backend passando sem falhas.
3. ESLint (`0 errors`) e `npm run build` (`exit 0`).
4. Todos os 6 padrões de rotas legadas mapeados como `permanent: true` (`301`) em `next.config.js`.
