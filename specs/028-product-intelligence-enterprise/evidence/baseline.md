# Baseline observada

## Checkout e branch

- Branch de implementação: `feat/product-intelligence-enterprise-20261202`, em worktree próprio `.worktrees/product-intelligence-20261202`.
- HEAD de base: `5f15499c7b3561e7329923fbfc1af02a9097a99a` (`feat(mission): consolidate foundation, persistent Kanban, agents and human proposal review (#280)`), a referência `origin/main` observada durante esta execução.
- A branch foi criada sobre `origin/main` para incluir as dependências já mescladas da PR #269 sem trocar o checkout compartilhado.
- A PR [#269](https://github.com/MrGr33n98/Avalia-Solar-2026/pull/269) está `closed` e `merged`; merge commit `530f4b68507c854c6e60b7bac91dc1bb8b69e71a`. Verificação local: o merge da PR é ancestral de `origin/main`. A PR alterou `localized_pages_controller.rb`, `public_technical_catalog.rb` e seu spec, `international-technical-catalog.ts` e seu Jest, a página internacional `[locale]/[resource]/[slug]/page.tsx` e `international-page.ts`.
- Depois da criação da branch, a ref local `origin/main` avançou para `f9dce9176` (cinco commits à frente, sobretudo Mission Control/i18n). A branch manteve a base `5f15499` usada nas validações; antes de integrar/publicar, reconciliar essa atualização e repetir os gates afetados.
- O stash `WIP` da branch anterior foi mantido; arquivos de PI foram reaplicados seletivamente e revalidados nesta base. O checkout compartilhado, inclusive os trabalhos Mission Control e os diretórios `.venv-seo/` e `curadoria/`, não foi editado por esta tarefa.

## Inventário técnico comprovado

- `AB0-1-back/app/models/product_specification.rb`: valor typed, validação de required, modelo compartilhado. A correção cobre `false`, zero e validação estrita.
- `AB0-1-back/app/services/product_specifications/upsert_service.rb`: upsert agora preserva chaves string/symbol, rejeita ausência/desconhecido/ambíguo, valida por tipo e opera o lote em transação.
- `AB0-1-back/config/routes.rb:789-798`: `/api/v1/products` é somente leitura; `:index` e `:show`, com `reviews`, `filters` e `compare`.
- `AB0-1-back/config/routes.rb:926-933`: escrita de produtos é roteada a `/api/v1/dashboard/products`.
- `AB0-1-back/app/controllers/api/v1/dashboard/products_controller.rb`: escopo de edição é `current_company.products`; PI-03 passou a envolver produto e specs na mesma transação.
- `AB0-1-back/db/schema.rb:3538-3551`: `value_number` é decimal(20,6), e existe índice único `product_id/spec_template_id`.
- `AB0-1-back/db/migrate/20260201120000_create_spec_templates.rb`: unicidade é `(product_type,key)`; os mesmos keys podem existir em tipos distintos, então o upsert agora exige `product_type` quando ambíguo.
- Existem `Product`, `Brand`, `CompanyProduct`, `ProductOffer`, `ProductPriceHistory`, `SpecTemplate` e `ProductSpecification`. O inventário de modelos não encontrou um agregado explícito de identidade/evidência de produto na família consultada.
- `BuyerIntentActivity` exige `company`, deduplica `event_id` no escopo da empresa e já conhece sinais `product_view`, `product_search` e comparação. `IntentSignalsController` aceita `company_id`, define peso/tempo no servidor e deduplica por empresa; isso não define o contrato de eventos de mercado do pack.
- `Mcp::SearchProductsService` já expõe pesquisa textual por produtos e limita resultados; não implementa facets técnicos/cursor do pack. `search_products` consta no controller MCP existente.
- Existem páginas/fluxos de produto, comparação, favoritos, quote, serviços de intent e ferramentas MCP. A presença desses módulos é baseline, não aceite automático das stories.

## PR #269

O estado atual consultado no GitHub é `merged`, não o estado anterior de draft. A PR adiciona `LocalizedContent::PublicTechnicalCatalog` e inclui `specifications`/`catalog_products` no payload de páginas localizadas de marca, com allowlist de templates canônicos e sem preços de specs arbitrárias. O body da PR declara pendentes ranges/JSON validados, enums localizados, specs customizadas, mídia/datasheets, projetos, galeria, CTAs, comparação e visual/E2E. Esses pontos não foram inferidos como concluídos pelo merge.

## Fontes licenciadas

O inventário de termos oficiais está em `evidence/license-inventory.md`. ETIM pode ser reutilizado com atribuição segundo ODC-By 1.0, mas idioma/localização e campos ainda exigem seleção; ENERGY STAR publica APIs e lista regras específicas para o selo; CEC não apresentou licença explícita de redistribuição nas páginas consultadas; os termos SAM consultados são de software, não de datasets de produto. Não foi baixado nenhum dado externo.

## Baseline de testes

A baseline *antes da primeira alteração* não foi capturada. A suite completa foi executada anteriormente em Compose de teste isolado; os resultados e as falhas estão em `test-results.md`. Nesta branch atualizada, as validações focadas foram repetidas em banco Compose efêmero separado. Por isso PI-01 não está concluída.
