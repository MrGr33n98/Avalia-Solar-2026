# Matriz de readiness do MVP do catálogo (11/12/2026)

Base: `main` em `94aed39fd`, com o #405 mergeado. CI pós-merge `48779605691`: **success**. Os jobs
Backend Unit Tests, E2E Playwright, Code Quality & Security e SEO W0 passaram; Documentation Quality e
Ranking Performance Contract foram pulados pelo próprio filtro de paths.

Legenda:
- **Pronto**: verificado nesta data.
- **PR aberto**: implementado e testado, aguardando merge humano.
- **Bloqueio externo**: depende de decisão, recurso ou autorização fora do código.

| # | Item | Estado | Evidência | Bloqueio / responsável |
|---|---|---|---|---|
| 1 | CI pós-merge do #405 | **Pronto** | run 48779605691 com `completed/success`, sobre o head `94aed39f` | — |
| 2 | Compatibilidade Pipeline ↔ Release ↔ Ledger ↔ BulkEngine ↔ RecoveryEngine | **Pronto** | Na `main`, CLI com 336 passed (339 com o #407). RSpec do Mission Control, ledger, SEO, ops e visibilidade com 121 exemplos e 0 falhas; 161 exemplos e 0 falhas com o #406. Contratos detalhados na seção "Compatibilidade" | — |
| 3 | Manifesto de insumos e reprodutibilidade ponta a ponta | **PR aberto #407** | `manifest.inputs` guarda digests sem caminhos locais e `verify_plan_inputs` confere os insumos. Com os dados reais, a `main` e a branch geraram o mesmo `plan_sha256` (`7d162711…ad95`); duas gerações na branch produziram os 15 artefatos idênticos byte a byte | Merge do #407 |
| 4 | Deduplicação contra produtos existentes e concorrência | **PR aberto #407** (plano) / **Pronto** (ledger) | No plano: `existing_product_sku` e `existing_product_model_review` bloqueiam para revisão. No ledger: identidade por fonte com fingerprint, índice único em `products.sku`, `SKU_EXISTS_WITHOUT_IDENTITY`, advisory lock (`RUN_LOCKED`), `lock` de linha e uma nova tentativa em `RecordNotUnique` | O snapshot de produção tem 3 produtos e `complete: "não comprovado"`. Falta exportar o catálogo completo do ambiente-alvo, com paginação comprovada (operador) |
| 5 | MFA produtivo (TOTP) | **PR aberto #406** | `OperatorMfa` usa o TOTP do próprio admin, com senha e consumo único por janela. A migration reversível foi ensaiada up/down/up. Spec com 16 exemplos e 0 falhas; specs de OTP, 2FA e AdminUser com 213 exemplos e 0 falhas | Gerar as chaves `ACTIVE_RECORD_ENCRYPTION_*` no secret store e cadastrar o 2FA dos admins (infra e admins) |
| 6 | Segregação operador ↔ aprovador | **PR aberto #406** (BulkEngine) / **Pronto** (ledger) | BulkEngine: criador ≠ aprovador ≠ executor, papéis disjuntos e o worker reaplicando as regras. Ledger: `SEGREGATION_REQUIRED` | Definir duas pessoas reais (aprovador e operador) |
| 7 | Infraestrutura de staging | **Preparada**, não provisionada | Compose isolado, `staging.env.example` (com MFA e segregação no #406), doctor de host e de runtime, gate de endpoints sem fallback para produção e `ci-staging-guards` | **Decisão de infraestrutura:** VM dedicada (custo) ou VM atual com `free -m` ≥ 2 GB comprovado; DNS e TLS; secrets `STAGING_SSH_*`; variables `STAGING_*_URL`. Ver `infra/staging/README.md` e `STAGING-BLOQUEIO.md` |
| 8 | Reconciliação de marcas e categorias | **Proposta pronta**, decisão humana pendente | Categoria 78 (`paineis-solares`) com evidência no template. `brand_registration_proposal.json` traz 636 entidades, só com o nome declarado e status draft/pending. O relatório de recuperação aponta 175 conflitos de identidade classificados | Revisor humano preenche `brand_id`, `reviewer` e `evidence` em `decisions_*.TEMPLATE.json`. Nenhuma decisão é inventada |
| 9 | Piloto de 20 produtos | **Homologado localmente** | Release `staging_batch_01` com 20 itens no pacote. Em `evidence/pilot-local/`: aprovar → aplicar → status → auditoria → rollback com 18 arquivados e 2 bloqueados de propósito; a repetição foi no-op e o replay resultou em `already_applied`. Ledger spec cobre T03–T16 | Staging isolado (7), decisões (8), MFA e segregação ativos (5 e 6) e **autorização expressa** |
| 10 | Ingestão progressiva dos 7.732 drafts | **Preparada** | Release com 7.732 liberados e 8 retidos, `release_ready=true`, `blocking_gates=[]` e `sha256sum -c` OK em 11/12. Lotes `batch_NNN` de até 100 itens, disjuntos, cobrindo exatamente o release, sem os retidos; tudo em draft, sem preço e sem destaque | Depende do piloto (9) aprovado e de autorização por onda |

## Compatibilidade (item 2)

- **Pipeline → Release.** O release consome o plano por `load_plan`, que revalida os checksums do manifesto
  e o digest de cada item. O #407 só acrescenta chaves ao manifesto (`inputs`, `existing_catalog_check`),
  mantém o conjunto de 15 artefatos e não muda o `plan_sha256`.
- **Release → Ledger.** Os lotes do release viram decisões e plano, o plano passa pelo `ApproveRun` (que
  confere digest, ambiente e templates) e depois pelo `ApplyBatch`, com no máximo 100 itens, em
  transação por item.
- **Ledger ↔ BulkEngine.** São motores independentes: o ledger cria produtos do catálogo e o BulkEngine
  faz mutações tipadas. Ambos exigem segregação (#406 no BulkEngine) e falham fechado em produção sem
  autorização.
- **RecoveryEngine.** O rollback por snapshot do Mission Control continua usando o MFA local (dev/test).
  O rollback de ingestão é feito pelo ledger (`rollback --run-id`, em duas etapas, sem hard delete).
  Migrar o `apply_rollback!` para o `OperatorMfa` fica como próximo passo, porque o caminho crítico do
  piloto não depende dele.

## Ordem do caminho crítico

1. Merge do #406 e do #407 (humano).
2. Decisão de staging (item 7) e provisionamento autorizado.
3. Chaves de criptografia, dois admins com 2FA e IDs de papéis em staging.
4. Export completo do catálogo do ambiente-alvo, com `existing_catalog_check=complete`.
5. Decisões de marca para o lote piloto, regeneração do plano e do pacote, e novo release (RELEASE.md §3).
6. Piloto `staging_batch_01` em staging. Depois, as ondas `batch_NNN`, cada uma com autorização própria.
