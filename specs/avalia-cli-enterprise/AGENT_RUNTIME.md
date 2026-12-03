# Agent Orchestration & Runtime Adapters

## Agent Registry (`MissionControlAgent`)
14 agentes iniciais seedados via `MissionControl::AgentOrchestrator.seed_defaults!`:
`jev-curator`, `company-agent`, `product-agent`, `category-agent`, `review-agent`, `seo-agent`, `content-agent`, `crm-agent`, `buyer-intent-agent`, `media-agent`, `quality-agent`, `security-agent`, `sre-agent`, `workflow-agent`.

Controles no servidor: `status` (`active|paused|revoked`), `max_concurrency`, `budget_cents`, `spent_cents`, `daily_quota`, `used_quota`, `last_heartbeat_at`, recuperação de leases expirados (`recover_expired_leases!`).

## Runtimes (`tools/avalia-cli/cli_anything/avalia/runtimes/`)
- **Claude Code (`ClaudeCodeRuntime`):** integra com binário verificado (`claude 2.1.334`) via `claude -p --output-format json --allowedTools Read,Grep,Glob` usando `sanitized_env()` (sem tokens de operador, senhas, chaves DB, MFA ou billing).
- **Antigravity (`AntigravityRuntime`):** descoberta real verificou que `/usr/local/bin/antigravity` é um launcher Electron sem flag headless de execução; implementa `AntigravityRuntime` gerando Context Pack isolado e sem segredos para handoff manual via `avalia mission agent-submit`.
- **Internal (`InternalRuntime`):** executor determinístico para auditorias e geração de propostas.

