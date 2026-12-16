# 10 — State Machines (Discovery, Details, Comparator, Evidence)

## 1. Máquina de Estado — Descoberta (`search_products` / `get_product_facets`)
```text
idle -> loading (submit query/filter)
loading -> ready (products.length > 0)
loading -> empty (products.length == 0)
loading -> error (network / -32603) -> retry -> loading
loading -> unavailable (-32001 flag OFF / 503)
loading -> permission_denied (401/403 canary/OAuth)
ready -> loading (next_cursor / change filter -> reset cursor)
ready -> stale (now - data_as_of > TTL)
```

## 2. Máquina de Estado — Comparação Técnica (`compare_products`)
```text
unselected (< 2 IDs) -> ready_to_compare (2..4 IDs únicos)
ready_to_compare -> loading_compare
loading_compare -> error | not_found (draft/inexistente)
loading_compare -> partial_descriptive (conclusive_rows.empty && descriptive_rows.any)
loading_compare -> verified_conclusive (conclusive_rows.any)
* Qualquer transição mantém ranking_eligible = false.
```

## 3. Máquina de Estado — Evidência por Especificação
```text
unverified (sem ProductSpecificationEvidence)
  -> source_reported (evidência criada sem auditoria documental)
  -> verified (current_verified? == true, fingerprint SHA-256 íntegro, condição válida)
  -> conflicted (divergência documental registrada)
  -> revoked (revoked_at preenchido ou fingerprint divergente)
```
