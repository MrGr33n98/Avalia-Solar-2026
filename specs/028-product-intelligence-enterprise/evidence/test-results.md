# Resultados de validação

## Execuções integrais na branch atual

- RSpec completo foi executado no Compose descartável `avalia-pi-20261202` com `ab0_test` e encerrou com **exit code 1**. O output final excedeu o limite de captura e não preservou o resumo agregado; não é possível certificar a contagem total de exemplos/falhas. A lista visível inclui `categories_cards_view_spec.rb` (9 casos), `company_profile_views_spec.rb`, `sales/pipelines/{boards,pipelines}_spec.rb`, `sitemaps_categories_spec.rb`, `rack_attack_spec.rb`, `secrets_hygiene_spec.rb`, `chat/mobivolt/company_matcher_service_spec.rb`, `lead_distribution_service_spec.rb`, `leads/lead_matching_service_spec.rb` e `mcp/ui/resource_registry_spec.rb`. Os specs PI focados passaram separadamente.
- Jest completo (`npm test -- --runInBand`) foi interrompido manualmente após longa execução serial e múltiplas falhas fora de Product Intelligence. Exemplos observados: `geographyServiceWorker.spec.ts` (503 no cache), `UserProfile.test.tsx`, `ReviewCollectionHub.test.tsx`, `PricingPage.test.tsx`, `SearchBar.test.tsx`, `SalesAnalyticsReport.test.tsx`, `post-auth-destination.spec.ts` e outros módulos de dashboard/analytics. A saída não chegou ao resumo total; não atribuir contagem final nem certificar essa suite.
- Os testes PI focados permanecem: RSpec **66 exemplos, 0 falhas**; Jest **6 suites, 13 testes, 0 falhas**; `npm run typecheck` **exit 0**. Os testes focados são a evidência desta alteração; os problemas da suite integral não foram corrigidos por estarem fora do escopo.
- Não houve build Next de produção, browser/E2E, staging, carga ou canário. Nenhuma flag foi alterada e nenhum deploy ocorreu.

## Regressões PI-16/PI-18/PI-30 nesta continuação

- Ambiente: worktree isolada `feat/product-intelligence-enterprise-20261202`, Compose efêmero `avalia-pi-20261202`; `db:migrate` foi aplicado somente ao `ab0_test` descartável.
- PI-16 RED: o spec `product_comparison_spec.rb` produziu **4 exemplos, 4 falhas** na implementação anterior: aceitava cardinalidade inválida, incluía produto draft e afirmava comparabilidade sem condição/unidade comprovada.
- PI-16 GREEN: o conjunto focado Rails (upsert/dashboard, detalhe/filtros, contrato sintético, MCP, relações e comparação) passou com **66 exemplos, 0 falhas**. As 4 regressões novas passaram.
- Frontend: Jest focado em comparação, favorito persistido, especificações, fornecedores, metadata SSR e JSON-LD passou com **6 suites, 13 testes, 0 falhas**.
- TypeScript: `npm run typecheck` (`tsc --noEmit`) passou com **exit code 0** após as alterações frontend.
- PI-18: dois testes novos verificam a carga do status salvo e a escrita pelo endpoint de favoritos autenticado existente. RFQ ainda não associa `product_id` a Lead.
- Não foram rodados build Next de produção, E2E/browser, a11y, staging, carga ou canário. RuboCop/ESLint focados reportaram problemas em código preexistente dos controllers/componentes tocados; consultar os escopos abaixo antes de atribuir apontamentos ao código novo.
- Nenhuma feature flag foi ativada; apenas a lista de projetos do PostHog foi consultada, sem selecionar projeto nem buscar eventos/métricas. Runtime de produção e GSC não foram consultados, e nenhum deploy ocorreu.

## Revalidação na branch isolada baseada na PR #269

