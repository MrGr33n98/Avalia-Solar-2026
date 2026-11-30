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
## Identidade institucional obrigatória — adendo v0.2
Todos os 12 widgets MI01–MI12 exibem `ASWidgetBrandHeader` no topo: logo oficial do Avalia Solar + texto visível **Avalia Solar** + nome do módulo. Abaixo, `ASCompanyAvatar` identifica cada empresa; `ASEvidenceFooter` atribui fonte, metodologia e atualização. Header único por superfície, discreto, sem duplicar a chrome do host ou simular endosso OpenAI. Ver contrato UI/UX e [blueprints dos 12 widgets](WIDGET_VISUAL_BLUEPRINTS.md).
## Expansão v0.3 — Company Dashboard Agentic SDK
O escopo estratégico agora incorpora [COMPANY_DASHBOARD_PRD.md](COMPANY_DASHBOARD_PRD.md) e [COMPANY_DASHBOARD_BLUEPRINTS.md](COMPANY_DASHBOARD_BLUEPRINTS.md): 29 abas/entradas (uma condicional), 8 grupos, 89 componentes candidatos + CompanyCopilot = 90 candidatos nominais adicionais, antes de deduplicação. Os 12 MI originais são preservados. Primeira entrega privada: 13 blueprints prioritários + Copilot, conforme disponibilidade de dados e autorização; demais componentes integram backlog obrigatório, não autorização de implementação imediata. ASWidgetBrandHeader, avatar e footer obrigatórios em todas as superfícies. Ler os dois anexos antes de executar PROMPT_MASTER.md.
## Integração
Specs existentes 018 (MCP UI), 020 (evidências), 021 (registry), 026 (storefront). Specs 029/030/031 são propostas discutidas; não pressupor que existam no repositório. Reutilizar packages/mcp-ui, packages/ui-registry e Rails MCP; não criar segundo registry. Docs existentes: docs/mcp/UI-CATALOG-ROADMAP.md e specs/021-agent-native-ui-registry/IMPLEMENTATION_STATUS.md.
## Limites
Nenhum dado demo publicado como real. Nenhuma posição comprada ou patrocinada. Sem venda de leads. Nenhuma alteração runtime, deploy, merge ou flag autorizada por este pacote. O primeiro passo do agente é discovery read-only e plano verificável. Implementação incremental após aprovação de escopo.

## v0.4 — Redesign global Premium Compact UI v2
Leitura obrigatória: [PREMIUM_COMPACT_UI_V2.md](PREMIUM_COMPACT_UI_V2.md), [ENTERPRISE_INTELLIGENCE_PRD.md](ENTERPRISE_INTELLIGENCE_PRD.md) e [UI_V2_COVERAGE_MATRIX.md](UI_V2_COVERAGE_MATRIX.md). Escopo nominal: 152 candidatos (12 MI + 90 CD + 50 EI), 35 blueprints prioritários contando variantes/reuso, 74 tasks. O padrão é transversal a componentes existentes e futuros. Corrigir quebra de números e desalinhamento de colunas com gates G16–G19. Nenhum runtime alterado; discovery e aprovação obrigatórios.

## v0.5 — Seleção Public Commerce
[PUBLIC_COMMERCE_PRD.md](PUBLIC_COMMERCE_PRD.md) formaliza somente os sete widgets públicos selecionados (1, 2, 4, 5, 6, 7, 10). Total bruto atualizado: 159 ocorrências, 42 blueprints contando variantes/reuso, 84 tasks e 23 gates. O analisador de orçamento usa sessão privada autorizada, não upload público irrestrito. Os demais 53 candidatos públicos não foram incluídos. Aplicar UI v2, dedup e discovery antes de implementar.
