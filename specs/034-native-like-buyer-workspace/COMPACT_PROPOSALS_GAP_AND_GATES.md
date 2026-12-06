# Extensão da Spec 034 — propostas compactas PWA/Web

## Decisão
Reusar a Spec 034 (native-like), a Spec 017 (Astryx) e os tokens existentes da experiência de propostas. A Spec 023 já está reservada para busca/produtos; não criar outro design system. Astryx é referência de composição neste fluxo legado React 18.2 / Next 14.2.35, não uma nova dependência de runtime. Não modificar contratos de API, autorização, rotas, feature flags ou dados.

## Inventário e gaps confirmados (leitura estática)
| Componente | Antes | Mudança desta branch | Aceite |
|---|---|---|---|
| ProjectJourneyStepper | 5 cartões com altura mínima 58–64 px e quebra anywhere | Rail conectado com 44 px mínimos, rótulos curtos sem quebra, nome acessível completo | 5 etapas; no máximo 1 atual; scroll local se necessário |
| ProposalStatusSummary | 64/72 px mínimos | 52/56 px mínimos; gap menor | 3 colunas e filtro funcional |
| MarketplaceProposalsWorkspace | gaps de 12–16 px; aviso prolixo | espaços menores, aviso conciso, tabs desktop 36 px e mobile 44 px, busca mobile 16 px e nome acessível | CTAs de projeto ≥44 px; sem overflow da página |
| ProposalCompactCard | padding 12/16 px, logo 40/44 px | padding 10/12 px, logo 36/40 px, espaçamento menor; métricas podem quebrar em vez de truncar | preservar valores e todas as ações |
| BuyerProposalsDensity | gap de cards fixo 12 px | token existente de 8 px | manter container queries |

## Plano de validação
- Jest: ProjectJourneyStepper.spec.tsx e ProposalStatusSummary.test.tsx.
- Playwright: proposals-real-journey.spec.ts; 320, 375, 390, 430, 768, 1024, 1440, 1920 px; verificar labels, geometria, navegação e alvos de toque. Dados reais de conta sintética; cenários sem fixtures são inconclusivos para cards/stepper.
- Typecheck, lint, build e CI obrigatórios. Capturar screenshots antes/depois com a mesma conta, dados e viewport. Não aprovar por inspeção estática.
- Medir LCP ≤2,5 s, INP ≤200 ms, CLS ≤0,1 e meta de Lighthouse ≥95, sem atribuir resultados antes de medir. Comparar bundle da rota com baseline e avaliar redução de altura (meta 25–40%, não resultado).
- Validar iOS Safari/PWA standalone, desktop, teclado, leitor de tela e zoom. Testar idiomas e textos longos. Não alterar a navegação global antes de inventariar os consumidores.

## MCPs para o ambiente de desenvolvimento
Astryx (documentação), shadcn (registry), Playwright (E2E), Chrome DevTools (performance), Figma e 21st.dev (opcionais para protótipos). Consultar a configuração e versões do cliente local antes de registrar MCP; usar versões fixadas/revisadas e autenticação por variável de ambiente, nunca segredos no Git. O conector GitHub não instala ferramentas na máquina do operador. Não adicionar pacotes ao frontend só pela estética.

## Roadmap residual / gates
| Wave | Status desta entrega |
|---|---|
| 0 — inventário | Parcial: componentes do fluxo de propostas, não todas as rotas |
| 1 — fundamentos | Reuso de tokens locais; registry global e auditoria cross-app pendentes |
| 2 — componentes | Stepper, KPI, filtros, card e header contextual do fluxo |
| 3 — PWA | Propostas implementadas nesta branch; shell global, categorias e Brand Pages pendentes |
| 4 — Web | Mesmo fluxo responsivo; demais rotas pendentes |
| 5 — Dashboard/CRM | Pendente; seguir Specs 017/022/032 |
| 6 — performance | Sem medições executadas; baseline e orçamento pendentes |
| 7 — qualidade | Testes ajustados no código; resultados de CI e homologação pendentes |

Rollback: reverter a PR inteira (sem migrations ou mudanças de API). Não fazer merge/deploy sem gates verdes.
