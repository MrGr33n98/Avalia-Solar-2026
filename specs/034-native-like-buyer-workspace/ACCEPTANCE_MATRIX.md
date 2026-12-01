# Spec 034 — Matriz de aceite

**Status de execução:** `PASS` · `FAIL` · `BLOCKED` · `NOT_RUN`. Emulação não equivale a dispositivo real.

| ID | Cenário | Gap | Tipo de teste | Status |
|---|---|---|---|---|
| A-01 | Com a capability comercial ON, sidebar e bottom nav mostram Propostas e Chat | G-NAV-01 | unit | PASS (unit) |
| A-02 | Com a capability OFF, o registry MVP fica idêntico ao atual | G-NAV-01 | unit | PASS (unit) |
| A-03 | Trocar só `?view=conversation` ativa Chat sem reload | G-NAV-03 | unit | PASS (unit) |
| A-04 | `?view=complete` renderiza Visão geral (não fica em branco) | G-NAV-06 | unit | PASS (unit) |
| A-05 | `?section=financial` abre Financeiro; seção inválida cai em Visão geral | G-NAV-07 | unit | PASS (unit) |
| A-06 | Avaliação não envia sem nota geral; critérios não escolhidos não vão no payload | G-REV-01 | unit | PASS (unit) |
| A-07 | Não existe toggle de visibilidade sem efeito | G-REV-02 | unit | PASS (unit) |
| A-08 | Solicitação não envia sem potência, tipo e financiamento escolhidos | G-REQ-01 | unit | PASS (unit) |
| A-09 | Falha no refresh após POST bem-sucedido mantém a confirmação | G-REQ-02 | unit | PASS (unit) |
| A-10 | Sem botão "Favoritar" sem persistência | G-PRO-03 | unit | PASS (unit) |
| A-11 | Composer visível sem rolar a página em 375×667 | G-CHAT-01 | Playwright | NOT_RUN |
| A-12 | Mensagem pendente sobrevive à volta de foco e à reconexão | G-CHAT-04 | unit | PASS (unit) |
| A-13 | Doze larguras (320…1920), light/dark, sem overflow externo | W2 | Playwright | NOT_RUN |
| A-14 | Safari iOS, Chrome Android e PWA instalado | todos | manual em dispositivo | BLOCKED (B-01) |
| A-15 | Nenhuma rota privada no cache do SW | G-SEC-02 | unit | NOT_RUN |

As linhas são atualizadas com SHA e comando a cada execução.

## Execução W1 — 2026-11-30

- **Commits:** `994715231`, `6539192c6`, `227fe636b` e o commit de ajuste de timeout que se segue a eles.
- **Comando:** `npx jest --runInBand components/review-dashboard components/reviewer lib/mvp-reviews __tests__/components/Proposal __tests__/components/MarketplaceProposals`
  - Resultado: **116 passed, 3 failed**. As 3 falhas são **pré-existentes** e reproduzidas em `e1adf21c1` sem as mudanças:
    - `ReviewerJourney.test.tsx` (2): espera o registry anterior à inclusão de Conquistas.
    - `ReviewMetricStrip.test.tsx` (1).
- **Typecheck:** `npx tsc --noEmit -p .` terminou com exit 0.
- **Lint:** `npx eslint <arquivos alterados>` encontrou 35 erros antes e 35 depois, nenhum novo; todos pré-existentes nos mesmos arquivos.
- **Não executado:** `next build`, Playwright e dispositivos reais (B-01). O host estava com load average de ~18 em 4 núcleos, o que causou timeouts intermitentes em execuções paralelas do Jest.

## Execução W1b + W3 (2026-12-01, branch `feat/spec-034-w1b-w3-chat`)

- **Commits:** `2f643aa05`, `91df2ec0d`, `be068d410`.
- **Comando:** `npx jest --runInBand` nas suítes de propostas, chat, `lib/chat`, `lib/marketplace-proposals`, `lib/reviewer-legacy-routes`, review-dashboard, reviewer e `__tests__/navigation`.
  - Resultado: **169 passed, 8 failed**. Todas as 8 falhas são **pré-existentes**: 3 já conhecidas, mais 5 em `__tests__/navigation.test.ts`, reproduzidas em `origin/main@92bf42e7a`.
- **Typecheck:** `npx tsc --noEmit -p .` terminou com exit 0, depois da remoção de `enterKeyHint` (os tipos do React 18.2 não incluem essa prop).
- **Lint:** sem erros novos nos arquivos alterados (o workspace tinha 24 antes e tem 24 depois).
- **A-11** (composer visível em 375×667) segue **NOT_RUN**: falta Playwright com viewport real. A cobertura unitária comprova a ausência de `h-[650px]`, a timeline como `role=log` e o textarea de 16 px.
