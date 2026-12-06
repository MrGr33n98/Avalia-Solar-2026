# Plano e gates

## Fases

1. **Descoberta (G0):** fechar inventário de modelos, APIs, flags, PRs, fontes, dados, testes e baseline reproduzível.
2. **Design (G1/G2):** aprovação de identidade, licenças, lineage, conflitos, estados e contratos antes de alterações de domínio que dependam dessas decisões.
3. **PIM e ingestão (G3):** somente fontes aprovadas; plano idempotente, dry-run, outbox, retry/DLQ e rollback testados.
4. **Contratos e superfícies (G4/G6):** API, web, MCP público/privado e SEO com autorização, compatibilidade e contratos testados.
5. **Eventos e segurança (G5):** consentimento, minimização, retenção, deduplicação e autoridade server-side aprovados.
6. **Operação e release (G7/G8):** carga, restore, SLO, staging smoke e aprovação; produção continua fora do escopo desta branch.

## Estado observado

| Gate | Estado | Evidência / pendência |
| --- | --- | --- |
| G0 inventário | Parcial | Inventário focado em catálogo, rotas, intent e MCP; baseline completa foi executada depois da mudança e falhou em 19 exemplos. Fontes/licenças e volumes não foram auditados. |
| G1 licença/identidade | Bloqueado | Não há fonte e termos aprovados nem decisão de identidade/variante documentada. |
| G2 schema/lineage | Bloqueado | ProductSpecification não registra fonte, revisão, data de verificação ou conflito por atributo; requer design aprovado. |
| G3 idempotência/recovery | Parcial | PI-03 tem transação/rollback; ingestão, checkpoint, retry, DLQ e replay não implementados nem testados. |
| G4 API/UI/SEO | Parcial | Endpoints e páginas existentes foram identificados, mas filtros técnicos, gates por evidência, compatibilidade e elegibilidade SEO não foram aceitos. |
| G5 eventos/privacidade | Bloqueado | Existem sinais genéricos, mas falta contrato Product Intelligence e decisão de consentimento/retention/legal. |
| G6 MCP auth/contracts | Parcial | `search_products` existe no registry público legado; filtros técnicos, contratos do pack e insights privados não foram implementados. |
| G7 carga/SLO/restore | Bloqueado | SLOs do pack são propostas, sem baseline ou autorização de staging/carga. |
| G8 release approval | Bloqueado | Não há aprovação de staging/release; nenhum deploy ou feature flag foi executado. |

## Próximo passo habilitador

Obter aprovação de design para identidade/lineage e confirmação documentada dos direitos de uso das fontes candidatas. Em paralelo, reconciliar a branch com `main` atual em revisão controlada; esta branch foi criada a partir do checkout local para preservar trabalho concorrente e não contém o merge de PR #269.