- Branch: `feat/product-intelligence-enterprise-20261202`; base registrada na criação: `5f15499c7b3561e7329923fbfc1af02a9097a99a`, que contém o merge `530f4b6` da PR #269.
- Compose isolado: projeto `avalia-pi-20261202`, arquivo temporário `/tmp/avalia-pi-20261202-compose.yml`; Postgres `ab0_test` e Redis dedicados, sem volume de aplicação nem banco de produção.
- `bundle exec rails db:migrate` terminou com exit code 0 nesse banco descartável.
- RSpec PI focado, com parser/upsert, dashboard, contrato sintético, filtro/detalhe de produto, MCP e relações públicas: **62 exemplos, 0 falhas**. A primeira execução teve 2 falhas no gate de relação pública; a implementação foi corrigida para filtrar `authorized=true` e empresa ativa, e o mesmo conjunto completo foi repetido com sucesso.
- Jest: `npm test -- --runInBand --runTestsByPath __tests__/product-specifications.spec.ts __tests__/product-suppliers.spec.ts __tests__/seo/product-jsonld.test.ts` — **3 suites, 6 testes, 0 falhas**.
- TypeScript: `npm run typecheck` (`tsc --noEmit`) — **exit code 0**.
- ESLint focado nos arquivos frontend PI — **4 erros e 1 aviso**: `<img>` nas linhas 202/1041 e `any` nas linhas 630/974 de `ProductDetailClient.tsx` (fora dos hunks PI), mais aviso `react/no-danger` do JSON-LD SSR em `page.tsx`. Helpers e specs novos não reportaram erro.
- RuboCop focado em 13 arquivos Rails — **51 offenses** no total, distribuídas sobretudo por métodos preexistentes extensos/linhas longas dos controllers e request specs. `ProductSpecification`, services de upsert/MCP, contrato sintético e o novo request spec de autorização não apareceram no relatório. Sem uma execução de baseline pré-alteração não é possível atribuir todas as offenses com certeza.
- `git diff --check` — sem erros após a atualização desta seção.
- Durante a execução, `origin/main` avançou de `5f15499` para `f9dce9176` (cinco commits adicionais de Mission Control/i18n, conforme ref local). Não rebasing nesta validação para evitar incorporar alterações concorrentes após os testes; revalidar depois de reconciliar a base.

Esses resultados não substituem a suíte completa, validação SSR/browser, avaliação legal, dados licenciados, staging ou aprovações de release. Nenhuma feature flag foi ativada e nenhum deploy foi executado.

## Ambiente

- Compose isolado: projeto `avalia-pi-20261201`, arquivo temporário `/tmp/avalia-pi-20261201-compose.yml`.
- Banco de teste `ab0_test` e Redis do mesmo projeto Compose; não foi usado banco de produção ou volume de aplicação existente.
- Imagem Rails montada/buildada a partir do checkout local. `fatal: not a git repository` aparece no build porque o contexto do container não inclui `.git`; não impediu a inicialização dos testes.

## PI-03 focado

Comando:

```bash
docker compose --progress quiet -p avalia-pi-20261201 \
  -f /tmp/avalia-pi-20261201-compose.yml run --build --rm backend_test \
  bundle exec rspec spec/services/product_specifications/upsert_service_spec.rb \
  spec/requests/api/v1/dashboard_products_spec.rb
```

Resultado final com imagem reconstruída: **19 exemplos, 0 falhas**. Cobre false obrigatório pela rota real, zero, null opcional, valor JSON decimal dentro da escala, decimal inválido com rollback do lote, template desconhecido, chave ambígua com `product_type`, boolean permissivo, inteiro fracionário, rollback da criação e rollback da edição quando uma especificação inválida é recebida.

## PI-20 contrato proposto

Comando: `docker compose --progress quiet -p avalia-pi-20261201 -f /tmp/avalia-pi-20261201-compose.yml run --build --rm backend_test bundle exec rspec spec/contracts/product_intelligence_event_envelope_spec.rb`

Resultado: **4 exemplos, 0 falhas**. A validação cobre fixture sintética sem identificador de pessoa, propriedades extras, unicidade/limite de product_ids, enum de evento e formato de mercado. O contrato é apenas fixture de teste e não ativa intake nem aprova o registry.

## Suite RSpec completa

Esta execução de 3560 exemplos é histórica, da worktree `feat/product-intelligence-enterprise-20261201`, antes da criação da branch atual sobre a base com PR #269. Não foi repetida integralmente na branch atualizada.

Comando: `docker compose --progress quiet -p avalia-pi-20261201 -f /tmp/avalia-pi-20261201-compose.yml run --rm backend_test bundle exec rspec`

