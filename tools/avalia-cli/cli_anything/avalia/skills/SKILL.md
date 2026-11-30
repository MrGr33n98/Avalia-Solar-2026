---
name: cli-anything-avalia
description: Agent-Native CLI for Avalia Solar 2026 Founder & Backoffice Operations (121 commands across 20 groups: admin, founder, system, billing, company, reputation, revenue, leads, curation, category, storefront, seo, market, catalog, ads, badge, financing, ai, content, crm, ops).
---

# cli-anything-avalia (v0.10.0)

Agent-Native Command Line Interface for the **Avalia Solar 2026** platform, built with the [HKUDS/CLI-Anything](https://github.com/HKUDS/CLI-Anything) 7-Phase methodology. It provides zero-boot, deterministic access to all 11 backoffice domains (`R0..R3` risk tiers, 121 commands across 20 command groups) with structured `--json` output and Plan/Apply (`--dry-run`) governance.

## Comandos Principais por Domínio

### 1. ActiveAdmin Parity (`avalia admin ...`)
- **Companies (`avalia admin companies ...`):**
  - `moderation-queue`: Fila de moderação de empresas pendentes (`pending_review`).
  - `moderate`: Aprovação, rejeição (com motivo obrigatório), suspensão e reativação.
  - `show`: Visão 360° com 14 painéis (Identidade, Operações, Comparador, SEO, Scores, ICP, Categorias, Botões CTA, Produtos, Membros, Reviews).
  - `update`: Atualização cadastral e atributos de perfil.
  - `sync-primary-category`: Atribuição em lote de `primary_category_id`.
  - `sync-score-tables`: Sincronização de read-models de scores com `companies`.
  - `icp`: Gestão de perfil de cliente ideal (`company_icp_profiles`).
  - `buttons`: Gestão de CTAs e botões personalizados (`company_buttons`).
- **Categories (`avalia admin categories ...`):**
  - `show`: Categoria 360° + Avaliação algorítmica de indexabilidade (`CategoryDiscovery::IndexabilityPolicy`).
  - `upsert`: Criação e edição de categorias com redirects automáticos em `category_slug_redirects`.
  - `unassign`: Desvinculação empresa-categoria (`categories_companies`).
  - `solution-types`: Tipos de soluções técnicas (`category_solution_types`), com `seed_defaults` para desbloqueio de SEO.
  - `wizard-audit`: Auditoria de Lead Wizard legado e versões normalizadas.
  - `editorial-revisions`: Histórico editorial, publicação e rollback de revisões.
- **Products (`avalia admin products ...`):**
  - `list`: Listagem com filtros por status, categoria e marca.
  - `get`: Ficha técnica e especificações do produto.
  - `create`: Cadastro no catálogo mestre.
  - `update`: Atualização de estoque, preço e status.
  - `archive`: Arquivamento seguro de produto.
  - `overview-360`: Visão agregada 360° de produtos, ofertas e empresas.
  - `offers`: Gestão de ofertas comerciais (`product_offers`).

### 2. Rotinas de Founder e Operações (`avalia founder ...`, `avalia system ...`)
- `founder briefing`: Painel diário do Founder com métricas vitais e alertas de gargalo.
- `system doctor`: Diagnóstico de conectividade, containers, latência e migrações.
- `system sync-all-counters`: Sincronização global de contadores cacheados.

### 3. Governança e Modos de Execução
- **Modo Humano (Interativo / Terminal):** Cores, tabelas e caixas formatadas via `ReplSkin`.
- **Modo Agente de IA (`--json`):** Saída padronizada no envelope `{ok, command, env, risk_tier, dry_run, data, meta}`.
- **Ambientes:** `--env local` (Docker) ou `--env prod` (SSH seguro contra Postgres em produção).
- **Plan/Apply:** Mutações `R2/R3` operam por padrão em `--dry-run` e exigem `--apply` e `--reason` com no mínimo 10 caracteres.
