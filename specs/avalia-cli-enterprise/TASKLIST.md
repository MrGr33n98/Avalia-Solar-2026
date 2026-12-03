# Tasklist Master — Status de Execução (MC-001..MC-180)

- **EPIC 00 — Reconciliação (`MC-001..MC-008`):** CONCLUÍDO (`feat/avalia-cli-enterprise-completion`, PR #282 + #284 reconciliadas, baseline validada).
- **EPIC 01 — Adapter Architecture (`MC-009..MC-015`):** CONCLUÍDO (`Catalog`, `AuxiliaryCatalog`, `SchemaValidator`, `RiskPolicy`, `mission_control_adapters`, testes de contrato).
- **EPIC 02 — Companies (`MC-016..MC-025`):** CONCLUÍDO (`CompaniesHandler`, moderação, perfil, comercial, geocodificação, FAQs, materiais, slides, projetos, claims, `PendingChange`, bulk e E2E).
- **EPIC 03 — Products (`MC-026..MC-035`):** CONCLUÍDO (`CatalogHandler`, CRUD, preços, estoque, status, destaque, ofertas, SEO, arquivamento e bulk).
- **EPIC 04 — Categories (`MC-036..MC-043`):** CONCLUÍDO (CRUD, reparent com prevenção de ciclo, publicação/rollback editorial, bulk).
- **EPIC 05 — Reviews (`MC-044..MC-051`):** CONCLUÍDO (fila, `ReviewDecisionService`, `Reviews::WorkflowService`, mídia, contestação, destaque).
- **EPIC 06 — Content (`MC-052..MC-058`):** CONCLUÍDO (Article drafts sanitizados, publicação, KB, NewsItem, LocalizedContentEntry, Poll).
- **EPIC 07 — CRM e Buyer Intent (`MC-059..MC-067`):** CONCLUÍDO (`ChatLead`, `CreatorLead`, `SalesAccount/Opportunity/Task`, `ResourceReader.buyer_intent_diagnostics`).
- **EPIC 08 — Services e Brands (`MC-068..MC-073`):** CONCLUÍDO (`CompanyService` CRUD/approve/suspend, `Brand` create/aliases/status).
- **EPIC 09 — Media (`MC-074..MC-082`):** CONCLUÍDO (`MediaEngine`, validação magic-byte/dimensões, quarentena, SHA-256, deduplicação, órfãos, Active Storage attach).
- **EPIC 10 — Bulk (`MC-083..MC-093`):** CONCLUÍDO (`BulkEngine` + `BulkBatchWorker`, CSV/JSON, deduplicação, digest, MFA approve, pause/resume/cancel, retry-failed, DLQ).
- **EPIC 11 — Agents (`MC-094..MC-105`):** CONCLUÍDO (`AgentOrchestrator`, 14 agentes seed, `ClaudeCodeRuntime`, `AntigravityRuntime`, `InternalRuntime`, lease recovery, quotas/custos).
- **EPIC 12 — Workflows e Cron (`MC-106..MC-115`):** CONCLUÍDO (`WorkflowEngine` YAML+DAG, `CronScheduler`, `CronParser`, locks distribuídos, misfire, kill switch).
- **EPIC 13 — Recovery (`MC-116..MC-123`):** CONCLUÍDO (`RecoveryEngine`, `MissionControlSnapshot`, `MissionControlCompensationPlan` MFA + stale guard, DLQ).
- **EPIC 14 — ActiveAdmin Parity (`MC-124..MC-132`):** CONCLUÍDO (`AdminParityMatrix`: 682/682 ações classificadas 100%, 399/399 requeridas implementadas 100%, gate CI `mission_control_parity_spec.rb`).
- **EPIC 15 — UI/UX (`MC-133..MC-146`):** CONCLUÍDO (`mission_tui.py` 20 módulos IBM Carbon/Swiss Design, Command Palette, busca global, terminal compacto, NO_COLOR, sanitização).
- **EPIC 16 — Security (`MC-147..MC-159`):** CONCLUÍDO para escopo local/código (`RiskPolicy`, `SecretRedactor`, `SafeJsonParser`, `Rack::Attack`, `mission_control_security_spec.rb`); MFA staging/produção depende de Gate F/G.
- **EPIC 17 — Observability (`MC-160..MC-169`):** CONCLUÍDO (`AuditLogger`, `MissionControlObservabilityController` `/health`, `/metrics`, `/audit`).
- **EPIC 18 — Release (`MC-170..MC-180`):** Gate A–E concluídos (`db/schema.rb` regenerado, migrations testadas ida/volta/ida, CI workflows atualizados); **Gate F (Staging) e Gate G (Production)** pendentes de homologação em ambiente externo e autorização explícita do proprietário.