Resultado: **3560 exemplos, 19 falhas, 38 pendentes; 30m17s**. Os exemplos PI-03 direcionados passaram. As falhas listadas pelo RSpec foram:

- `spec/requests/api/v1/categories_cards_view_spec.rb` (9 exemplos): `ActiveRecord::InvalidForeignKey` ao apagar categorias referenciadas por `category_faqs`.
- `spec/requests/api/v1/company_profile_views_spec.rb:26`.
- `spec/requests/api/v1/sales/pipelines/boards_spec.rb:71`.
- `spec/requests/api/v1/sales/pipelines_spec.rb:14`.
- `spec/requests/api/v1/sitemaps_categories_spec.rb:5`.
- `spec/requests/rack_attack_spec.rb:82`.
- `spec/security/secrets_hygiene_spec.rb:15`.
- `spec/services/chat/mobivolt/company_matcher_service_spec.rb:53,64`.
- `spec/services/lead_distribution_service_spec.rb:63` e `spec/services/leads/lead_matching_service_spec.rb:38`: `NameError`, `Coverage::ConsumerAdapter` não inicializado.

O relatório completo apontou ainda 38 pendentes por exemplos vazios, Redis indisponível em alguns specs e testes condicionais do SQLite. As falhas fora de produtos não foram alteradas nesta branch. A saída completa não foi arquivada pelo runner; os caminhos/números acima são o resumo final do RSpec.

## RuboCop e diff

- RuboCop nos cinco arquivos PI-03: 5 arquivos, 23 offenses reportados. Os apontamentos se concentram em métodos existentes `filtered_products`, `catalog_stats`, `product_payload` e linhas preexistentes dos request specs; `ProductSpecification` e o service novo não reportaram offense. Atribuição de todo o arquivo ao código preexistente não foi certificada por baseline RuboCop anterior.
- `git diff --check`: sem erros.

## Revalidação PI-03 / PI-15 / PI-20

Comando executado no mesmo Compose isolado, com a imagem reconstruída a partir do checkout:

```bash
docker compose --progress quiet -p avalia-pi-20261201 \
  -f /tmp/avalia-pi-20261201-compose.yml run --build --rm backend_test \
  bundle exec rspec \
  spec/services/product_specifications/upsert_service_spec.rb \
  spec/requests/api/v1/dashboard_products_spec.rb \
  spec/requests/api/v1/products_filtering_spec.rb \
  spec/contracts/product_intelligence_event_envelope_spec.rb
```

Resultado: **47 exemplos, 0 falhas**. Inclui persistência de especificações no endpoint de escrita do dashboard, atomicidade, detalhe público ativo e 404 para draft, e fixtures do contrato proposto de eventos. O processo de build também imprime `fatal: not a git repository` porque `.git` não entra no contexto da imagem; a execução dos exemplos terminou com exit code 0.

## Frontend de SEO

- `npm test -- --runInBand --runTestsByPath __tests__/seo/product-jsonld.test.ts`: **1 suite, 2 testes, 0 falhas**.
- `npm run typecheck`: **passou** (`tsc --noEmit`, exit code 0).
- `git diff --check`: **passou**, sem whitespace errors.
- ESLint direto nos quatro arquivos tocados: 6 erros e 1 aviso reportados em regiões preexistentes de `ProductDetailClient.tsx` (regras de `<img>`, variáveis sem uso e `any`) e aviso `react/no-danger` no JSON-LD server-side de `page.tsx`; `product-jsonld.ts` e seu teste não reportaram erros. O diff confirma que os trechos com erros em `ProductDetailClient.tsx` não foram alterados nesta tarefa. `next lint --file ...` acabou percorrendo o frontend inteiro e também retornou exit code 1 por erros de lint em módulos fora do escopo.

O typecheck e o lint focado foram executados fora do sandbox após chamadas sandboxed serem interrompidas por `bwrap: loopback: Failed RTM_NEWADDR`. Não foi executado build Next de produção nem validação SSR/browser do sitemap.

## PI-15 — valores técnicos na ficha de produto

