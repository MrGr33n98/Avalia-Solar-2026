# Spec 032 — Avalia Solar Intelligence UI SDK
Status: PROPOSTA / documentação, não implementação. Data: 2026-11-30.
Base auditada de referência: c9db0ca8a20b7a92a35a7d91d97bd742e2e545be. Revalidar main no início da execução.
Objetivo: transformar os 12 protótipos de inteligência B2B e decisão de compra em superfícies MCP Apps reais, acessíveis, premium compactas e reutilizáveis. A identidade empresarial (avatar com logo oficial) é obrigatória quando houver empresa identificada.
## Leitura obrigatória
1. [PRD](PRD.md) — escopo, dados, componentes, negócio e aceite.
2. [UI/UX specification](UI_UX_SPEC.md) — geometria, tipografia, composição, comportamento e estados.
3. [Tasklist](TASKS.md) — ondas, dependências, evidências e gates.
4. [Master prompt](PROMPT_MASTER.md) — instruções para Antigravity/Claude Code.
5. [Component contracts](COMPONENT_CONTRACTS.md) — contratos de dados e ações por widget.
## Integração
Specs existentes 018 (MCP UI), 020 (evidências), 021 (registry), 026 (storefront). Specs 029/030/031 são propostas discutidas; não pressupor que existam no repositório. Reutilizar packages/mcp-ui, packages/ui-registry e Rails MCP; não criar segundo registry. Docs existentes: docs/mcp/UI-CATALOG-ROADMAP.md e specs/021-agent-native-ui-registry/IMPLEMENTATION_STATUS.md.
## Limites
Nenhum dado demo publicado como real. Nenhuma posição comprada ou patrocinada. Sem venda de leads. Nenhuma alteração runtime, deploy, merge ou flag autorizada por este pacote. O primeiro passo do agente é discovery read-only e plano verificável. Implementação incremental após aprovação de escopo.
