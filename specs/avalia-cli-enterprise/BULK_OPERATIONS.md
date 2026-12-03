# Bulk Operations Engine (`MissionControl::BulkEngine`)

Fluxo completo implementado:
`IMPORT (CSV/JSON) -> VALIDATION (SchemaValidator) -> DEDUPLICATION -> DRY-RUN (diff_preview) -> PERSISTENT BATCH PLAN (batch_digest SHA-256) -> HUMAN APPROVAL (+MFA) -> QUEUED/CHUNKED EXECUTION (BulkBatchWorker) -> ITEM-LEVEL RECEIPTS & SNAPSHOTS -> DLQ ON FAILURE -> RECONCILIATION -> REPORT`

- Limites: até 10.000 linhas e 10MB por lote; `chunk_size` configurável (1..500).
- Idempotência por item via `idempotency_key` único por lote (`idx_mc_bulk_items_idempotency`).
- Controle de ciclo de vida: `pause`, `resume`, `cancel`, `retry-failed` sem duplicar itens já concluídos.
- CLI: `avalia bulk validate|preview|approve|execute|status|pause|resume|cancel|report|retry-failed`.

