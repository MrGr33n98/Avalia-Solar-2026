# PRD — Product Intelligence A++ | Painéis solares
Status: Proposed / documentação para aprovação
Baseline: PR #372, head ccb52c8a09e0ddd31bc58d8310efffe5091acab0; base abb832b4ef90043a7be8aa445ff46ebf2ce0cbcd. PR aberto e draft na consulta. Nenhuma homologação produtiva presumida.
Relacionamentos: Spec 023 (cards compactos), Spec 028 (Product Intelligence Enterprise), Product Intelligence Filter Engine V2. Este documento especializa, não substitui, esses contratos.

## 1. Problema e oportunidade
A informação técnica de equipamentos está fragmentada, heterogênea e frequentemente representa famílias em vez de SKUs. Usuários precisam descobrir, comparar e encontrar fornecedores sem interpretar valores ausentes como zero, dados de fontes externas como certificados, ou publicidade como superioridade técnica. O catálogo existente já possui Product, Brand, CompanyProduct, ProductOffer, SpecTemplate, ProductSpecification, FilterQuery, FacetQuery, endpoint compare, ProductCard, BannerSlot e uma primeira fatia gated no PR #372. O backlog abaixo fecha o ciclo de dados, descoberta, decisão e conversão.

## 2. Objetivos
- O1: normalizar dados com identidade, procedência e direitos verificáveis; preservar valores originais, variantes e condições.
- O2: produzir descoberta por critérios técnicos sobre o catálogo inteiro, com contagens consistentes e URLs restauráveis.
- O3: experiência de comparação premium A++ (qualidade de UX, não nota do produto), 2–4 produtos, web e PWA, com divulgação progressiva.
- O4: capturar preferências e intenção contextual de forma transparente e útil, sem inferir vendas nem identificar pessoas para terceiros sem autorização.
- O5: facilitar acesso a documentação, alternativas, fornecedores, salvar/compartilhar e RFQ; reutilizar infraestrutura de anúncios e conversão.
- O6: estabelecer plataforma de templates reaproveitável em outras categorias, sem implementar essas categorias agora.

## 3. Personas / Jobs to be Done
| Persona | Job | Sucesso |
|---|---|---|
| Consumidor residencial | Entender diferenças e encontrar quem fornece | Comparação compreensível e contato voluntário |
| Integrador | Selecionar módulo e variante adequados | Filtros, datasheet e condições explícitas |
| Comprador B2B | Explorar alternativas, compartilhar shortlist | Link fiel à seleção e fornecedores reais |
| Curador/admin | Importar sem duplicar e corrigir conflitos | Dry-run, revisão, auditoria e rollback |
| Fornecedor | Receber oportunidade pertinente | RFQ autorizado com contexto de produto |
| Operador de Ads | Distribuir campanha contextual | Impressão/clique separados da decisão técnica |

## 4. Escopo e releases
| Fase | Entrega | Gate |
|---|---|---|
| G0 | baseline, direitos, identidade, catálogo real, revisão PR #372 | ADRs aceitos e fontes aprovadas |
| W1 | schema ranges/multienums, evidence, famílias/variantes, ingestão idempotente, governança | piloto autorizado sem duplicidade ou perdas |
| W2 | filtros avançados, contadores contextuais, URL, SSR, ordenação | resultados corretos antes da paginação |
| W3 | prioridades, alternativas, garantias, datasheets, salvar/compartilhar, modal/página | UX acessível e evidências preservadas |
| W4 | fornecedores, RFQ, Buyer Intent, integração Ads | consentimento, atribuição e integridade verificadas |
| W5 | i18n transversal, homologação Desktop/PWA, E2E, performance, release | CI, staging, rollback e aprovação |
i18n, segurança, observabilidade, testes e performance são transversais desde W1, não atividades exclusivamente finais.

## 5. Fora de escopo
Checkout, pagamento, estoque/preço fictício, venda de leads, ranking técnico patrocinado, engenharia de dimensionamento/compatibilidade automática, classificação A++ de equipamentos, publicação de fontes sem direitos aprovados, extração de dados novos, extensão a todas as categorias, MCP write e mudanças nos planos comerciais. MCP read-only e SEO podem consumir contratos futuros, mas não são entregas obrigatórias deste backlog.

