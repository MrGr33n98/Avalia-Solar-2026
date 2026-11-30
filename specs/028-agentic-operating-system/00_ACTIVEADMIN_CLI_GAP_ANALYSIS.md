# Avalia Solar — Análise de Gap e Matriz de Paridade ActiveAdmin vs. CLI Agent-Native
**Documento Técnico Oficial — Spec 028: Agentic Operating System**  
*Ambiente de Execução: Linux / Ruby 3.2.2 / Rails 7.0.8 / Python 3.12 / Click + ReplSkin*  
*Data: Novembro 2026 | Versão Alvo: v0.10.0*

---

## 1. Sumário Executivo & Diagnóstico do Repositório

O objetivo da Spec 028 é fornecer uma interface de linha de comando **Agent-Native** (`cli-anything-avalia` / `avalia`) que ofereça **100% de paridade operacional e administrativa** com os recursos do ActiveAdmin do Avalia Solar (`AB0-1-back/app/admin/`), permitindo que agentes autônomos (Antigravity, Claude Code) e operadores humanos executem todas as operações do marketplace com validações rigorosas, envelopes idempotentes e auditoria completa sem necessidade de navegação manual via web browser.

### 1.1. Inventário de Recursos ActiveAdmin Analisados

| Arquivo Rails ActiveAdmin | Linhas | Painéis Show | Entradas Form | Member/Batch Actions | Escopo no Banco de Dados |
|---|---:|---:|---:|---|---|
| `app/admin/companies.rb` | 1.958 | 14 painéis | 88 campos | 6 member, 3 batch, 2 coll | `companies` (116 cols), `company_icp_profiles`, `company_buttons`, `company_hero_slides`, `company_materials`, `company_faqs`, `company_access_requests`, `company_trust_score`, `company_ranking_score` |
| `app/admin/categories.rb` | 306 | 6 painéis | 20 campos | 2 member, 2 coll | `categories` (24 cols), `categories_companies`, `category_faqs` (8 cols), `category_solution_types` (16 cols), `category_editorial_revisions` (12 cols), `lead_wizard_versions` (18 cols) |
| `app/admin/products.rb` | 281 | Standard | 15 campos | 1 member | `products` (18 cols), `categories_products`, `product_specifications` |
| `app/admin/product_360.rb` | 90 | 5 painéis | Visual 360 | Visão agregada | `products`, `company_products`, `product_offers`, `product_price_histories`, `reviews` |
| `app/admin/company_products.rb` | 34 | Standard | 6 campos | CRUD standard | `company_products` (9 cols: rel_type, authorized, status, territories) |
| `app/admin/product_offers.rb` | 22 | Standard | 8 campos | CRUD standard | `product_offers` (11 cols: price, stock, lead_time, install, coverage, terms) |

---

## 2. Diagnóstico do Estado Real do Banco de Dados de Produção

Auditoria realizada via container `ab0-postgres` em produção (`64.225.59.107`):

### 2.1. Contagem de Linhas por Entidade

| Tabela | Linhas em Prod | Diagnóstico e Impacto no Marketplace |
|---|---:|---|
| `companies` | 615 | 472 ativas, 3 em fila de moderação (`pending_review`). **Gap Crítico:** 464 empresas ativas estão com `primary_category_id = NULL`. |
| `company_trust_score` | 480 | Scores v2 calculados (GoodWe=70.1, Kaju=55.0, etc.), porém desacoplados da coluna direta `companies.trust_score`. |
| `company_ranking_score` | 482 | Scores de ranking calculados e desacoplados. |
| `company_icp_profiles` | 69 | 69 perfis de ICP configurados; restante das empresas opera em fallback genérico. |
| `company_buttons` | 2 | Apenas 2 botões customizados registrados no banco. |
| `company_hero_slides` | 1 | 1 slide configurado. |
| `categories` | 60 | 55 ativas (10 raízes, 50 filhas; 20 categorias folha vazias). |
| `categories_companies` | 891 | Vínculos de classificação empresa-categoria. |
| `category_faqs` | 75 | 75 FAQs distribuídas em 7 categorias. Categorias principais de energia solar estavam com 0 FAQs (resolvido na Wave 9). |
| `category_solution_types` | **0** | **Alerta Crítico de SEO:** Tabela vazia. O algoritmo `CategoryDiscovery::IndexabilityPolicy` rebaixa as categorias para status `Hold / Thin` na SERP por ausência de tipos de soluções ativos. |
| `category_editorial_revisions` | 0 | Histórico editorial não populado. |
| `lead_wizard_versions` | 1 | Versão padrão registrada. |
| `products` | 3 | Três produtos mestre no catálogo (`GoodWe GW5000-DNS-30`, etc.). |
| `categories_products` | 3 | Vínculos de produtos com categorias. |
| `company_products` | 3 | Vínculos de empresas comercializando produtos do catálogo. |
| `product_offers` | 0 | Ofertas comerciais pontuais não cadastradas. |
| `product_price_histories` | 5 | Histórico de preços registrado. |

