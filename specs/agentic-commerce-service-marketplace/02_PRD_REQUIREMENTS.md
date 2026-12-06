# PRD — Service Marketplace & Agentic Commerce
## Problema e hipótese
Comprador sai da conversa ao tentar contratar; fornecedor não recebe contexto suficiente; IA não pode prometer preço, disponibilidade ou conclusão sem evidência. Hipótese: RFQ estruturada + aprovação + proposta versionada reduz atrito mantendo confiança. North Star: projetos contratados com evidência, por origem, sem fraudes ou duplicações.

## Personas e escopo
Consumidor residencial, comprador C&I, fornecedor/integrador, fabricante/distribuidor (SKU quando elegível), operador comercial, suporte/compliance, agente delegado. MVP Brasil/BRL e PT-BR, demais locales com suporte de UI existente; internacional somente por country capability. RFQ para instalação, manutenção, consultoria, armazenamento e recarga; serviços de risco técnico dependem de validação profissional. Equipamento de preço fixo pode entrar numa trilha retail separada; financiamento somente parceiro regulado, sem decisão de crédito pelo agente.

## Requisitos funcionais
| ID | Obrigação e aceite |
|---|---|
| R01 | Discover: retornar empresas ativas, serviços, categoria, região real, evidência e data; nenhuma promessa de disponibilidade |
| R02 | Qualify: tipo de imóvel, cidade/UF, objetivo, faixa consumo quando necessário; dados mínimos; documento/conta de energia opcional em upload seguro |
| R03 | RFQ draft: escolha explícita de destinatários elegíveis; resumo editável, preço estimativo rotulado, expiração; sem envio |
| R04 | Submit: autenticação e confirmação do conteúdo/destinatários; uma solicitação por chave; recibo e estado |
| R05 | Provider: aceitar/recusar demanda, publicar proposta estruturada com itens, impostos, prazo, condições, cobertura, validade e exclusões |
| R06 | Compare: somente propostas autorizadas da mesma RFQ, versão e moeda; distinguir desconhecido de zero; destaque objetivo não patrocinado |
| R07 | Negotiate: alteração versionada; invalida aprovações antigas; nenhuma mudança unilateral em versão publicada |
| R08 | Scheduling: slots reais, timezone IANA, hold com TTL, conflito 409, confirmação e cancelamento |
| R09 | Selection: preview com impacto sobre concorrentes; decisão existente preservada; não equivale a assinatura |
| R10 | Contract: snapshot proposta, partes, escopo, valor, termos, versão/digest, assinatura conforme política; sem aceite autônomo no MVP |
| R11 | Payment: checkout só se contrato/ordem elegível; preço calculado servidor; PSP hosted/tokenizado; status por webhook verificado |
| R12 | Fulfillment: milestones reais, evidências, responsabilidade, datas, revisão humana e suporte |
| R13 | Post-sale: cancelamento, direitos, reembolso, disputa, recibos e avaliação verificada |
| R14 | Host adapters: MCP read/write segregados, REST, ACP/UCP/AP2 apenas capacidade e aprovação comprovadas |
| R15 | Admin: feature flags por país/tenant/host/ação; auditoria, fila DLQ, reprocessamento controlado, acesso de menor privilégio |
| R16 | Monetização: assinatura SaaS preservada; comissão de transação futura somente opt-in contratual, transparente, validada; não vender leads |
| R17 | Analytics: attribution agent/host, eventos deduplicados, consentimento, sem PII e sem usar plano no ranking |
| R18 | Direitos do usuário: recuperar histórico, revogar delegação, corrigir dados, abrir suporte, exportar documentos |
| R19 | Portabilidade: handoff HTTPS seguro com identidade e estado recuperável, sem PII em query, fallback em host sem UI |
| R20 | Global: moeda ISO 4217, minor units, locale, país e timezone distintos; não converter preços automaticamente; país não habilitado = capability unsupported |

## Não funcionais (metas, não medições)
N01 API read p95 <=500ms, mutations locais p95 <=900ms excluindo PSP/assinatura; timeout externo e 202 para operação assíncrona. N02 disponibilidade mensal alvo 99,9% após baseline; zero pagamentos duplicados, zero cross-tenant. N03 WCAG 2.2 AA, keyboard, leitor de tela, reduced motion, mobile 320–1440. N04 LCP <=2,5s, INP <=200ms, CLS <=0,1 p75; budget MCP widget <=120KiB gzip quando aplicável (ver spec 026); zero novas libs pesadas sem ADR. N05 logs estruturados, trace_id, auditoria append-only e política de retenção. N06 compatibilidade retroativa de APIs e flags OFF, rollback. N07 sem modelo LLM como fonte de estado/preço/autorização.

## MVP/fora do escopo
MVP F1-F2: RFQ, propostas, comparação, reunião, escolha e handoff para contratação humana. F3: contrato verificável. F4: pagamento e repasse, somente após PSP/compliance. F5: commerce protocols aprovados. Fora: escrow próprio, crédito próprio, contratação irrestrita, pagamento sem humano, afirmação de integração nativa sem evidência. KPIs: RFQ submitted/qualified, time-to-first-proposal, proposal acceptance, contract signed, verified payment, fulfillment success, dispute/chargeback, duplicate mutation e access-denied. Segmentar coortes e denominadores; não equiparar clique a receita.

