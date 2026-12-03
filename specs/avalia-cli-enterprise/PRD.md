# PRD — Avalia Solar CLI Enterprise A+++

## 1. Visão do Produto
Centralizar a administração operacional do Avalia Solar por meio de uma plataforma Agent-Native segura (`avalia mission open`), unificando CLI, TUI interativa, Kanban persistente, orquestração de agentes, workflows DAG, scheduler cron, Bulk Engine, Media Engine, auditoria e recuperação com compensação.

## 2. North Star
- Comando operacional central: `avalia mission open`
- Reutilização dos serviços nativos de domínio do backend Rails (`ReviewDecisionService`, `Reviews::WorkflowService`, `CompanyClaims::DecideRequest`, `Billing::AdminSubscriptionService`, `CategoryEditorial::PublishRevision`, `LocalizedContent::Workflow`, `ChatLead#change_status!`, `Moderation`).
- Nenhuma divergência de regras de negócio entre ActiveAdmin e CLI.

## 3. Fora de Escopo (Política de Segurança)
- Execução arbitrária de SQL ou shell remoto por agentes.
- Desativação de controles de segurança, RBAC ou MFA.
- Fabricação ou adulteração de avaliações, notas, relatos ou sinais de Buyer Intent.
- Aprovação automática de operações financeiras ou publicação sem revisão humana.
- Bypass de entitlements e planos comerciais.