---

## 3. Matriz de Gap: ActiveAdmin vs. CLI Existente (v0.9.0)

A versão v0.9.0 implementou 100 comandos operacionais em 19 grupos. A análise a seguir detalha o que já estava coberto e os gaps exatos que a Wave 10 fecha:

### 3.1. Módulo: Companies (`app/admin/companies.rb`)

| Funcionalidade ActiveAdmin | Tipo | Suporte v0.9.0 | Status Wave 10 | Comando CLI Agent-Native |
|---|---|---|---|---|
| Fila de Moderação (`scope :pending_review`) | Scope | Ausente | **Novo** | `avalia admin companies moderation-queue` |
| Aprovação de Empresa (`member_action :approve`) | Member Action | Parcial (`claims`) | **Novo** | `avalia admin companies moderate --action approve` |
| Rejeição com Justificativa (`member_action :reject`) | Member Action | Ausente | **Novo** | `avalia admin companies moderate --action reject --reason "..."` |
| Suspensão de Empresa (`member_action :suspend`) | Member Action | Ausente | **Novo** | `avalia admin companies moderate --action suspend --reason "..."` |
| Reativação de Empresa (`batch_action :ativar`) | Batch Action | Ausente | **Novo** | `avalia admin companies moderate --action reinstate` |
| Painel Empresa 360 (14 painéis) | Show View | Parcial (`company health`) | **Novo** | `avalia admin companies show --id <ID> / --slug <SLUG>` |
| Atualização de Perfil (116 colunas) | Form Edit | Ausente | **Novo** | `avalia admin companies update --id <ID> [flags...]` |
| Correção de Categoria Primária | Manutenção | Ausente | **Novo** | `avalia admin companies sync-primary-category` |
| Sincronização de Tabelas de Score | Manutenção | Ausente | **Novo** | `avalia admin companies sync-score-tables` |
| Gestão de ICP (`company_icp_profiles`) | Associação | Ausente | **Novo** | `avalia admin companies icp --id <ID> [flags...]` |
| Gestão de Botões CTA (`company_buttons`) | Associação | Ausente | **Novo** | `avalia admin companies buttons --id <ID> [flags...]` |
| Auditoria e autofill geo | Ferramenta | Coberto | Mantido | `avalia company geo-audit`, `autofill-coords` |
| Sincronização de flags Pro | Ferramenta | Coberto | Mantido | `avalia company sync-pro-flags` |
| Gestão de membros | Associação | Coberto | Mantido | `avalia company members-list`, `grant-member` |

### 3.2. Módulo: Categories (`app/admin/categories.rb`)

| Funcionalidade ActiveAdmin | Tipo | Suporte v0.9.0 | Status Wave 10 | Comando CLI Agent-Native |
|---|---|---|---|---|
| Visão 360 da Categoria + SEO Health Advisory | Show View | Ausente | **Novo** | `avalia admin categories show --id <ID> / --slug <SLUG>` |
| Upsert de Categoria (nome, slug, SEO, banner) | Form Edit | Ausente | **Novo** | `avalia admin categories upsert [flags...]` |
| Desvincular Empresa (`categories_companies`) | Associação | Ausente | **Novo** | `avalia admin categories unassign --company-id <ID> --category-id <ID>` |
| Gestão de Soluções (`category_solution_types`) | Painel/Assoc | Ausente | **Novo** | `avalia admin categories solution-types --action {list,create,delete,seed}` |
| Auditoria do Lead Wizard | Painel Show | Ausente | **Novo** | `avalia admin categories wizard-audit --category-id <ID>` |
| Revisões Editoriais (`category_editorial_revisions`)| Painel/Action | Ausente | **Novo** | `avalia admin categories editorial-revisions [flags...]` |
| Auditoria e curadoria de FAQs | Painel Show | Coberto (Wave 9) | Mantido | `avalia category faqs-audit`, `curate-faqs` |
| Geração e upsert de FAQs | Ferramenta | Coberto (Wave 9) | Mantido | `avalia category generate-faqs`, `upsert-faq` |
| Árvore e hierarquia de categorias | Ferramenta | Coberto | Mantido | `avalia category audit-tree`, `curate-hierarchy` |
| Auto-classificação e atribuição | Ferramenta | Coberto | Mantido | `avalia category auto-classify`, `assign` |
| Merge de categorias duplicadas | Ferramenta | Coberto | Mantido | `avalia category merge` |

