# Spec 034 — Contrato de navegação e estado

## 1. Princípio

**A URL é a fonte única** de tudo o que define *o que* o comprador está vendo. O estado local guarda apenas o efêmero: sheets abertos, rascunhos de formulário e hover.

## 2. Parâmetros de `/review-dashboard/proposals`

| Parâmetro | Valores válidos | Inválido / ausente | Observação |
|---|---|---|---|
| `tab` | `all` \| `active` \| `received` \| `completed` \| `awaiting` | `all` | Filtro da **lista**. O nome é histórico; não confundir com a aba interna. |
| `project` | ID de projeto do comprador | Sem seleção explícita: estado "escolha um projeto" (G-NAV-08) | Nunca cair silenciosamente no primeiro projeto. |
| `proposal` | Inteiro seguro > 0 | Lista | Ownership validado pelo backend (`403`/`404`), nunca pelo front. |
| `view` | `summary` `complete` `compare` `conversation` `meeting` `negotiation` `choose` `project` `completed` `review` | `summary` | `complete` é **alias legado** de `summary` + `section=summary`. |
| `section` | `summary` `technical` `equipments` `financial` `documents` `terms` `company` `history` | `summary` | Aba interna do detalhe (oito abas). |
| `compare` | 2–3 IDs separados por vírgula | Sem comparação | Mesma solicitação (`lead_id`), validada em `GET /marketplace_proposals/compare`. |

## 3. Transições

| De | Ação | Para | Método |
|---|---|---|---|
| Lista | Abrir proposta | `?proposal=ID` (+ `view` derivado do status) | `push` |
| Detalhe | Trocar aba interna | `?section=X` | `replace` (não polui o histórico) |
| Detalhe | Abrir conversa | `?proposal=ID&view=conversation` | `push` |
| Qualquer | Filtro da lista | `?tab=X` | `replace` |
| Conversa | Voltar | Entrada anterior do histórico; fallback `?proposal=ID` | `back()` |

## 4. Navegação global (registry único)

- Fonte: `components/review-dashboard/reviewerNavigation.ts`.
- O item ativo é calculado por `resolveActiveNavId(pathname, searchParams)`, que é **puro** e testado. Regras:
  - `/chat` ou `/review-dashboard/proposals?view=conversation` ativa `chat`.
  - `/review-dashboard/proposals` com qualquer outro `view` ativa `proposals`.
  - `/review-dashboard` exato ativa `dashboard`.
  - Nos demais casos vale o prefixo mais longo.
- Os consumidores (sidebar desktop, bottom nav, drawer "Mais") usam `usePathname` + `useSearchParams`. Nenhum lê `window.location`.

## 5. Capabilities

| Flag (build) | Default | Efeito |
|---|---|---|
| `NEXT_PUBLIC_REVIEWS_ONLY_MVP` | `true` | Escopo MVP: suspende Creator e Social. **Não** é alterado por esta spec. |
| `NEXT_PUBLIC_BUYER_PROPOSALS_ENABLED` | `false` | Capability **comercial** do comprador. Com `true`, Propostas e Chat entram no registry MVP. A autorização real segue no backend (`MarketplaceProposalPolicy`, `buyer_scope`). |
| `NEXT_PUBLIC_CREATOR_EXPERIENCE_ENABLED` / `NEXT_PUBLIC_SOCIAL_FEED_ENABLED` | `false` | Inalteradas e independentes da flag comercial. |

Ordem MVP com a capability comercial ligada: `Início, Propostas, Chat, Avaliações` na bottom nav; Produtos, Conquistas e Perfil vão para "Mais".
