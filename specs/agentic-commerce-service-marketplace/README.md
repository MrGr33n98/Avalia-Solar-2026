# Avalia Solar Agentic Commerce — documentação de backlog
Data: 2026-12-04 | Status: PROPOSTA / NÃO IMPLEMENTADO | Base auditada: main @ 0f6dd92fbe51d9a7d3d0cda530c9f8d8720d9ef6

Objetivo: viabilizar descoberta, solicitação, negociação, escolha, contratação, pagamento (quando legalmente e tecnicamente habilitado) e acompanhamento de soluções de energia por agentes, sem converter o Avalia Solar em vendedor de leads. O backend Rails continua fonte de verdade. Marketplace de serviços sob orçamento não equivale a checkout de varejo.

## Índice normativo
- [01 — Auditoria AS-IS e gaps](01_AUDIT_GAPS.md)
- [02 — PRD e requisitos](02_PRD_REQUIREMENTS.md)
- [03 — Jornadas e estados](03_USER_JOURNEYS.md)
- [04 — Arquitetura, DDD e schema](04_ARCHITECTURE_SCHEMA.md)
- [05 — Contrato REST e eventos](05_API_CONTRACT.md)
- [06 — MCP, SDK, protocolos e canais](06_AGENT_PROTOCOLS.md)
- [07 — Design system e frontend](07_DESIGN_SYSTEM.md)
- [08 — Segurança, pagamentos e jurídico](08_SECURITY_PAYMENTS.md)
- [09 — Infra, operações, observabilidade](09_INFRA_OPERATIONS.md)
- [10 — Backlog, dependências e critérios](10_TASKLIST.md)
- [11 — Testes e gates](11_TEST_RELEASE.md)
- [12 — Fontes e decisões](12_SOURCES_ADR.md)
- [13 — Schemas e exemplos de contrato](13_SCHEMA_EXAMPLES.md)
- [14 — Rastreabilidade e execução por agentes](14_TRACEABILITY_EXECUTION.md)

## Ordem de implantação
F0 auditoria e contenção financeira → F1 orçamento autenticado com aprovação → F2 propostas/negociação/seleção → F3 contrato e assinatura → F4 pagamento regulado → F5 adaptadores comerciais aprovados. Descoberta pública continua independente. Nenhum flag, rota, migration, segredo, serviço ou produção alterado por esta branch. Nenhum aceite de fornecedor, PSP ou host presumido.

