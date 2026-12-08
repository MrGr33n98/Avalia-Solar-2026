# Requisitos funcionais e não funcionais — Painéis A++
Status: Proposed. IDs estáveis para rastrear PRD, journeys, TDD e tasklist.

| ID | Requisito funcional | Aceitação mínima | Prioridade |
|---|---|---|---|
| RF-01 | Ranges e multienums tipados | min≤max, unidade e semântica explícitas; valores múltiplos independentes; null não equivale a false/zero; rejeitar inválidos atomicamente | P0 |
| RF-02 | Normalizar e importar | manifesto/hash, raw imutável, dry-run, upsert idempotente, checkpoint, erros por registro, quarentena e rollback auditado; replay não duplica | P0 |
| RF-03 | Identidade e variantes | reconciliar marca, fabricante e fornecedor; external_id não vira SKU; família 450–475 W não gera variantes presumidas; conflito revisável | P0 |
| RF-04 | Filtros e contadores | backend antes da paginação, OR dentro da seleção do mesmo eixo, AND entre eixos; range overlap explícito; contagem contextual exclui própria faceta; opções com zero distinguíveis; URL/back/forward restauram critérios | P0 |
| RF-05 | Prioridades | dropdown opcional com eficiência, garantia, dimensões, tecnologia, potência e neutro; altera ordem de grupos, exibe explicação e permite limpar; não cria ranking absoluto | P1 |
| RF-06 | Alternativas | mesma família técnica e mercado quando conhecido; correspondência explicada com atributos disponíveis; sem preço/estoque/compatibilidade presumidos; escolher alternativa não remove produto sem ação explícita | P1 |
| RF-07 | Garantias | pontos documentados com ano e % retida; fonte/revisão; sem extrapolação ou curva anual fictícia; tabela alternativa acessível | P1 |
| RF-08 | Datasheets | link/documento aprovado, versão, idioma, status; abrir visualizador sob demanda ou link externo seguro; falha/ausência com fallback; download só medido quando comprovado | P1 |
| RF-09 | Salvar e compartilhar | usuário autenticado salva shortlist; dedup, owner scope e exclusão; visitante compartilha IDs públicos válidos, sem PII; produto inativo não reaparece | P1 |
| RF-10 | Fornecedores e RFQ | relação comercial autorizada, mercado/região e disponibilidade conhecidos; CTA explícito; seleção de empresa/variante e contexto persistidos na solicitação; sucesso somente com resposta server-side | P1 |
| RF-11 | Buyer Intent | eventos tipados, finalidade e consentimento conforme política; IDs/atributos normalizados; dedup; não atribuir marca a fornecedor sem relação comprovada; RFQ e venda distintos | P0 |
| RF-12 | i18n | strings, plurais, unidades, decimais, fallback e acessibilidade nos locales ativos do projeto; keys estáveis e valores sem alteração semântica | P0 transversal |
| RF-13 | Desktop/PWA | modal/página reutilizam renderer; 2–4 produtos; acordeões fechados; cabeçalhos sticky, foco restaurado, scroll horizontal local para 3–4; safe areas; estados vazio/loading/error/retry | P0 |
| RF-14 | Homologação | testes unitários, integração, contratos, E2E, regressão, carga; critérios observáveis e evidências anexadas; aprovação de staging | P0 |
| RF-15 | Ads (regressão e extensão) | reutilizar placement compare_page_top, BannerSlot e registry; acima do título, disclosure, sem campanha não bloqueia; publicidade não altera comparação nem prioridade | P1 |
| RF-16 | Governança | usar ActiveAdmin/CLI existentes para dry-run, status, evidência, conflito, revisão, publicação e auditoria; autorização explícita para operações de escrita | P0 |
| RF-17 | Comparabilidade | serviço distingue comparable, descriptive_only, conditions_unverified, unit_mismatch, missing, variant_required e conflict; razões estruturadas, sem deltas inválidos | P0 |

## Requisitos não funcionais
| ID | Requisito | Aceitação |
|---|---|---|
| RNF-01 | Segurança e privacidade | autenticação/ownership para saves/RFQ/admin; input allowlist, limites, rate limiting, sem PII em URLs/eventos públicos; política de retenção e consentimento aprovada |
| RNF-02 | Integridade | constraints DB, transações, concorrência e dedup; importação repetida sem duplicatas; histórico de fonte/revisão; despublicação de fonte revogada |
| RNF-03 | Performance | p95 listagem ≤500 ms, facetas ≤700 ms, compare ≤400 ms em workload staging documentado de 50k produtos; LCP/INP/CLS conforme PRD |
| RNF-04 | Acessibilidade | WCAG 2.2 AA como alvo; teclado, foco, semântica, labels, contraste, zoom, reduced motion; alvos de toque 44×44 como padrão de design |
| RNF-05 | Responsividade | 320, 375, 390, 430, 768, 1024, 1280, 1440 px; zero overflow global; 2 produtos legíveis; 3–4 colunas scroll local; footer sem sobreposição |
| RNF-06 | Compatibilidade | manter endpoints/shape atuais, evolução aditiva/versionada, gates independentes; comportamento legado sem flag; SSR/hidratação coerentes |
| RNF-07 | Observabilidade | import batch/request/correlation IDs; métricas de erro, latência, volume, conflitos, cache, dedup e RFQ; logs sem payload pessoal desnecessário |
| RNF-08 | Disponibilidade/recuperação | Ads, viewer e analytics falham isoladamente; retry com limites; rollback de import e feature flag; não apagar histórico |
| RNF-09 | Direitos e evidência | nenhum asset ou atributo externo publicado sem autorização de uso; distinguir source_reported, verified, conflicted, revoked; auditoria por atributo |
| RNF-10 | Design system | reutilizar tokens, primitives, BannerSlot e cards; uma implementação de comparação compartilhada; nenhuma dependência nova sem justificativa |
| RNF-11 | Internacionalização | inventariar locales ativos; formato local sem modificar unidade canônica; tradução não substitui dados técnicos; testes de textos longos |
| RNF-12 | Neutralidade | Ads/entitlement não alteram resultado técnico, reviews/ranking ou confiança; só a evidência governa comparabilidade |

## Gates de publicação
RF-01/02/03/16/17 e RNF-02/09 precedem importação pública. RF-04 antes da expansão de catálogo. RF-11 e RNF-01 antes de novos sinais produtivos. RF-14 bloqueia ativação. Todos os RFs acima exigem rastreabilidade para testes e tasks, não são afirmações de capacidades já homologadas.