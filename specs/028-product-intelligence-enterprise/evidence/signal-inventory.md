# PI-20 — inventário de sinais e aliases

## Escopo e status

Leitura somente do código local no HEAD `dbd5c862a5a4f6a6be1f6dfbdd7849163ec8e9f4`. A matriz distingue evento observado de alias proposto. Ela não aprova coleta, score, envio a PostHog/GA4, nem atribuição a empresa. O catálogo do pack declara `proposed_alias_mapping_requires_audit`; os pesos são hipotéticos e não foram usados.

## Sinais existentes observados

| Evento do envelope proposto | Observação no código local | Alias candidato do pack | Estado |
| --- | --- | --- | --- |
| `product_viewed` | `useProductTracking` emite `track('product_viewed')` uma vez por montagem. Em seguida envia `product_view` a `sendIntentSignal` somente quando existe `company_id` real; `product_id` vai em metadata. | `product_view` | Alias provável, mas fronteira de atribuição/consentimento precisa de revisão. |
| `product_compared` | Hook genérico `useComparisonIntent` emite `comparison_usage`; não foi encontrado uso desse hook nas rotas/componentes `/products` consultados. O emissor observado `CompanyCompareToggle` é de comparação de empresas. | `comparison_usage` | Não mapear como fato de comparação de produto até haver comparação real de modelos e fixture aprovada. |
| `datasheet_downloaded` | `buyer-intent.ts` tem sinal `document_download` para material; não foi encontrado evento de entrega de datasheet de produto nos componentes de produto consultados. | `document_download` | Não mapear clique; pack exige entrega autorizada pelo servidor. |
| `product_specs_expanded` | A página de produto emite `product_tab_changed`; a aba `specifications` não chama um sinal de intent específico. | Novo | Sem alias equivalente aprovado. |
| `compatibility_checked` | A página emite `compatibility_chip_clicked`; o payload registra clique e label, não resultado de regra de compatibilidade. | Novo | Não converter clique em verificação ou alegação de compatibilidade. |
| `alternative_product_viewed` | A página emite `related_product_clicked` ao clicar em item relacionado; isso não prova que a alternativa foi exibida/visualizada. | `alternatives_view` (contexto produto) | Sem equivalência de trigger demonstrada. |
| `distributor_searched` | Não foi encontrado sinal de busca de distribuidores nas rotas/componentes de produto consultados. | Novo | Sem emissor identificado. |
| `product_quote_requested` | `useProductTracking` emite `cta_clicked`; não é confirmação de RFQ persistida. Há `quote_submission` em outros fluxos de intent. | `quote_submission` | Não mapear CTA para solicitação persistida. |
| `certification_viewed` | Não foi encontrado emissor de visualização de certificação nas superfícies de produto consultadas. | Novo | Sem emissor identificado. |
| `product_favorited` | `FavoriteButton` espera sucesso da API e então emite `favorite_added`; o payload contém `favoritable_type/id`. Desfavoritar emite evento distinto `favorite_removed`. | Novo | Candidato apenas para `favoritable_type == Product`; ainda requer registry aprovado. |

## Artefato de contrato

- Schema de teste: `AB0-1-back/spec/support/contracts/product_intelligence/event-envelope.v1.proposed.schema.json`.
- Fixture sintética: `AB0-1-back/spec/fixtures/product_intelligence/event-envelope.v1.synthetic.json`.
- Teste: `AB0-1-back/spec/contracts/product_intelligence_event_envelope_spec.rb`.
- O schema tem o mesmo conjunto de campos/event names propostos pelo pack e não acrescenta identificador de pessoa. A validação comprova forma, enumerações, limites e rejeição de propriedades extras; não prova autorização, consentimento, idempotência, tenant real ou operação de ingestão.

## Pendências de PI-20

Product, Privacy e Analytics devem aprovar registry e aliases, evento por ação, escopo company/market, origem e comportamento de repetição. Só então o status pode avançar para concluído. PI-21 continua bloqueada: este artefato não cria endpoint, persistência nem envio de evento.
