# Spec 028 — Avalia Solar Agentic Operating System (`cli-anything-avalia`)

**Status:** Implementado (Waves 1 a 8 — `v0.8.0`, 96 Comandos Operacionais em 19 Grupos)  
**Branch:** `feat/spec-028-avalia-cli-anything`  
**Metodologia:** [HKUDS/CLI-Anything](https://github.com/HKUDS/CLI-Anything) (7-Phase Agent-Native CLI Pipeline)

---

## 1. Objetivo Estratégico

Transformar o backoffice administrativo (102 recursos do ActiveAdmin em 11 domínios) e os motores de inteligência existentes em `AB0-1-back/app/services/` em uma infraestrutura **Agent-Native**, operável em milissegundos tanto pelo Founder no terminal quanto por agentes de IA (Antigravity, Claude Code, Hermes Agent) via saída JSON determinística e modelo de governança **Plan/Apply (`R0..R3`)**.

---

## 2. Metas e OKRs (Waves 1 a 8 — `v0.8.0`)

| ID | Indicador | Baseline | Meta | Resultado Alcançado |
|---|---|---|---|---|
| **M1** | Tempo do Ritual Diário do Founder | ~45 min em telas do ActiveAdmin | **< 5 min** | Execução completa via `avalia founder briefing`, `launch-readiness`, `execute-launch-plan` e `autopilot-hygiene` |
| **M2** | Latência de Leitura (Zero-Boot SQL/HTTP) | 9.000–12.000 ms (`rails runner`) | **< 350 ms** | Consultas `R0`/`R1` via conector rápido Postgres/HTTP (~220 ms local / ~3,2 s SSH prod) |
| **M3** | Blindagem Comercial (Zero Drift) | Auditoria manual de `price_id` | **100% automatizada** | `avalia billing drift-audit --json` + `check-entitlements` + `company sync-pro-flags` |
| **M4** | Governança Plan/Apply | Alterações diretas sem preview | **100% com `--dry-run` e `--reason`** | Todos os comandos `R2`/`R3` exigem `--reason` e exibem `before`/`after` em `--dry-run` |
| **M5** | Cobertura de Testes do Harness | 0 testes | **100% verde (`pytest`)** | **43/43 testes** unitários + E2E de subprocesso passando (`v0.8.0`) |

---

## 3. Catálogo Completo de 96 Comandos (`cli-anything-avalia` v0.8.0)

### Waves Implementadas
- **Wave 1 (`#1 a #22` — v0.1.0):** Core Founder Quick Wins (`founder briefing`, `system doctor`, `billing drift-audit/plans-list/grant-plan`, `company health/claims-list/approve-claim`, `reputation queue/moderate`, `revenue upgrade-candidates`, `leads stuck`, `curation audit/pending-changes/resolve-change/deactivate-duplicate`, `category list/sync-counters/uncategorized-companies/assign`, `aeo validate-storefront`).
- **Wave 2 (`#23 a #32` — v0.2.0):** Saneamento em Lote & SEO (`curation merge-duplicates`, `curation clean-stale-changes`, `category auto-classify`, `billing backfill-free-plan`, `billing check-entitlements`, `storefront pending-assets`, `storefront approve-asset`, `system sync-all-counters`, `seo audit-metadata`, `seo autofill-metadata`).
- **Wave 3 (`#33 a #46` — v0.3.0):** Expansão para os 11 Domínios (`company sync-pro-flags`, `company geo-audit`, `leads unassigned`, `leads assign`, `market supply-demand-gaps`, `catalog overview`, `catalog sync-review-brands`, `ads inventory`, `ads moderate-banner`, `badge list`, `badge grant`, `financing audit-rates`, `financing simulate`, `ai inbox-summary`).
- **Wave 4 (`#47 a #56` — v0.4.0):** Autopilot Hygiene, RBAC B2B & Trust Engine (`curation normalize-locations`, `catalog seed-solar-brands`, `ads auto-clean-expired`, `financing sanitize-options`, `company members-list`, `company grant-member`, `reputation trust-leaderboard`, `reputation recalculate-trust`, `system audit-trail`, `founder autopilot-hygiene`).
- **Wave 5 (`#57 a #66` — v0.5.0):** Go-Live Readiness, Geocodificação, Roteamento Inteligente de Leads & Landing Pages (`company autofill-coords`, `curation resolve-invalid-ufs`, `curation normalize-whatsapp-links`, `leads auto-route`, `seo generate-landing-pages`, `content inventory`, `crm pipeline-summary`, `ops telemetry-health`, `founder snapshot`, `founder launch-readiness`).
- **Wave 6 (`#67 a #76` — v0.6.0):** Recuperação Geográfica por DDD ANATEL, Saneamento de Coordenadas Corrompidas, Deduplicação em Lote & Master Go-Live Playbook (`curation infer-uf-from-ddd`, `company fix-corrupted-coords`, `curation batch-deduplicate`, `badge auto-award-eligible`, `content publish-article`, `content faqs-audit`, `reputation sync-ratings`, `catalog seed-company-products`, `crm sync-pro-accounts`, `founder execute-launch-plan`).
- **Wave 7 (`#77 a #86` — v0.7.0):** Inteligência de Receita Outbound (`company_daily_stats` + `intent_scores`), Cache de Tarifas ANEEL da Calculadora, FAQs Globais AEO & Verificação HTTP (`revenue traffic-leaders`, `revenue generate-roi-pitch`, `revenue intent-radar`, `crm generate-upgrade-opportunities`, `leads distribution-funnel`, `financing seed-aneel-tariffs`, `content seed-global-faqs`, `storefront seed-pro-portfolio`, `curation sanitize-strings-and-cities`, `seo verify-live-urls`).
- **Wave 8 (`#87 a #96` — v0.8.0):** Curadoria Profunda e Ações para Todos os Tipos de FAQs (`faqs` + `company_faqs`), Árvore de Categorias (`categories`) e Artigos do Blog (`articles`) (`content curate-company-faqs`, `content generate-company-faqs`, `content moderate-faq`, `category audit-tree`, `category curate-hierarchy`, `category merge`, `category recommend-featured`, `content audit-articles`, `content curate-articles`, `content seed-regional-articles`).
