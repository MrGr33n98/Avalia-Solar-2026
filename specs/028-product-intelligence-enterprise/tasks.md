# Estado das stories PI-01–PI-36

Status significa conclusão demonstrada nesta branch. Funcionalidade preexistente conta como baseline, não como aceite da story. Nenhuma story downstream está certificada como concluída sem seus critérios e dependências.

| ID | Status | Evidência / bloqueio concreto |
| --- | --- | --- |
| PI-01 | Parcial | Inventário focado registrado em `evidence/baseline.md`; baseline integral anterior à primeira alteração não existe. Nesta branch, a suite RSpec completa encerrou com falhas gerais (o total não foi recuperado da saída truncada) e o Jest completo foi interrompido após falhas fora do PI; consultar `evidence/test-results.md`. Licenças, volumes e GSC não foram verificados. |
| PI-02 | Parcial | A branch parte de `origin/main` em `5f15499`, ancestral do merge `530f4b6` da PR #269. `evidence/feature-reconciliation.md` registra as flags/gates encontrados: não há flag PI dedicada no código; `.env.example` não prova runtime; valores reais e aprovações de produção/staging não foram consultados. |
| PI-03 | Implementado; aceite parcial | Parser estrito, false/zero/null, chave desconhecida/ambígua e atomicidade do serviço/endpoint dashboard cobertos no conjunto RSpec PI atualizado (66 exemplos, 0 falhas). RED desta story não foi registrado; consultar `evidence/test-results.md`. |
| PI-04 | Bloqueado | Não existe decisão aprovada para chave de fabricante, modelo, variante/região, normalização ou colisão. Sem esses dados, deduplicação automática pode mesclar produtos distintos. |
| PI-05 | Bloqueado | Não existe aggregate de evidência por atributo nem regra aprovada de conflito/confiança/publicação. Requer G1/G2 e fontes licenciadas. |
| PI-06 | Parcial | `evidence/license-inventory.md` registra termos oficiais identificados para ETIM, ENERGY STAR, CEC e SAM. Dataset CEC com licença de redistribuição não confirmada, categoria ENERGY STAR não selecionada e nenhuma fixture foi importada; Legal/Data Steward ainda deve aprovar fontes e usos concretos. |
| PI-07 | Bloqueado | APIs/datasets ENERGY STAR e listas CEC foram localizados, mas falta escolher dataset/categoria compatível e confirmar licença para snapshot/redistribuição. SAM é software/modelo, não autorização de catálogo. Nenhum adapter ou dado foi importado. |
| PI-08 | Bloqueado | A licença do modelo ETIM foi identificada, mas faltam decisão de classe/campos, chave/variante do PI-04, evidência/confiança PI-05 e disponibilidade de idioma. Classificação ETIM não valida valores técnicos de produto. |
| PI-09 | Bloqueado | Snapshot/plan/apply/checkpoint/outbox de ingestão exigem o contrato de fonte e identidade de PI-04–08; não criar escrita de domínio sem hash/versionamento aprovado. |
| PI-10 | Bloqueado | Máquina de estados, papéis de curadoria e ações administrativas ainda não têm matriz de autorização aprovada. |
| PI-11 | Bloqueado | Não há decisão registrada para tipos de documento, licença, antivírus/scan, política SSRF ou autorização de download. |
| PI-12 | Bloqueado | Certificações exigem entidade certificada, território, validade e fonte oficial; nenhum mapping/fixture oficial foi aprovado. |
| PI-13 | Parcial | O serializador público inclui somente relações ativas/autorizadas ligadas a empresas ativas e mantém apenas ofertas ativas; dois request specs cobrem empresa/relação inativa ou não autorizada, fabricante, oferta inativa e preço desconhecido como `null`. O conjunto PI atualizado passou (66 exemplos, 0 falhas). A política de criação/gestão comercial ainda não foi coberta. |
| PI-14 | Parcial | `/api/v1/products` e `/filters` existem; REST segue page/offset e filtros não aplicam typed specs. O MCP `search_products` agora usa cursor assinado, mas facetas exigem PI-05/08/10 para não filtrar/publicar atributos sem evidência. |
| PI-15 | Parcial | Detalhe público consulta somente produto ativo e a aba “Especificações” exibe valores, preserva false/zero e mostra ausência; o branch inclui a base da PR #269 e aplica labels localizados no detalhe. Jest PI atualizado: 13 testes e `tsc --noEmit` passou. Faltam fonte/proveniência exibida, datasheets e validação de a11y/locale completa. |
| PI-16 | Parcial | Comparador agora exige 2–4 IDs distintos/positivos, retorna somente produtos ativos e separa atributos sem validação em `non_comparable`; a UI comunica ausência de condições/unidades comprovadas. RSpec focado: 4 exemplos novos e conjunto total 66/0; Jest PI: 13/0. O schema não registra condições de medição, então não existem dimensões que possam ser certificadas como comparáveis ainda. |
| PI-17 | Bloqueado | Não há grafo de compatibilidade ou regras dimensionais aprovadas por engenharia; inferir equivalência seria risco de recomendação incorreta. |
| PI-18 | Parcial | O detalhe lista relações autorizadas dos tipos distribuidor/revendedor/parceiro e suas ofertas ativas; a ação de favorito agora carrega status e persiste pela API autenticada existente (2 testes novos). O wizard possui chave de idempotência, mas Lead não tem `product_id` no schema e o vínculo/autorização server-side do RFQ não foi implementado. |
| PI-19 | Parcial | Produtos, marcas e avaliações existem, mas não foi confirmado vínculo de review aprovado a um produto nem uma relação de alternativa com critérios verificáveis. |
| PI-20 | Parcial | Inventário de emissores/aliases e contrato JSON Schema com fixture sintética passaram no conjunto RSpec PI atualizado (66 exemplos, 0 falhas); registry/aliases continuam propostos e aguardam Product/Privacy/Analytics. |
| PI-21 | Bloqueado | Ingestão atual requer `company_id` e associa dedupe a company; eventos de busca/mercado não podem inventar uma empresa. Falta escopo de evento, consentimento e política de anonimização para o novo intake. |
| PI-22 | Bloqueado | Mapeamento GA4/PostHog exige consentimento, nomes de eventos aprovados e decisão de analytics/privacy; não enviar eventos de produção nesta etapa. |
| PI-23 | Bloqueado | Agregação de intent existe em domínio genérico, mas faltam semântica, retenção, supressão e dashboard de produto aprovados; não calcular score/ranking com os pesos hipotéticos do pack. |
| PI-24 | Parcial | `Mcp::SearchProductsService` mantém `products` legado e acrescenta `items`, envelope versionado, cursor assinado, categoria ativa, limite 20/50, query até 200 chars e erros para argumentos não suportados. Os specs MCP passaram no conjunto RSpec PI atualizado (66 exemplos, 0 falhas). Market/locale/facetas, schema MCP oficial e fixtures SDK continuam pendentes de PI-05/08/25. |
| PI-25 | Parcial | Há registries MCP públicos e serviços existentes; a base atual inclui o catálogo técnico localizado da PR #269. Adapters MCP de documento/certificação e contratos SDK continuam bloqueados por PI-11/12/28. |
| PI-26 | Bloqueado | Insights privados precisam de escopo OAuth `product:insights`, entitlement e regras anti-reidentificação aprovadas. Nenhum contrato ou gate de ativação foi fornecido. |
| PI-27 | Bloqueado | Não há registry privado de PI aprovado nem definição de agregados/supressão para testes adversariais. |
| PI-28 | Bloqueado | Fixtures SDK, MCP UI resource e smoke dependem dos contratos finais de PI-25–27; sem endpoint/cliente aceito não há smoke válido. |
| PI-29 | Parcial | Há política de indexação de categorias; `evidence/seo-inventory.md` registra o estado da página de produto. Matriz de elegibilidade do catálogo, evidência e cohort ainda não foi aprovada. |
| PI-30 | Parcial | A metadata SSR omite descrição vazia e o JSON-LD server-side não afirma oferta, estoque, reviews da empresa ou specs sem fonte; Jest cobre metadata/canonical e JSON-LD do componente servidor. Ainda faltam política aprovada, URLs individuais de produto no sitemap/lastmod e testes hreflang; consultar `evidence/seo-inventory.md`. |
| PI-31 | Bloqueado | Cohort pSEO depende de qualidade/proveniência, medição GSC e política contra páginas de baixa qualidade; nenhum dado GSC foi consultado. |
| PI-32 | Parcial | A base atual contém a PR #269 e seu catálogo técnico localizado. Labels do detalhe do produto cobrem pt-BR/en/es/pt-PT/zh-CN; seguem pendentes reconciliação de locale/metadata, conteúdo validado por locale e a11y de ponta a ponta. |
| PI-33 | Parcial | Além do detalhe/comparador restritos a produtos ativos, request specs protegem relações/ofertas contra `authorized=false` e empresa inativa; o conjunto PI atualizado passou (66 exemplos, 0 falhas). Threat model completo, SAST/SCA específico e demais testes adversariais não foram concluídos. |
| PI-34 | Bloqueado | NFRs do pack são alvos propostos, sem carga/SLO medidos e sem staging aprovado. Não executar load/soak em produção. |
| PI-35 | Bloqueado | Staging, canário, smoke e aprovação operacional não foram autorizados nem executados. Nenhum deploy/flag foi realizado. |
| PI-36 | Bloqueado | A lista PostHog retornou somente “Default project” (ID `336078`), sem identificar o projeto Avalia Solar; nenhum evento/métrica foi consultado enquanto aguarda confirmação do projeto. GSC não foi acessado; sem dados aprovados não há análise de crescimento ou próxima onda baseada em métricas reais. |

## Contagem

- 0 stories certificadas como integralmente concluídas pelo DoD do pack.
- 17 stories parciais no total, incluindo PI-03 (implementação funcional e testes focados verdes, com aceite/metodologia TDD ainda parcial).
- 19 stories bloqueadas por decisões, dados, dependências ou gates acima.
- Portanto, a cobertura do inventário é 36/36, mas a conclusão de implementação é inferior a 100%.