## 6. Critérios de sucesso / KPIs
Metas propostas, não medições de produção. Baseline por mercado, dispositivo e família a estabelecer antes do rollout.
| Métrica | Definição | Meta inicial proposta |
|---|---|---|
| Lineage | atributos públicos com origem rastreável / atributos publicados | 100% |
| Integridade | fatos técnicos inventados ou SKUs inferidos / lote | 0 |
| Idempotência | duplicatas após replay do mesmo lote | 0 |
| Filtros | divergências contra oracle de referência em casos críticos | 0 |
| Comparabilidade | conclusões sem condições/evidência requerida | 0 |
| Discovery | sessões de catálogo que abrem detalhe ou comparação / sessões elegíveis | medir baseline e buscar +10% relativo |
| Uso de comparação | sessões com comparação carregada / sessões de catálogo | medir baseline e buscar +10% relativo |
| Validação técnica | sessões de comparação com consulta a fonte/datasheet / sessões comparadas | medir baseline; sem incentivar cliques inúteis |
| Supplier discovery | sessões com abertura de fornecedores / sessões comparadas | medir baseline e buscar +10% relativo |
| RFQ | solicitações aceitas pelo servidor / jornadas RFQ iniciadas | medir baseline, buscar redução de abandono |
| Performance | p95 listagem/facetas/compare em staging com 50k produtos | ≤500/700/400 ms, respectivamente |
| Web vitals | p75 por dispositivo em dados reais quando disponíveis | LCP ≤2,5 s; INP ≤200 ms; CLS ≤0,1 |
| Acessibilidade | bloqueios críticos de teclado/contraste/leitor de tela | 0 |
Não contar clique de WhatsApp, abertura de documento ou RFQ como venda. Medir experimentos com elegibilidade, janela, versão e denominador explícitos. Metas comerciais são hipóteses até baseline suficiente.

## 7. Regras de experiência e negócio
- Um catálogo, um serviço de comparação e um renderer compartilhado para modal e página; não duplicar taxonomia ou cálculos no cliente.
- Ads acima do título: reutilizar compare_page_top/BannerSlot com identificação de publicidade, targeting autorizado, limite de 3 criativos, sem autoplay no modal como requisito a validar; sem campanha, não exibir shell vazio.
- Comparação neutra: critérios incompletos podem ser descritivos; diferenças validadas apenas com condições compatíveis. Sem “melhor painel” universal.
- Prioridades opcionais, editáveis, sem bloqueio de acesso e sem manipulação; influenciam ordem dos grupos e alternativas explicáveis, não ranking reputacional.
- Preços, estoque, cobertura, certificados, garantias e fornecedores só quando sustentados por evidência.
- Salvar exige conta; compartilhar seleção pública não expõe identidade, sessão, preferências privadas ou RFQ.
- RFQ exige ação explícita, consentimento/contexto conforme política e fornecedor autorizado; nenhum encaminhamento automático ao clicar em “encontrar fornecedores”.

## 8. Dependências, riscos e decisões
ADRs pendentes: identidade família/variante; storage ranges/multienums; fontes/licença/lineage; comparabilidade por atributo; semântica filtros; persistência/compartilhamento; contrato RFQ; eventos/privacidade; placement Ads. Revisar gates Spec 028.
Riscos: perda de semântica de tabela, marca vs fornecedor, fonte revogada, faixa interpretada como SKU, facetas custosas, regressão de navegação/URL, eventos duplicados, publicidade enganosa. Mitigações e critérios detalhados nos demais documentos.

## 9. Definition of Ready e Done
Ready: owner, requisito e ADR aplicáveis aprovados; fonte/dado de teste autorizado; contrato, critérios e dependências definidos. Done: testes RED/GREEN e regressões anexados; contratos versionados; a11y/i18n/performance verificadas; flags default off até gate; documentação operacional e rollback; sem regressão de Reviews/Ranking/Ads; aprovação de staging e release.
Este PRD é documentação proposta. Não autoriza importação externa, ativação produtiva, migração em produção ou deploy.