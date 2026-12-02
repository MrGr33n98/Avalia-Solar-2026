# Modelo de Segurança (`MissionControl::RiskPolicy` & RBAC)

- **Default-deny:** nenhuma operação fora de `Adapters::Catalog::OPERATIONS` pode ser planejada ou executada.
- **Flags default-off:** `MISSION_CONTROL_TASKS_ENABLED`, `MISSION_CONTROL_AGENTS_ENABLED`, `MISSION_CONTROL_REVIEWS_ENABLED`, `MISSION_CONTROL_PLANS_ENABLED`, `MISSION_CONTROL_LOCAL_APPLY_ENABLED`, `MISSION_CONTROL_DIAGNOSTICS_ENABLED`.
- **Separação de Identidades:**
  - Tokens de agente (`mc_agent_<64hex>`) acessam apenas `/api/v1/mission_control/agent/*` (brief, claim, heartbeat, submit) e são explicitamente rejeitados nos endpoints `/api/v1/admin/*` e na CLI administrativa.
  - Operador administrativo exige JWT válido + `User#admin?` + `MISSION_CONTROL_OPERATOR_USER_ID` + `MISSION_CONTROL_OPERATOR_ADMIN_ID` + senha `AdminUser` + TOTP sem replay (`LocalOperatorMfa`).
- **Política de Risco Centralizada (`RiskPolicy`):** `R0`, `R1`, `R2`, `R3` (MFA), `R4` (MFA + confirmação explícita `confirm_r4`), `BLOCKED`.
- **Redação:** `SecretRedactor` remove credenciais de `ResourceReader`, `MissionControlSnapshot`, `MissionControlAuditLog` e respostas da CLI.

