# Spec 029 + Spec 030 — Avalia Solar Enterprise Operating & Growth CLI (`v0.14.0`)

**Status:** Implementado e Validado (`cli-anything-avalia` v0.14.0 — **486 comandos em 64 grupos de domínio**)  
**Branch:** `feat/spec-028-avalia-cli-anything`  
**Arquitetura:** Modular (`tools/avalia-cli/cli_anything/avalia/modules/`), zero-boot PostgreSQL/Redis/SSH, Plan/Apply (`--dry-run` padrão, `--apply --reason` obrigatório em mutações `R2`/`R3`), zero segredos hardcoded.

---

## Matriz Consolidada dos 11 Pilares Enterprise + 18 Subdomínios de Growth

| Pilar | Módulo | Grupos CLI | Capacidades Principais |
|---|---|---|---|
| **01. Governance & Agentic Control Plane** | `modules/governance.py` | `tools`, `auth`, `context`, `policy`, `plan`, `audit` | Tool Registry dinâmico (`list`, `search`, `describe` JSON Schema, `coverage` vs 334 tabelas reais), identidade do operador, isolamento multi-tenant, matriz RBAC `R0..R3`, simulação Plan/Apply e trilha `versions` + `domain_events`. |
| **02. Agentic CRM Enterprise** | `modules/crm_enterprise.py` | `crm` (29 cmds) | `accounts`, `contacts`, `opportunities`, `pipelines`, `qualification`, `tasks`, `activities`, `notes`, `inbox`, `intelligence`, `quotes`, `products`, `imports`, `reports`, `custom-fields`, `tags`, `permissions`. |
| **03. CRM Omnichannel, Email & WAHA** | `modules/crm_enterprise.py` | `crm email`, `crm campaigns/audiences/consent/whatsapp`, `waha` (10 cmds) | `email accounts/threads/sequences/templates/ses`, `waha doctor/sessions/messages/chats/outbox/webhooks/onboarding/reviews/analytics/security`. |
| **04. Marketplace & ActiveAdmin Enterprise** | `modules/marketplace_pim.py` | `company`, `category`, `brands`, `services`, `storefront` | `company documents/service-areas/onboarding/verification/members/enrich/import`, `category redirects/wizard`, `brands list/audit`, `services list`, `storefront projects/assets/materials/lead-forms`. |
| **05. Industrial PIM** | `modules/marketplace_pim.py` | `products` (46 cmds), `catalog` (41 cmds) | `specifications`, `spec-templates`, `quality`, `pricing`, `distributors`, `lifecycle`, `import`, `bulk`, `export` + toda suíte de Media/DAM (Waves 11–14). |
| **06. Reviews, Coleta QR/NFC, Trust & Ranking** | `modules/reviews_reputation.py` | `reviews` (18 cmds), `trust`, `ranking` | `reviews list/moderation/fraud/criteria/forms/invitations/voice`, `reviews collection qr/nfc/nfc-provision/nfc-assign/nfc-redirect/nfc-fulfillment/links/campaigns/analytics/entitlements/security`, `trust explain/leaderboard`, `ranking audit/snapshots`. |
| **07. Billing, Proposals & Marketplace Projects** | `modules/billing_proposals.py` | `billing`, `leads`, `proposals`, `projects` | `billing subscriptions/stripe/entitlements/recovery/revenue`, `leads distribution`, `proposals list/versions/items/analytics`, `projects list/milestones`. |
| **08. Analytics, Buyer Intent & Demand Activation** | `modules/analytics_intent.py` | `analytics`, `intent`, `demand` | `analytics tracking/attribution/reconciliation/ga4/posthog`, `intent scores/explain/activities/history`, `demand segments/providers/sync-jobs/audit`. |
| **09. Growth Enterprise System (Spec 030)** | `modules/growth_enterprise.py` | `growth` (42 cmds em 18 subdomínios) | Executivos (`north-star`, `daily-briefing`, `weekly-review`, `health`, `funnel`, `bottlenecks`, `opportunities`, `alerts`), `acquisition`, `seo`, `aeo`, `marketplace`, `plg`, `companies`, `cro`, `revenue`, `retention`, `referral`, `partners`, `content`, `paid`, `tracking`, `reputation`, `experiments` (ICE, RICE, Sample Size, Z-Test A/B), `loops`, `autopilot`. |
| **10. Identity, Privacy (LGPD), Chat, Social & Community** | `modules/identity_community.py` | `users`, `privacy`, `notifications`, `messaging`, `chat`, `reviewer`, `social`, `groups`, `moderation` | Identidade e OAuth, conformidade LGPD (`consent_logs`), notificações, SLA P2P, sessões de chat IA, perfis/publicações de reviewers, distribuição social, grupos e Trust & Safety. |
| **11. DevOps, Workflows, Cron, Jobs & MCP** | `modules/devops_automation.py` | `ops`, `workflow`, `cron`, `jobs`, `mcp` | `ops containers/database/logs/backups/webhooks`, `workflow list`, `cron list`, `jobs queues` (Redis direto zero-boot), `mcp approvals/credentials`. |

---

## Como Descobrir e Inspecionar Qualquer Comando via Agente

```bash
avalia --json tools coverage
avalia --json tools search growth
avalia --json tools describe growth.experiments.evaluate
```
