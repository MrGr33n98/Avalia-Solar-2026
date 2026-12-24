# Release definitivo — catálogo de painéis V1.1

Montado por `avalia products solar-panels release-package` (R0: lê os insumos, copia e deriva; nunca
importa, nunca sobrescreve um diretório existente). O pacote fica fora do Git; o Git guarda o gerador e
este documento.

## Conteúdo

| Pasta | Conteúdo | Origem |
| --- | --- | --- |
| `products/` | `release_products.jsonl` (itens do plano imutável, verbatim), `release_products.csv`, `held_items.csv` | plano v2 ∩ `ready_items` do pacote v2 |
| `variants/` | variantes liberadas (`sid:NNNwp`, sku `{sku}-{W}W`) | idem |
| `families/` | `family_records.csv` (famílias preservadas e expandidas) | pacote v2 |
| `specifications/` | uma linha por especificação (`source_id`, chave, valor) | plano v2 |
| `brands/` | ondas 1–4 e onda 5 de curadoria, com proveniência | curadorias |
| `evidence/` | evidência de variantes, inventário de datasheets, saídas do piloto local | extração / piloto |
| `urls-seo/` | prévia das URLs e metadados (ADR-10) | `seo-preview` |
| `reports/plan/` | conflitos de identidade, divergências de potência, reconciliação de marcas, validação, qualidade, manifesto do plano | plano v2 |
| `reports/recovery/` | classificação do catálogo bloqueado (RECUPERACAO.md) | `recovery-report` |
| `package/` | revisão, quarentena, inventário de marcas, resumo e somas do pacote | pacote v2 |
| `import/` | todos os lotes (`staging_batch_01` + `batch_NNN`), `batches.json`, templates de decisão, proposta de marcas | pacote v2 |
| `pilots/plan/` | plano usado no ensaio local de idempotência e rollback | plano piloto local |
| `docs/` | ADR, RUNBOOK, PACOTE-INGESTAO, RELEASE | repositório |
| `MANIFEST.json` / `SHA256SUMS` | contagens, gates, origem de cada arquivo e hash de tudo | gerado |

## Gates registrados no manifesto

`release_ready=true` exige todos estes:
- SKU e `source_id` únicos;
- identidade semântica única: duplicidades vão para `held_items.csv` e nunca são escolhidas automaticamente;
- 100% draft, sem preço e sem destaque;
- proveniência (`row_sha256` + `dataset_sha256`) em 100% dos itens;
- `import_authorized=false` no plano;
- lote piloto contido no release.

Unicidade de URL: a canônica inclui o ID (ADR-10). O manifesto também mede a unicidade sem ID, só para informação.

## Importação (ordem obrigatória)

1. Satisfazer os gates do RUNBOOK §7: CI, migration ensaiada, templates no alvo, decisões de marca e
   categoria, direitos de datasheet, staging isolado (`staging doctor` verde) e autorização expressa.
2. Conferir o pacote: `sha256sum -c SHA256SUMS` e `release_ready=true` no MANIFEST.
3. Preencher a partir dos templates de `import/` as decisões de marca e de categoria. Elas mudam o digest
   do plano, por isso exigem regenerar o plano e o pacote, e então gerar um novo release.
4. Executar o piloto `staging_batch_01` (20 itens) em staging: `approve` (aprovador), `apply` (operador
   diferente do aprovador), `status`, `audit` e o rollback em duas etapas (RUNBOOK §3–5).
5. Executar os lotes progressivos `batch_NNN` (no máximo 100 cada), sempre como draft. A publicação é
   uma etapa editorial separada e nunca automática.

## Estratégia de rollback

- **Por execução** (`rollback --run-id`): em duas etapas, plano e depois `--apply`. Arquiva apenas os
  drafts criados pela execução que continuam inalterados e sem dependentes. Não há hard delete.
  Repetir não tem efeito.
- **Homologado no piloto local** (`evidence/pilot-local/`):
  - 18 itens arquivados; 2 bloqueados de propósito (`NOT_DRAFT`, `MODIFIED_EXTERNALLY`);
  - status `rollback_partial`;
  - a repetição foi no-op;
  - o replay com o mesmo plano resultou em `already_applied`, sem duplicar.
- **Itens bloqueados:** ficam como `rollback_blocked` para decisão editorial. Nunca são apagados à força.
- **Desastre:** restaurar o backup tirado antes da migration (RUNBOOK §7.2). Não é feito nenhum rollback
  de schema com dados do catálogo presentes sem backup verificado.