- `npm test -- --runInBand --runTestsByPath __tests__/product-specifications.spec.ts`: **2 testes, 0 falhas**. Verifica `false`, zero, decimal textual exato e ausência.
- `npm run typecheck`: **passou** (`tsc --noEmit`, exit code 0).
- ESLint focado em `ProductDetailClient.tsx` e nos dois arquivos novos: **4 erros apenas em trechos existentes de `ProductDetailClient.tsx`** (`<img>` e `any`, linhas 198, 620, 957 e 1024); helper e spec novos sem apontamentos. Não havia baseline lint anterior para certificar a atribuição desses avisos.

A aba de especificações usa `<dl>` responsivo, preserva booleanos e zero explícitos e identifica desconhecidos. Proveniência/fontes e documentos não são mostrados porque esses campos não existem no contrato atual; o aceite PI-15 permanece parcial.

## PI-24 — busca MCP de produtos

Comando:

```bash
docker compose --progress quiet -p avalia-pi-20261201 \
  -f /tmp/avalia-pi-20261201-compose.yml run --rm backend_test \
  bundle exec rspec spec/services/mcp/search_products_service_spec.rb \
  spec/requests/api/v1/mcp_tools_spec.rb
```

Resultado final: **13 exemplos, 0 falhas**. Cobre compatibilidade da chave antiga `products`, novos campos `items`/`schema_version`, listagem apenas ativa, limite default 20 e máximo 50, paginação por cursor compartilhado (assinado, 10 min, vinculado a query/categoria/limite/principal), filtro de categoria ativa, limites de query e rejeição de campos ignorados anteriormente. Quando a janela máxima do cursor impede continuar, o envelope marca `has_more` e `pagination_limited`, sem alegar que a busca terminou.

RuboCop focado em `app/services/mcp/search_products_service.rb` e `spec/services/mcp/search_products_service_spec.rb`: **2 arquivos, sem infrações**. O serviço mantém `products` como compatibilidade; market, locale e filtros técnicos ainda são rejeitados explicitamente porque não há projeção/aprovação desses campos. `source_refs` permanece vazio e as limitações deixam claro que o preço legado do cadastro não comprova oferta nem disponibilidade.

## PI-13 / PI-18 / PI-33 — autorização das relações e ofertas públicas

O serializer `Product#as_json` aplica o gate existente `CompanyProduct.authorized` junto ao escopo ativo, antes de incluir empresas e ofertas públicas. Ofertas inativas continuam excluídas pela scope `ProductOffer.visible`; um valor de preço ausente é serializado como `null`, sem conversão para zero.

Comando: `docker compose -p avalia-pi-20261201 -f /tmp/avalia-pi-20261201-compose.yml run --build --rm backend_test bundle exec rspec spec/requests/api/v1/products_filtering_spec.rb`

Resultado: **25 exemplos, 0 falhas**. O request spec cria oferta ativa em relação não autorizada e em relação ligada a empresa inativa e confirma que ambas não aparecem; também confirma relação autorizada, mantém fabricante como `manufacturer`, omite oferta inativa e preserva preço desconhecido como `null`. A UI agora consome o envelope protegido e lista somente tipos fornecedores. Validação server-side do vínculo no RFQ, associação persistida produto-lead, favoritos e autorização de criação/edição seguem pendentes.

RuboCop nos dois arquivos tocados reportou 4 offenses: `Metrics/MethodLength` em métodos de `Product` nas linhas 117 e 153, e `Layout/LineLength` nas linhas 344 de `product.rb` e 30 de `products_filtering_spec.rb`. Não havia baseline de RuboCop para esses arquivos antes da mudança, então a atribuição de cada offense ao código preexistente não foi certificada. Os novos trechos do request spec não foram apontados.

## PI-18 — descoberta de fornecedores no detalhe

- `npm test -- --runInBand --runTestsByPath __tests__/product-specifications.spec.ts __tests__/product-suppliers.spec.ts`: **2 suites, 4 testes, 0 falhas**. A seleção mantém apenas relações autorizadas `distributor`, `reseller` e `authorized_partner`, exclui fabricante e não autorizado.
- O detalhe mostra ofertas ativas retornadas pela API; preço `null` aparece como “Consultar preço”, sem tratar desconhecido como zero. O typecheck iniciado após a integração ainda estava em execução na última leitura deste arquivo; registrar o resultado quando encerrar.
- O wizard atual preserva `Idempotency-Key`, mas não transporta nem persiste `product_id`; o teste de helper não comprova fluxo de RFQ end-to-end nem favoritos persistidos.
