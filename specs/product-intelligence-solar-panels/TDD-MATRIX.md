# TDD / Acceptance Matrix — Painéis A++
Status: planejado; nenhum resultado de teste novo é alegado. Cada task começa com teste RED ou evidência de contrato existente, implementação mínima GREEN e refactor. Suites históricas da Spec 028 não substituem a execução no head atual.

| Test ID | RF | Nível | Dado / quando / então |
|---|---|---|---|
| T01 | 01 | unit | faixa 450–475 Wp e coeficiente -0,29: precisão e sinal preservados; min>max rejeitado |
| T02 | 01 | unit/DB | multienum TOPCon + N-type em eixos distintos, mono+bifacial coexistem; duplicata/enum inválido rejeitado |
| T03 | 01 | unit | zero e false válidos; null não os substitui; unidades incompatíveis não convertidas silenciosamente |
| T04 | 02 | unit | dimensões 1800×1134×30 mm, temperatura 43±2, cabo mm² normalizados; raw preservado |
| T05 | 02/03 | unit | potência em faixa, tabela sem cabeçalho, fabricante ambíguo e conflito título/spec resultam em revisão/quarentena |
| T06 | 02/16 | integration | dry-run não escreve catálogo; lote aprovado repetido não duplica; transação falha sem publicação parcial indevida |
| T07 | 02/16 | integration | concorrência/retry após checkpoint, rollback respeita updates posteriores; fonte revogada invalida projeções |
| T08 | 03 | DB/contract | família sem SKU comprovado não cria variantes; supplier não substitui brand; external_id único por provider |
| T09 | 04 | request | overlap [450,475] vs [460,500] retorna; contains/contained_in só quando operador definido; limites inclusivos |
| T10 | 04 | request | OR no eixo, AND entre eixos, unknown 422, missing excluído; filtros antes da paginação incluindo match em página posterior |
| T11 | 04 | request | faceta exclui própria seleção, mantém outros filtros; counts iguais ao oracle; sort estável, missing no final |
| T12 | 04/13 | Jest/E2E | URL round-trip, back/forward, troca família, clear, SSR/hidratação; resposta atrasada não sobrescreve filtros novos |
| T13 | 13/17 | request | ids 2–4 distintos, ordem preservada, 1/5/repetidos inválidos, draft/inativo não publicado |
| T14 | 17 | unit/contract | mesma unidade + condição válida permite delta; condição ausente/incompatível/conflict/variante indefinida não permite; texto categórico conforme policy |
| T15 | 13/17 | Jest | acordeões fechados, expandir exibe valores descritivos; modo diferenças não inclui dados não comparáveis; loading/empty/error/retry |
| T16 | 05 | Jest/E2E | prioridade seleciona/reordena grupos, limpar restaura; nenhuma modificação no ranking ou no dataset |
| T17 | 06 | request/E2E | alternativas da família com motivo; sem estoque/compatibilidade inventada; substituição explícita e limite 4 |
| T18 | 07 | Jest | pontos garantidos 15/90% e 30/87,4% aparecem com fonte, sem extrapolação; tabela acessível |
| T19 | 08 | integration/E2E | URL aprovada abre viewer lazy; ausência/erro/revogação não quebra modal; URL não aprovada não aberta; download só se observável |
| T20 | 09 | request/security | visitante compartilha IDs sem PII; login preserva seleção; save retry dedup; usuário B não acessa A; inativo revalidado |
| T21 | 10 | request | fornecedores autorizados/ativos e região; sem resultado não inventa empresa; RFQ preserva produto/variante, consentimento e idempotência |
| T22 | 10/11 | contract | RFQ accepted somente após server success; erro/retry não duplica; WhatsApp não é venda |
| T23 | 11 | contract | envelope allowlist/versão, key de atributo canônico, sem PII, dedup; sem autorização não despacha sinal restrito; Ads separado |
| T24 | 12 | Jest | locales ativos, fallback, plurais, números, unidades e strings longas; traduções não alteram valores |
| T25 | 13 | E2E/a11y | 320/375/390/430/768/1024/1280/1440; 2 produtos legíveis, 3–4 scroll local, sticky, safe area e zero overflow global |
| T26 | 13 | E2E/a11y | keyboard/focus trap/return, ESC, leitor de tela, reduced motion, contraste, touch; fechar preserva seleção |
| T27 | 15 | E2E | Ads acima do título, disclosure, carousel; sem inventário/erro não bloqueia; impression visível e clique não altera critérios |
| T28 | 14 | performance | dataset sintético autorizado 50k; workload registrado, p95 listagem 500ms/facetas 700ms/compare 400ms; cache frio/quente |
| T29 | 14 | E2E/perf | Web Vitals p75 quando disponíveis; lab por dispositivo/rede como baseline, não confundir com campo; sem regressão de bundle/CLS |
| T30 | 14/16 | CI/staging | flags off preservam legado; combinações válidas em staging; rollback de build/flags/lote; sem alteração de reviews/ranking/ads |
| T31 | 01/02 | contract | EUR/Wp preserva moeda/unidade e não vira oferta local BRL; preço/estoque não confirmado permanece indisponível |
| T32 | 04/14 | load | facetas sob concorrência, limites query, cardinalidade e EXPLAIN registrados; sem N+1 crítico |
| T33 | 11/16 | privacy | revogação consent/retention e acesso administrativo; logs e exports minimizados; sem PII em compartilhamento |

## Suites e evidências
Rails RSpec: models, normalization, filter/facet, compare, ingest/rollback, policy, RFQ, API request e event contract. Jest: codec, filter renderer, panel, chart, viewer, save/share, supplier sheet, tracking e i18n. Playwright: jornadas J01–J07, mobile/desktop, browser history, visual snapshots (sem dados reais), a11y. Executar scripts canônicos do repo após verificar package.json/workflows. Não executar testes de carga em produção.
Cada execução registra commit, ambiente, fixture/licença, comando, exit code, casos/falhas, screenshot/traces, latência e comparação com baseline. Gate: suites relevantes e CI requeridos verdes, sem mascarar falhas; exceções precisam de aprovação explícita. Testes não executados = pendente, nunca “passou”.
