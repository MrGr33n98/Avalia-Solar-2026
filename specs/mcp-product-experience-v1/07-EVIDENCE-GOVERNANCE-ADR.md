# 07 — ADR: Evidence Governance (`source_reported` vs `verified`)

- **Status:** Aceito e implementado na W1.
- **Contexto:** Em produção (`e3837a596`), existem `71.582` especificações técnicas e `41.475` registros em `product_specification_evidences`, todos com `verification_status = 'source_reported'` e `0` em `'verified'`. A política `ProductSpecifications::ComparisonEvidencePolicy` bloqueia comparações conclusivas sem evidência `verified` vigente.

## Decisão
1. **Preservar `ComparisonEvidencePolicy` intacta:** nenhuma evidência `source_reported` é promovida automaticamente para `verified`.
2. **Separar exibição descritiva de comparação conclusiva:**
   - `conclusive_rows`: populada apenas por `ProductComparisonService#comparisons` (`comparison_eligible = true`, exigindo `current_verified?`, unidade idêntica ao `SpecTemplate` e condição de medição compatível em `POLICIES`).
   - `descriptive_rows`: exibe valores `source_reported`, `verified`, `conflicted`, `revoked`, `missing` ou `not_applicable` preservando `original_unit`, `normalized_unit`, `measurement_condition`, proveniência e `ranking_eligible: false`.
3. **Proibições absolutas:**
   - Nunca gerar ranking técnico ou destacar "vencedor/melhor produto" com base em dados `source_reported`.
   - Nunca converter grandezas incompatíveis (ex.: `Wp` vs `kWh`, `W` vs `V`).
   - Nunca omitir `limitations` explicando quando a comparação é estritamente descritiva ou entre famílias heterogêneas.

## Consequência
O visitante e o assistente de IA conseguem comparar especificações declaradas de equipamentos (ex.: painéis **550W** vs **585W** ou inversores **ZK FD600**) imediatamente sem falsos selos de auditoria, mantendo o selo de comparação conclusiva reservado à validação documental real.
