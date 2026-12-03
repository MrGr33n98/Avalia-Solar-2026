# Spec 032 v0.4 — Enterprise Intelligence extension / UI v2
Proposta documental. Acrescenta os 50 candidatos da conversa, incluindo os nove layouts selecionados para redesign. Total bruto 152 ocorrências (12 MI + 90 CD + 50 EI), antes de aliases, componentes compartilhados e dedup. Não representa 152 widgets independentes, novas tools ou lacunas confirmadas. ExecutiveBusinessReview é variante mensal/trimestral da família AnnualBusinessReview; SubscriptionValueReport já existe no catálogo CD e deve ser reutilizado. A lista de 50 é backlog de produto, não autorização de execução.
## Catálogo
| ID | Domínio | Componente candidato | P inicial | Família de layout | Contrato mínimo / guardrail |
|---|---|---|---|---|---|
| EI01 | Customer Success | `CustomerHealthQuadrant` | P0 | matrix | Adoção, jornada, saúde e renovação da própria conta; critérios explicados, sem previsão garantida. |
| EI02 | Customer Success | `RenewalReadiness` | P0 | scorecard | Adoção, jornada, saúde e renovação da própria conta; critérios explicados, sem previsão garantida. |
| EI03 | Customer Success | `SuccessPlanBuilder` | P0 | action-plan | Adoção, jornada, saúde e renovação da própria conta; critérios explicados, sem previsão garantida. |
| EI04 | Customer Success | `TimeToValueTracker` | P0 | timeline | Adoção, jornada, saúde e renovação da própria conta; critérios explicados, sem previsão garantida. |
| EI05 | Customer Success | `FeatureAdoptionMatrix` | P0 | heatmap | Adoção, jornada, saúde e renovação da própria conta; critérios explicados, sem previsão garantida. |
| EI06 | Competitive Intelligence | `CompetitorGapIntelligence` | P0 | comparison | Fontes públicas observáveis, coortes comparáveis, hipótese distinguida de fato; sem PII concorrente. |
| EI07 | Competitive Intelligence | `CompetitiveSWOT` | P0 | swot | Fontes públicas observáveis, coortes comparáveis, hipótese distinguida de fato; sem PII concorrente. |
| EI08 | Competitive Intelligence | `CompetitorMovementTracker` | P0 | timeline | Fontes públicas observáveis, coortes comparáveis, hipótese distinguida de fato; sem PII concorrente. |
| EI09 | Competitive Intelligence | `CompetitiveThreatRadar` | P0 | radar | Fontes públicas observáveis, coortes comparáveis, hipótese distinguida de fato; sem PII concorrente. |
| EI10 | Competitive Intelligence | `BrandDifferentiationMatrix` | P0 | matrix | Fontes públicas observáveis, coortes comparáveis, hipótese distinguida de fato; sem PII concorrente. |
| EI11 | Growth | `GrowthOpportunityPrioritizer` | P0 | matrix | Impacto/esforço e premissas explícitos, experimentos com controle; sem execução automática. |
| EI12 | Growth | `GrowthExperimentTracker` | P0 | timeline | Impacto/esforço e premissas explícitos, experimentos com controle; sem execução automática. |
| EI13 | Growth | `GrowthLoopEfficiency` | P0 | funnel | Impacto/esforço e premissas explícitos, experimentos com controle; sem execução automática. |
| EI14 | Growth | `GrowthForecast` | P0 | trend | Impacto/esforço e premissas explícitos, experimentos com controle; sem execução automática. |
| EI15 | Growth | `ActionImpactSimulator` | P0 | simulator | Impacto/esforço e premissas explícitos, experimentos com controle; sem execução automática. |
| EI16 | Revenue | `RevenueOpportunitySimulator` | P0 | simulator | Dados comerciais próprios, estágios reais e motivos registrados; cenários não são garantias. |
| EI17 | Revenue | `LostOpportunityIntelligence` | P1 | bars | Dados comerciais próprios, estágios reais e motivos registrados; cenários não são garantias. |
| EI18 | Revenue | `RevenueLeakageMap` | P0 | funnel | Dados comerciais próprios, estágios reais e motivos registrados; cenários não são garantias. |
| EI19 | Revenue | `SalesVelocity` | P0 | scorecard | Dados comerciais próprios, estágios reais e motivos registrados; cenários não são garantias. |
| EI20 | Revenue | `RevenueForecast` | P0 | trend | Dados comerciais próprios, estágios reais e motivos registrados; cenários não são garantias. |
| EI21 | Products | `ProductBCGMatrix` | P1 | matrix | SKU e classes equivalentes, preço e datasheet com fonte; BCG requer participação comercial real. |
| EI22 | Products | `ProductDemandGap` | P1 | comparison | SKU e classes equivalentes, preço e datasheet com fonte; BCG requer participação comercial real. |
| EI23 | Products | `PortfolioOverlapMatrix` | P1 | matrix | SKU e classes equivalentes, preço e datasheet com fonte; BCG requer participação comercial real. |
| EI24 | Products | `ProductLaunchReadiness` | P1 | scorecard | SKU e classes equivalentes, preço e datasheet com fonte; BCG requer participação comercial real. |
| EI25 | Products | `CatalogOpportunityMap` | P1 | heatmap | SKU e classes equivalentes, preço e datasheet com fonte; BCG requer participação comercial real. |
| EI26 | Partners | `PartnerMatchIntelligence` | P0 | ranking | Vínculos comprovados ou potenciais explicitamente distintos; contato somente autorizado, sem vender leads. |
| EI27 | Partners | `PartnerNetworkGraph` | P0 | network | Vínculos comprovados ou potenciais explicitamente distintos; contato somente autorizado, sem vender leads. |
| EI28 | Partners | `DistributionGap` | P0 | heatmap | Vínculos comprovados ou potenciais explicitamente distintos; contato somente autorizado, sem vender leads. |
| EI29 | Partners | `PartnerCompatibilityMatrix` | P0 | comparison | Vínculos comprovados ou potenciais explicitamente distintos; contato somente autorizado, sem vender leads. |
| EI30 | Partners | `ChannelExpansionPlanner` | P0 | action-plan | Vínculos comprovados ou potenciais explicitamente distintos; contato somente autorizado, sem vender leads. |
| EI31 | Marketing | `BrandVisibilityIndex` | P1 | scorecard | Métricas observáveis, denominadores, separar orgânico/pago; ROI não é receita/assinatura. |
| EI32 | Marketing | `ContentGapMatrix` | P1 | comparison | Métricas observáveis, denominadores, separar orgânico/pago; ROI não é receita/assinatura. |
| EI33 | Marketing | `CampaignROI` | P1 | simulator | Métricas observáveis, denominadores, separar orgânico/pago; ROI não é receita/assinatura. |
| EI34 | Marketing | `OrganicPaidBenchmark` | P1 | comparison | Métricas observáveis, denominadores, separar orgânico/pago; ROI não é receita/assinatura. |
| EI35 | Marketing | `MarketingEfficiencyMatrix` | P1 | matrix | Métricas observáveis, denominadores, separar orgânico/pago; ROI não é receita/assinatura. |
| EI36 | Agentic Commerce | `AIAgentReadinessAudit` | P0 | scorecard | Benchmark reproduzível, amostra e modelo/data; não alegar acesso a conversas privadas. |
| EI37 | Agentic Commerce | `AIAnswerGap` | P0 | comparison | Benchmark reproduzível, amostra e modelo/data; não alegar acesso a conversas privadas. |
| EI38 | Agentic Commerce | `AgentConversionJourney` | P0 | funnel | Benchmark reproduzível, amostra e modelo/data; não alegar acesso a conversas privadas. |
| EI39 | Agentic Commerce | `AgentRecommendationBenchmark` | P0 | comparison | Benchmark reproduzível, amostra e modelo/data; não alegar acesso a conversas privadas. |
| EI40 | Agentic Commerce | `AgentDiscoverySources` | P0 | ranking | Benchmark reproduzível, amostra e modelo/data; não alegar acesso a conversas privadas. |
| EI41 | Market | `CategoryMarketPosition` | P1 | ranking | Escopo regional/categoria e metodologia; demanda da plataforma não é mercado total. |
| EI42 | Market | `MarketEntrySimulator` | P1 | simulator | Escopo regional/categoria e metodologia; demanda da plataforma não é mercado total. |
| EI43 | Market | `RegionalDemandRadar` | P1 | radar | Escopo regional/categoria e metodologia; demanda da plataforma não é mercado total. |
| EI44 | Market | `TechnologyAdoptionMatrix` | P1 | matrix | Escopo regional/categoria e metodologia; demanda da plataforma não é mercado total. |
| EI45 | Market | `MarketRiskScorecard` | P1 | scorecard | Escopo regional/categoria e metodologia; demanda da plataforma não é mercado total. |
| EI46 | SaaS Value | `SubscriptionValueReport` | P0 | scorecard | EntitlementService, dados próprios, sem hardcode quotas ou compra automática; BusinessReview mensal/anual usa mesma família. |
| EI47 | SaaS Value | `PlanValueComparison` | P0 | comparison | EntitlementService, dados próprios, sem hardcode quotas ou compra automática; BusinessReview mensal/anual usa mesma família. |
| EI48 | SaaS Value | `UnusedFeaturesAudit` | P0 | scorecard | EntitlementService, dados próprios, sem hardcode quotas ou compra automática; BusinessReview mensal/anual usa mesma família. |
| EI49 | SaaS Value | `UpgradeImpactSimulator` | P0 | simulator | EntitlementService, dados próprios, sem hardcode quotas ou compra automática; BusinessReview mensal/anual usa mesma família. |
| EI50 | SaaS Value | `AnnualBusinessReview` | P0 | executive | EntitlementService, dados próprios, sem hardcode quotas ou compra automática; BusinessReview mensal/anual usa mesma família. |
## Nove blueprints prioritários do redesign
Todos usam header institucional oficial Avalia Solar, avatar empresarial, contexto/estado, controles reais, footer de evidências. Ver PREMIUM_COMPACT_UI_V2.md para geometria normativa.
| Widget | Composição | Interação | Aceite específico |
|---|---|---|---|
| CompetitorGapIntelligence (Competitive Gap Analysis) | grade alinhada; cabeçalho de empresas com logos; uma dimensão + até 3 colunas de scores; lista de gaps | seleção/critério, detalhe da evidência | números indivisíveis; coluna mínima 44 px para score simples, ampliar por conteúdo; fallback por dimensão se não couber; delta em relação ao melhor valor válido da coorte; não imputar desconhecidos |
| GrowthOpportunityPrioritizer (Growth Opportunity Matrix) | empresa; matriz impacto × esforço; lista ordenada de ações | seleção de ação, critérios e detalhes | impacto estimado explicitamente, sem execução automática |
| RevenueOpportunitySimulator | empresa; resultado primeiro; 3 KPIs; controles de tráfego, conversão, fechamento, ticket | sliders/inputs, reset, atualizar cálculo local | contatos=visitas×taxa; vendas esperadas=contatos×fechamento; receita bruta=vendas esperadas×ticket; sem garantia, sem arredondamento intermediário |
| ProductBCGMatrix (Portfolio Matrix) | empresa; plot 2×2; seleção de linhas; métricas | seleção sincronizada e tabela alternativa | eixos em escala coerente, marcadores reais, BCG somente com dados reais de participação e crescimento; proxy recebe nome diferente |
| LostOpportunityIntelligence | empresa; perdidas/com motivo/sem motivo; barras de motivos; ação sugerida | período e detalhe por motivo | totais reconciliam, porcentagem usa somente denominador correto, motivo desconhecido não vira causa inferida |
| PartnerMatchIntelligence | empresa focal; lista de parceiros com avatar oficial, localização, afinidade e justificativa | segmento/região, abrir perfil autorizado | explicar score e incerteza; não presumir vínculo nem comercializar leads |
| SubscriptionValueReport | empresa; período; KPI de destaque, tendência, quatro KPIs, uso de recursos | janela e detalhe | reusar CD; quotas/assinatura reais, separar receita atribuída de lucro |
| AIAgentReadinessAudit | empresa; score opcional; checklist de requisitos e ação | evidência por verificação | score só com metodologia aprovada; prontidão não garante recomendação |
| AnnualBusinessReview / ExecutiveBusinessReview | empresa; período mensal/trimestral/anual; abas Performance/Mercado/Reputação; KPIs e plano executivo | tabs, copiar plano explicitamente | mesma família/contrato; só dados autorizados; plano sugerido não executado |
## Dedup obrigatório
Mapear CompetitorGapIntelligence versus CompetitiveGapMatrix/MI02/MI03, GrowthOpportunityPrioritizer versus CompanyActionCenter, ProductBCGMatrix versus ProductPortfolioIntelligence, SubscriptionValueReport versus CD, AIAgentReadinessAudit versus AIAnswerReadiness/MI08, CategoryMarketPosition versus CategoryCoverageMatrix, BrandVisibilityIndex versus MI08, PartnerMatch versus futuros serviços de matching. Não declarar aliases equivalentes sem comparar semântica/dados. Preservar os 50 candidatos e registrar resolução existing/alias/partial/new/blocked. Outros exemplos anteriores (SWOT, Visibility, Category Position, Movement Tracker) permanecem no catálogo, mesmo não selecionados entre nove. Nenhuma nova mutação; private OAuth/RBAC/tenant/entitlement e fontes públicas autorizadas, G01–G19.
