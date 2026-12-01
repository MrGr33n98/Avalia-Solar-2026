# Spec 034 — Tasks por wave

**Status:** `TODO` · `IN_PROGRESS` · `DONE (SHA)` · `BLOCKED (motivo)`. Cada task aponta para os gaps de `AS_IS_GAP_MATRIX.md`.

## W0 — Discovery, inventário, RCA e gap analysis

| Task | Entrega | Gaps | Depende | Status |
|---|---|---|---|---|
| T-W0-01 | Matriz AS-IS com evidência `arquivo:linha@SHA` | todos | — | DONE |
| T-W0-02 | Contrato de navegação e estado | G-NAV-* | T-W0-01 | DONE |
| T-W0-03 | Baseline de Web Vitals e da API de lista em staging | G-PRO-05 | acesso a staging | BLOCKED (B-02) |

## W1 — Navegação, deep links e integridade (branch `feat/spec-034-w1-navigation-integrity`)

| Task | Entrega | Gaps | Prio | Teste | Status |
|---|---|---|---|---|---|
| T-W1-01 | Capability `BUYER_PROPOSALS_ENABLED` separada de Creator/Social; registry MVP inclui Propostas e Chat quando ON | G-NAV-01 | P0 | `reviewerNavigation.test.ts` | DONE (994715231) |
| T-W1-02 | Convergir `Navigation.tsx` e `ReviewerShell.tsx` para o registry único (ou remover se forem código morto) | G-NAV-02 | P1 | snapshot | PARTIAL (91df2ec0d) |
| T-W1-03 | `resolveActiveNavId(pathname, searchParams)` + MobileNav e Sidebar com `useSearchParams` | G-NAV-03, G-NAV-04 | P0 | unit | DONE (994715231) |
| T-W1-04 | Oito abas normalizadas, `view=complete` como alias e `?section=` sincronizado | G-NAV-06, G-NAV-07 | P0 | `ProposalSummary.test.tsx` | DONE (6539192c6) |
| T-W1-05 | Filtro da lista derivado da URL | G-NAV-05 | P1 | unit | DONE (2f643aa05) |
| T-W1-06 | Sem fallback silencioso para o primeiro projeto ou a primeira proposta | G-NAV-08, G-NAV-09 | P1 | unit | DONE (2f643aa05) |
| T-W1-07 | Comparação com a URL como fonte única | G-PRO-01 | P1 | unit hook | DONE (2f643aa05) |
| T-W1-08 | Preço ausente não é zero na ordenação | G-PRO-02 | P1 | unit | DONE (2f643aa05) |
| T-W1-09 | Remover o favorito sem persistência | G-PRO-03 | P1 | unit | DONE (6539192c6) |
| T-W1-10 | Avaliação sem notas predefinidas; remover o toggle de visibilidade falso | G-REV-01, G-REV-02 | P0 | `ProposalReview.spec.tsx` | DONE (227fe636b) |
| T-W1-11 | Solicitação de orçamento sem defaults comerciais; sucesso do POST separado da falha de refresh | G-REQ-01, G-REQ-02 | P0 | `ProposalRequestModal.test.tsx` | DONE (227fe636b) |

## W2 — Redesign global do workspace

| Task | Entrega | Depende | Status |
|---|---|---|---|
| T-W2-01 | `BuyerWorkspaceShell`: lista 280–320 px e detalhe com `min-w-0` via container queries; drawer abaixo de ~1024 px úteis | W1 | TODO |
| T-W2-02 | `BuyerProposalHeader` compacto (56–64 px): voltar, logo oficial, status, valor tabular | T-W2-01 | TODO |
| T-W2-03 | `ASNumericValue` (BRL, kWp, kWh, %) com `tabular-nums` e `nowrap` | — | TODO |
| T-W2-04 | Redesign das dez views com tabela de equivalência AS-IS → TO-BE | T-W2-01 | TODO |
| T-W2-05 | Formatter de unidades técnicas (kW ≠ kWp) | — | TODO |

## W3 — Chat native-like e mensageria unificada

| Task | Entrega | Gaps | Status |
|---|---|---|---|
| T-W3-01 | `ASChatShell` imersivo (`100dvh`, `min-h-0`, safe area) + modo imersivo do shell sem bottom nav | G-CHAT-01, G-CHAT-07 | DONE (be068d410) |
| T-W3-02 | Reusar `MessageComposer` (textarea 44–160 px, 16 px no mobile, IME, anexos reais) | G-CHAT-02 | DONE (be068d410) |
| T-W3-03 | `useConversationEngine`: store normalizado por `conversation_id`/`message_id`/`client_message_id`, merge sem perder pendentes | G-CHAT-03, G-CHAT-04 | PARTIAL (be068d410: reconciliação pura em lib/chat; ChatClient ainda não migrado) |
| T-W3-04 | Scroll anchoring + botão "novas mensagens" | G-CHAT-05 | DONE (be068d410) |
| T-W3-05 | Separar GET (sem efeito) de create/link e `POST /read` (backward compatible) | G-CHAT-06 | TODO |

## W4 — Reuniões, negociação, decisões e avaliações

| Task | Entrega | Status |
|---|---|---|
| T-W4-01 | Reuniões: timezone explícito; separar preferência de disponibilidade real | TODO |
| T-W4-02 | Negociação vinculada à versão, com diff | TODO |
| T-W4-03 | Aceite/recusa: diálogo de revisão (empresa, referência, valor, versão), lock otimista, idempotência | TODO |
| T-W4-04 | Stepper da avaliação e do projeto derivado de milestones reais | TODO |
| T-W4-05 | Elegibilidade e duplicidade da avaliação no backend | TODO |

## W5 — Segurança, performance, observabilidade e PWA

| Task | Entrega | Status |
|---|---|---|
| T-W5-01 | Testes negativos REST/WS (outro comprador, e-mail diferente, não confirmado) | TODO |
| T-W5-02 | Teste do SW: nenhuma rota privada de propostas ou chat em cache | TODO |
| T-W5-03 | DTO resumido + paginação da lista | TODO |
| T-W5-04 | Auditoria do `POST view` | TODO |

## W6 — Certificação

| Task | Entrega | Status |
|---|---|---|
| T-W6-01 | Playwright em 12 larguras, light/dark, axe | TODO |
| T-W6-02 | Dispositivos reais (Safari iOS, Chrome Android, PWA instalado) | BLOCKED (B-01) |
