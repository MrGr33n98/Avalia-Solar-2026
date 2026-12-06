# PRD — Enterprise Ultra Pro Glass
## Problema e hipótese
A visão geral começa com atribuição detalhada, os KPIs ficam ocultos abaixo de lg, o menu e a footerbar competem por espaço, e recomendações se repetem. Hipótese: hierarquia executiva e navegação adaptativa reduzem rolagem e tempo até ação sem reduzir capacidade.
## Usuários e tarefas
Administrador empresarial: acompanhar desempenho, responder avaliações, gerir equipe e plano. Operador comercial: atender, gerir leads/propostas. Operador de marca: editar catálogo, publicar ativos, coletar avaliações. Permissões existentes determinam ações reais; não pressupor que todo usuário pode executar tudo.
## Escopo
EnterpriseDashboard no /dashboard e seus 29 destinos operacionais registrados, inclusive subfluxos existentes. PWA mobile, tablet, desktop e estados de sistema. CRM Sales, system_admin, reviewer, marketplace público e MCP UI são superfícies distintas: não alterar automaticamente. Reusar primitives quando compatíveis após auditoria própria.
## Gap confirmado / hipótese
| ID | Evidência | Intervenção | P |
|---|---|---|---|
| G01 | OverviewTab: AttributionOverview antes do header | Header, KPIs, ações, oportunidades antes de detalhe | P0 |
| G02 | AttributionOverview: isExpanded=true | Resumo compacto, detalhe fechado no primeiro acesso, preferência por empresa | P0 |
| G03 | OverviewTab: hidden lg:grid; quick access alternativo | KPI registry responsivo; reputação não substitui métricas | P0 |
| G04 | MobileBottomNavigation: 4 itens + Mais, truncate | Até 4 posições, sem truncamento; Início/Leads/Mensagens/Mais | P0 |
| G05 | Sidebar: três grupos inicialmente abertos, expansão cumulativa | Um grupo aberto no mobile, grupo ativo restaurado | P0 |
| G06 | Toolbar: duas instâncias CommandMenu; sm:hidden vs md:block | Um controlador, gatilhos responsivos exclusivos e guard-aware | P0 |
| G07 | Dica, reputação, próximas ações e saúde | Action Center deduplicado por actionId, não por texto | P1 |
| G08 | Overview: slice por quantidade de linhas | Intervalo civil explícito, série ordenada/validada | P0 |
| G09 | Campanhas sem período no queryKey | Confirmar contrato; alinhar ou mostrar escopo independente | P0 |
| G10 | Atribuição enabled=Boolean(companyId), antes de guard | Consulta condicionada ao acesso resolvido | P0 |
| G11 | number(value || 0), conversão sem visitas=0 | Estados distintos, sem zeros inventados | P0 |
| G12 | Fontes rastreadas vs atribuição | Diferenciar universo UTM e aquisição; não fundir métricas diferentes | P0 |
| G13 | Header em duas linhas mobile e controles grandes | Header único; QR contextual e acessível | P1 |
| G14 | Sidebar com rodapé de conta/upsell grande | Conta e plano compactos; scroll único; logout acessível | P1 |
| G15 | Cards, gráficos, skeletons e padding variável | Density tokens e primitives compartilhadas | P1 |
| G16 | Sobreposição visual em screenshots | Safe area centralizada; medir último elemento, teclado e overlays | P0 |
| G17 | Aliases e workspaces reutilizados | Registry canônico; não apagar IDs/rotas legados | P0 |
| G18 | Custo de requests, cache e gráficos | Medir baseline; lazy load quando útil, sem duplicar fetch | P1 |
## Requisitos
R01: os 29 destinos e seus subfluxos permanecem acessíveis para cada role/plano elegível; teste paridade antes/depois.
R02: nenhuma alteração de semântica de negócio, autorização, gating, billing, tracking ou dados sem contrato e review específicos.
R03: overview com quatro KPIs essenciais (visualizações do perfil, CTAs, leads, conversão) e tempo de resposta preservado em linha adicional; nenhum dado inventado; rótulos de escopo explícitos.
R04: ação principal por seção, ações secundárias em menu contextual; QR, exportação, revisão, publicação, checkout e integrações não podem desaparecer.
R05: quatro destinos de footer quando elegíveis, no máximo quatro quando ocultos por regra de acesso; todos destinos remanescentes no diretório. Sem preencher vagas com controles fictícios.
R06: navegação por URL, histórico, deep link, restauração de contexto, scroll e retorno de drawer; sem reintroduzir montagem simultânea de abas.
R07: PWA, Safari, Android, tablet, desktop, dark mode, teclado, zoom, idiomas suportados e reduced motion.
R08: isolamento de tenant e preservação de rascunhos; trocar empresa aborta/ignora resposta antiga e exige confirmação se formulário sujo.
R09: estados de carregamento, erro parcial, vazio, offline, stale, bloqueado e não autorizado distintos.
R10: meta de redução de 35–50% da altura do conteúdo inicial comparável; não esconder conteúdo obrigatório, medir com mesmas fixtures; performance e a11y conforme 07.
## Não objetivos
Reescrever backend, substituir UI framework, alterar planos, remover dados, modificar algoritmos de scoring, criar novo produto ou publicar mock como dados reais. Mudanças de API só mediante contrato versionado separado.
## Métricas de produto
Tempo até primeira ação útil, scroll até KPIs, sucesso de tarefas, taxa de retorno, uso de busca, erro de navegação, cliques redundantes, qualidade de leads e satisfação; baseline e segmentação por dispositivo/plano. Não prometer aumento de conversão sem experimento.
