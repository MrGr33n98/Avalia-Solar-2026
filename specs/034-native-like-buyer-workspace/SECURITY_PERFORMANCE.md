# Spec 034 — Segurança e performance

## Threat model (resumo)

| Ameaça | Controle atual (evidência) | Lacuna | Task |
|---|---|---|---|
| IDOR em proposta | `MarketplaceProposalsController#ensure_buyer_access!` (Pundit + `buyer_scope`) | Faltam testes negativos explícitos para cada action | T-W5-01 |
| Vínculo por e-mail | `buyer_scope` exige usuário `active`, `review_user` e `confirmed` | Lead com o e-mail da vítima aparece na conta dela (poluição) | T-W5-01 |
| Conversa de terceiros | `ConversationChannel#subscribed` → `accessible_by?`; `ConversationsController#set_conversation` | Cobrir WS com spec de canal | T-W5-01 |
| Anexos e documentos | `MarketplaceDocumentDownload` atrás de `ensure_buyer_access!` | Validar MIME/tamanho no upload do chat | T-W3-02 |
| Cache privado no SW | `public/sw.js` cacheia API só com `Cache-Control: public` + allowlist | Falta teste que prove a exclusão | T-W5-02 |
| Troca de usuário | — | Rascunhos de chat por identidade devem ser limpos no logout | T-W3-02 |
| Telemetria | — | Proibido enviar corpo de mensagem ou documento a analytics | T-W5 |

## Metas (propostas, **não medidas**)

| Indicador | Meta |
|---|---|
| LCP p75 | ≤ 2,5 s |
| INP p75 | ≤ 200 ms |
| CLS p75 | ≤ 0,1 |
| Interação local p95 | ≤ 100 ms |
| API de lista p95 | ≤ 500 ms |
| ACK de mensagem p95 | ≤ 1 s |

**Baseline:** BLOCKED (B-02), sem acesso a RUM/staging nesta sessão. Observação estática: `index` serializa todas as propostas com versões, itens e termos (G-PRO-05), principal suspeito para o p95 da lista.
