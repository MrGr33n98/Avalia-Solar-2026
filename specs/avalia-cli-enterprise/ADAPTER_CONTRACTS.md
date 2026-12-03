# Contratos de Adapters Tipados (`MissionControl::TypedAdapters`)

## Arquitetura do Catálogo Fechado

Todos os adapters são registrados estaticamente em:
- `AB0-1-back/app/services/mission_control/adapters/catalog.rb`
- `AB0-1-back/app/services/mission_control/adapters/auxiliary_catalog.rb`

Descoberta em runtime:
- Backend: `GET /api/v1/admin/mission_control_adapters`
- CLI: `avalia mission adapters [--live] [--department <dept>]`

## Invariantes de Segurança
1. Nenhum campo, modelo ou método é resolvido dinamicamente via `constantize` ou `public_send` sobre entrada de usuário/agente.
2. Chaves desconhecidas, chaves duplicadas (`SafeJsonParser`) ou valores fora do schema fechado (`SchemaValidator`) resultam em `422 Unprocessable Entity`.
3. Toda operação possui `risk_tier` (`R2`, `R3`, `R4`) e `reversibility` (`transactional`, `compensatable`, `irreversible_external`) definidos exclusivamente no servidor.
4. As 17 operações legadas do piloto (`LEGACY_REGISTRY`) preservam exatamente o formato flat de 3 chaves e os mesmos digests SHA-256.
5. Operações `R4` exigem MFA e confirmação explícita (`confirm_r4: true` ou `MISSION_CONTROL_ALLOW_R4=true`).

