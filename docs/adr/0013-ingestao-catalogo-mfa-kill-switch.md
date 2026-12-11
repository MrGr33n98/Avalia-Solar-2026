# ADR 0013: MFA TOTP e kill switch no ledger de ingestão do catálogo

- **Status:** aceito
- **Data:** 2026-12-11
- **Escopo:** `SolarPanelIngestion` (gateway da CLI, ApproveRun, ApplyBatch, RollbackRun) e os comandos
  `avalia products solar-panels approve|apply|resume|rollback`

## Contexto

A auditoria de autorização da Wave A comparou BulkEngine, RecoveryEngine, Ledger e CLI e encontrou duas
lacunas no ledger, que é o caminho do piloto de 20 produtos:

1. **O ator era só um e-mail declarado.** O gateway localiza o `AdminUser` pelo `actor_email`. Qualquer
   pessoa capaz de rodar o container do gateway podia agir em nome de outro admin. A segregação entre quem
   aprova e quem aplica (`SEGREGATION_REQUIRED`) existia, mas sem prova de identidade.
2. **Não havia kill switch.** Em produção, a única barreira era a autorização por digest
   (`CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN`).

## Decisão

1. **MFA nas ações que escrevem**: `approve`, `apply`/`resume` e `rollback --apply`.
   - O gateway exige senha e TOTP do próprio `AdminUser`, verificados pelo `OperatorMfa.verify_admin!`.
     É o mesmo verificador do Mission Control (ADR-0012): seed criptografada e consumo único por janela.
   - É obrigatório com `RAILS_ENV=production`, o que inclui staging. Fora dele, só com
     `CATALOG_INGESTION_MFA_REQUIRED=true`.
   - Códigos de recusa: `MFA_REQUIRED` (sem credenciais), `MFA_NOT_ENROLLED`, `MFA_FAILED` (código errado,
     código de outra pessoa ou replay) e `MFA_UNAVAILABLE`.
   - As credenciais são retiradas da requisição na entrada e nunca são registradas nem devolvidas.
   - Status, auditoria e plano de rollback são leituras e não exigem MFA.
2. **CLI.** Os comandos ganham a opção `--otp`, de 6 dígitos e validada antes de chamar o gateway.
   - A senha vem de `AVALIA_ADMIN_PASSWORD` ou de um prompt oculto em TTY, nunca de argumento de linha de
     comando.
   - O inventário de comandos não muda: 740 nós, idêntico ao da `main`.
3. **Kill switch `CATALOG_INGESTION_KILL_SWITCH=true`.**
   - Fica no domínio (ApproveRun e ApplyBatch), então vale também para chamadas diretas aos serviços.
   - Bloqueia aprovação e aplicação com `KILL_SWITCH_ACTIVE`.
   - O rollback continua permitido: ele só arquiva drafts próprios e inalterados, e é a remediação.
     Status e auditoria também continuam permitidos.

## Consequências

- Em staging, o piloto exige dois `AdminUser` reais e distintos, cada um com 2FA cadastrado, e as chaves
  `ACTIVE_RECORD_ENCRYPTION_*` do ambiente (ADR-0012).
- **Diferença intencional em relação ao Bulk Engine:** lá, o kill switch também bloqueia o rollback, porque
  o rollback do Bulk Engine pode restaurar valores arbitrários. Aqui ele só arquiva drafts da própria
  execução.
