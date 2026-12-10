# Mission Control — Governança de produção do Bulk Operations Engine

Auditoria e correções de 2026-12-10 (Wave 9). Nenhuma flag foi habilitada em produção.

## Gaps encontrados (estado da `main` antes desta mudança)

| # | Gap | Evidência | Correção |
| --- | --- | --- | --- |
| 1 | `execute` sem flag própria: bastava `TASKS`+`PLANS` para mutar | controller `require_enabled!` | flags por estágio (`READ`, `PREVIEW`, `APPROVAL`, `EXECUTION`, `ROLLBACK`), todas `false` por padrão |
| 2 | Respostas diziam `execution_enabled: false` mesmo executando | controller | campo reflete o estado real + `governance` com o snapshot das flags |
| 3 | MFA só com `MISSION_CONTROL_LOCAL_APPLY_ENABLED=true` | `approve!` | MFA obrigatório em produção para qualquer tier e, fora dela, para R3/R4 |
| 4 | Fallback `AdminUser.first` na execução e no retry da DLQ | `process_batch!`, `RecoveryEngine.retry_dead_letter!` | operador explícito (`MISSION_CONTROL_OPERATOR_USER_ID`/`_ADMIN_ID`); ausente = bloqueio |
| 5 | Qualquer admin aprovava/executava | `approve!`/`execute!` | só o usuário operador declarado |
| 6 | Worker não reautorizava (ator, status, flags) | `BulkBatchWorker` | reautoriza tudo no `perform`; recusa auditada (`bulk.worker_refused`) |
| 7 | Sem kill switch | — | `MISSION_CONTROL_KILL_SWITCH=true` bloqueia mutações e pausa o lote entre itens |
| 8 | Aprovação sem validade | — | TTL (`MISSION_CONTROL_APPROVAL_TTL_MINUTES`, padrão 60); expirada exige nova aprovação com MFA |
| 9 | Execução concorrente do mesmo lote | `update!(status: 'running')` sem lock | `claim!` com `with_lock`; item com `lock!` e recheck de `pending` |
| 10 | `retry_failed!` em qualquer status | — | só `completed_with_errors`/`paused` |
| 11 | `cancel!` cancelava lote em execução | — | `running` não é cancelável (pausar primeiro) |
| 12 | Sem rollback de lote (status `rolled_back` nunca usado) | — | `rollback!` por snapshots, com MFA, flag própria e proteções abaixo |
| 13 | Sem recibo agregado | — | `receipts_digest` determinístico por item + conjunto |
| 14 | Reconciliação só contava status | `reconcile!` | `reconciliation.verified/missing` confere que cada alvo existe |
| 15 | Auditoria só em preview/approve | — | eventos de enqueue, execute_start/finish, pause, resume, cancel, retry, rollback, kill switch |

## Rollback de lote

Em ordem reversa, por item `succeeded`, a partir do `MissionControlSnapshot`:

- **criação** (`before_state` vazio): apaga o registro **somente** se não tiver dependentes (`has_many`/`has_one`)
  — evita, por exemplo, o `dependent: :nullify` de `Brand#products` desvincular produtos;
- **alteração**: restaura só os campos que o lote mudou, nunca `id/created_at/updated_at` nem valor `[REDACTED]`;
- **stale**: registro alterado depois do lote não é tocado;
- resultado por item em `report.rollback` (`compensated`, `stale`, `has_dependents`, `missing`, `redacted_field`);
  o lote só vira `rolled_back` quando todos os itens foram compensados.

## Bloqueio deliberado em produção

O único verificador de MFA disponível (`LocalOperatorMfa`) funciona apenas em development/test. Como o MFA
passa a ser obrigatório em produção, **aprovação e rollback em produção falham fechado** (`MFA_FAILED`) até
existir um provedor de MFA de produção aprovado. Isso é intencional: nenhuma ingestão produtiva via BulkEngine
pode ocorrer sem essa decisão.

## Habilitação (staging primeiro)

1. Definir `MISSION_CONTROL_OPERATOR_USER_ID` e `MISSION_CONTROL_OPERATOR_ADMIN_ID` para pessoas reais.
2. Ligar `READ` e `PREVIEW`; revisar o preview.
3. Ligar `APPROVAL`; aprovar com MFA dentro do TTL.
4. Ligar `EXECUTION`; executar; conferir `receipts_digest` e `reconciliation`.
5. Ligar `ROLLBACK` apenas para o ensaio de rollback.
6. Desligar tudo ao final; `KILL_SWITCH=true` a qualquer momento interrompe.