### 3.3. Módulo: Products & Catalogo (`products.rb`, `product_360.rb`, `product_offers.rb`)

| Funcionalidade ActiveAdmin | Tipo | Suporte v0.9.0 | Status Wave 10 | Comando CLI Agent-Native |
|---|---|---|---|---|
| Listagem de Produtos com filtros | Index View | Ausente | **Novo** | `avalia admin products list [flags...]` |
| Detalhes do Produto | Show View | Ausente | **Novo** | `avalia admin products get --id <ID> / --sku <SKU>` |
| Criação de Produto no Catálogo | Form Create | Ausente | **Novo** | `avalia admin products create [flags...]` |
| Atualização de Produto | Form Edit | Ausente | **Novo** | `avalia admin products update --id <ID> [flags...]` |
| Arquivamento de Produto | Ação de Ciclo | Ausente | **Novo** | `avalia admin products archive --id <ID>` |
| Visão Produto 360 (`app/admin/product_360.rb`) | Page 360 | Ausente | **Novo** | `avalia admin products overview-360 --product-id <ID>` |
| Gestão de Ofertas Comerciais (`product_offers`) | Associação | Ausente | **Novo** | `avalia admin products offers [flags...]` |
| Sincronização e seed de marcas de inversores/módulos | Ferramenta | Coberto | Mantido | `avalia catalog seed-solar-brands`, `sync-review-brands` |
| Associação de empresas com produtos | Associação | Coberto | Mantido | `avalia catalog seed-company-products` |

---

## 4. Arquitetura de Execução dos Novos Comandos

### 4.1. Namespace Duplo para Ergonomia e Consistência
Para atender rigorosamente tanto a sintaxe solicitada pelo usuário (`avalia admin ...`) quanto a usabilidade natural dos subagentes, os comandos são registrados de forma bidirecional:
1. **Namespace Unificado:** `@cli.group("admin")` com subgrupos:
   - `avalia admin companies <subcommand>`
   - `avalia admin products <subcommand>`
   - `avalia admin categories <subcommand>`
2. **Aliases Diretos nos Grupos Existentes:**
   - `avalia company <subcommand>`
   - `avalia category <subcommand>`
   - `avalia catalog <subcommand>`

### 4.2. Segurança e Níveis de Autorização RBAC
- **R0 (Read-Only / Consulta):** `show`, `list`, `get`, `moderation-queue`, `overview-360`, `wizard-audit`. Nenhuma mutação de banco de dados. Executável em qualquer ambiente sem necessidade de flags destrutivas.
- **R1 (Curadoria Suave & Auditoria):** `sync-primary-category`, `sync-score-tables`. Executado prioritariamente com `--dry-run`.
- **R2 (Mutação Operacional com Justificativa):** `moderate` (approve/reject/suspend), `update`, `upsert`, `offers`, `solution-types`. Exige validação de parâmetros e `--reason` obrigatório em mutações não-dry-run.
- **R3 (Ação Crítica de Catálogo / Estrutura):** `archive`, `unassign`, `editorial-revisions rollback`. Exige confirmação explícita ou token idempotente.

---

## 5. Próximos Passos na Implementação
1. **`avalia_backend.py`:** Implementação dos métodos SQL atômicos para todas as 21 operações do admin.
2. **`avalia_cli.py`:** Criação do grupo `@cli.group("admin")` com renderizadores ricos no `ReplSkin` (tabelas formatadas, badges de status, envelopes JSON padronizados).
3. **`test_core.py`:** Cobertura de testes unitários para 100% dos novos métodos, garantindo conformidade com a suite pytest.
4. **Verificação em Produção:** Execução de rotinas R0 em modo de leitura contra o banco real para validação final.

