# DDD, schema e contratos propostos
Status: Proposed. Decisões de storage, fontes, variantes, consentimento e RFQ exigem ADR antes de implementação. Não aplicar migrations por este documento.

## Context map
Catalog (Product, Brand, Category) é dono da identidade; Technical Data (SpecTemplate, ProductSpecification) é dono de valores; Evidence/Ingestion resolve fontes e conflitos; Discovery & Comparison são consultas sobre catálogo; Commercial (CompanyProduct/ProductOffer/RFQ existente) é dono da relação comercial; Identity/Privacy governa acesso; Buyer Intent/Analytics consome eventos autorizados; Ads mantém entrega separada. Modular monolith Rails; Next.js renderer compartilhado. Não criar microserviços/PIM paralelos.

## Ubiquitous language / invariantes
Family = conjunto de modelos com specs compartilhadas; Variant = SKU/modelo comprovado; reported company não é fabricante automaticamente; Source = origem identificada e autorizada; Evidence = documento/trecho/revisão/condição; Range = intervalo fechado tipado, não lista de SKUs; Multienum = conjunto sem repetição de códigos canônicos; Comparable = mesma semântica e condição quando requerida; Descriptive = exibir sem conclusão. Product permanece aggregate root; upsert por identidade aprovada; uma spec efetiva por template/variante/condição conforme ADR; conflitos ficam registrados, não sobrescritos silenciosamente. Comparação é projeção, não novo aggregate a cada click; shortlist privada candidata a entidade owner-scoped.

## Schema lógico (não DDL aprovado)
| Entidade | Campos e constraints candidatos |
|---|---|
| SpecTemplate existente | product_type/key unique, type, unit, enum_values, group, order, filter operators, comparison_policy, schema_version |
| ProductSpecification existente | product_id/template_id; value_number/string/boolean/json existentes; range min/max tipados ou JSON validado com projeção indexável; multienum validado; condição; referência de evidência |
| ExternalProductReference | provider/external_id unique, product ou family/variant resolvido, reported identity, source revision |
| SpecificationEvidence | source/doc/revision/locator/raw_value, normalized value/unit/condition, observed_at, verified_at, status, rights reference; histórico e conflito |
| ProductFamily/Variant (candidatos) | brand + family/model identity; SKU comprovado, relação opcional, shared specs com precedência explícita; sem materializar variantes fictícias |
| ImportBatch/ImportItem | manifest/hash, source approval, schema version, idempotency key, status, error codes, checkpoint, before/after audit |
| SavedComparison (candidato) | owner_id, ordered product IDs, canonical fingerprint, timestamps; unique owner/fingerprint, delete owner scoped |
| RFQ existente ou extensão | request ID, company_id, products/variant IDs, consent reference, source surface; preservar relação Lead existente |
Índices: avaliar (template_id,value_number), intervalos PostgreSQL/range ou min/max, multienum GIN ou join; medir EXPLAIN e writes antes de escolher. Reusar unique atual; eventual dimensão de condição exige revisão de constraint/migração reversível. Não usar float para decimal técnico.

## Taxonomia e normalização
Separar cell_type, cell_architecture (multienum), substrate_type, bifacial, form_factor. Preservar aliases legado com versionamento. potência/eficiência em range; tolerância +/- separada; dimensões H/W/D; temperatura e tolerância; STC/NMOT/NOCT somente documentados; warranty milestones [{year,retained_power_pct}], sem interpolar. Degradation rate mantém raw e semântica desconhecida até prova. EUR/Wp não é BRL nem oferta local. Chaves numéricas sem cabeçalho vão à quarentena. Campos não informados são null/ausentes, não zero. Normalizar texto/unidade com precisão decimal e guardar raw. Resolver divergência título versus campo sem inferir SKU.

## Pipeline
manifesto aprovado → raw imutável → validate → identity → normalize → evidence/rights → quarantine/review → dry-run report → authorized transactional upsert/checkpoint → publish/projection/invalidate. Retry com chave por batch/item e hash; concorrência protegida por constraint/lock; rollback não sobrescreve atualização posterior. Revogação invalida dados/asset e caches. Estado: received→validated→quarantined/ready→approved→applied→published; failed/rolled_back/revoked auditados.

