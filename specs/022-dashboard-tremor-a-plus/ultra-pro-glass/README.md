# Avalia Solar Enterprise Ultra Pro Glass — V2
Status: proposta técnica para implementação incremental. Nenhuma mudança de runtime nesta entrega. Extensão da Spec 022, não um segundo design system.
## Objetivo
Consolidar apresentação, navegação e comportamento do Dashboard empresarial em PWA, tablet e Web App desktop, com densidade premium e descoberta progressiva sem perder dados, destinos, ações, regras de plano, permissões, URLs ou contexto de empresa.
## Documentos
- 01-PRD-GAP.md — diagnóstico, escopo, requisitos de produto e prioridades.
- 02-FOUNDATIONS.md — tokens, Glass, geometria, responsividade e acessibilidade.
- 03-NAVIGATION-AND-JOURNEYS.md — 29 destinos, shell, menus, comportamento e fluxos.
- 04-COMPONENT-CONTRACTS.md — registry de componentes, padrões de telas e estados.
- 05-DATA-AND-PERFORMANCE.md — contratos de leitura, semântica, segurança e otimização.
- 06-TASKLIST.md — waves, dependências, critérios de conclusão e rollback.
- 07-QUALITY-GATES.md — testes e evidências obrigatórias.
## Princípios
1. Uma fonte de verdade por dado, destino e ação; múltiplos atalhos apenas quando úteis e documentados.
2. Resumo primeiro, detalhe sob demanda, sem esconder funcionalidades por conveniência estética.
3. Glass somente no chrome de navegação/overlays; conteúdo opaco e legível.
4. Não confundir ausência, zero, erro, bloqueio e não aplicabilidade.
5. Preservar Next/React, feature guards e runtime existentes; nenhuma migração de biblioteca por estética.
6. Reutilizar Spec 022, tokens dashboard-* e componentes; Astryx como referência visual, não dependência obrigatória.
## Baseline
Fontes: config/navigation.ts, EnterpriseSidebar, MobileBottomNavigation, DashboardToolbar, OverviewTab, AttributionOverview, useDashboardTabState, DashboardTabPanels, inventário da Spec 022. Inspeção estática de main; medidas de runtime, auditoria de cada subfluxo, planos e dispositivos ainda precisam ser coletadas. Mock não é fonte de dados comerciais.