## API evolutiva (nomes novos candidatos)
GET /api/v1/products?product_type=solar.painel&specs[potencia_wp][min]=450&specs[potencia_wp][max]=600 (contrato escalar existente).
Extensão proposta: specs[power_range_wp][overlaps][min/max]; specs[cell_architectures][in][]; AND entre eixos, OR entre opções do eixo. Definir contains/contained_in separadamente. Rejeitar desconhecido/inválido 422; flag off preservar comportamento existente; nunca filtrar apenas página. Missing não satisfaz filtro explícito.
GET /api/v1/products/filters: mesmas condições comerciais/técnicas, contexto exclui própria faceta, opções {value,count}, range {min,max}, available_count, total; preservar shape legado via versão/capability. Sort por valor compatível e tie-break id; missing por último. Abort/race e back-forward testados; SSR usa mesmo codec.
GET /api/v1/products/compare?ids[]=1&ids[]=2: 2–4 distintos, ativos, ordem original. Evolução aditiva: schema_version, groups, row.status/reason, values (product_id,value,unit,condition,evidence_status), delta apenas validado. Manter comparisons/non_comparable para clientes legados. Comparação de texto/garantia não exige STC quando política semântica não requer; não remover fallback conditions_unverified sem política aprovada.
GET /api/v1/products/:id/alternatives (candidato): limit cap, contexto de família/mercado/priority, reason_codes e evidência; não recomendar incompatibilidade elétrica.
GET /api/v1/products/:id/documents (candidato): public approved metadata + URL segura; não fazer proxy arbitrário.
Saved comparisons: preferir endpoints de coleção existentes; senão GET/POST/DELETE /api/v1/me/product_comparisons, owner scope e dedup. Share URL /products/compare?ids=1,2 (público, sem PII), revalida ativos.
Suppliers: reutilizar relação pública autorizada existente, região explícita. RFQ: evoluir endpoint atual após auditoria; idempotency key, product_ids/variant_ids, company_id, consent/context; server confirma accepted + request_id. Nunca usar company_id inventado.

## Frontend e Ads
Renderer único modal/página: identidade, toolbar, accordions, row/evidence, warranty milestones, alternatives/priority, datasheet viewer lazy, save/share, supplier sheet. Filter renderer por template, chips, contextual counts e URL codec único. Reusar Dialog, ProductCard, BannerSlot/Container, compare_page_top; validar route/targeting/analytics e mobile creative. Não criar infraestrutura Ads nova; sem anúncio não bloqueia. Todos os labels no i18n canônico.

## Eventos e autoridade
Reconciliar envelope Spec 028 e registry antes de publicar nomes novos. Campos mínimos: event_id, event_name/version, occurred_at, product_ids (2–4 quando compare), category/family, normalized_attribute_key/group, surface, market/locale, consent context e correlation ID opaco quando permitido. Sem PII, raw query sensível ou identidade enviada a fornecedor sem autorização. Client: abertura, seleção, filtros, prioridade, expansão, fonte, alternatives, supplier discovery. Server: save confirmado, RFQ aceito, download se efetivamente observável, conversão só mediante autoridade definida. Dedup por event_id; aliases versionados; retry não duplica. Ads stream separado. Não inferir intenção alta por um clique; não expor perfil individual sem base e autorização. PostHog/GA4/Buyer Intent usam registry existente e política de consentimento/retenção. Logs sem dados de contato.

## Rollout
Flags atuais: NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1, NEXT_PUBLIC_SOLAR_PANEL_FILTER_V2, PRODUCT_FILTER_ENGINE_V2_ENABLED. Validar combinação no staging; flags frontend são build-time conforme Next. Gates independentes para ingestão, evidência, RFQ e eventos se necessários, registrar sem ativar. Rollback por flags/build anterior e reversão de lote auditada; schema expansivo compatível antes de migração destrutiva. ADRs: identidade, ranges/multienum, evidence/rights, comparability, filter semantics, saved/share, RFQ, event/privacy, Ads, performance.