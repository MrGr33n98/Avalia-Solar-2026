# Spec 034 — Matriz de aceite

**Status de execução:** `PASS` · `FAIL` · `BLOCKED` · `NOT_RUN`. Emulação não equivale a dispositivo real.

| ID | Cenário | Gap | Tipo de teste | Status |
|---|---|---|---|---|
| A-01 | Com a capability comercial ON, sidebar e bottom nav mostram Propostas e Chat | G-NAV-01 | unit | NOT_RUN |
| A-02 | Com a capability OFF, o registry MVP fica idêntico ao atual | G-NAV-01 | unit | NOT_RUN |
| A-03 | Trocar só `?view=conversation` ativa Chat sem reload | G-NAV-03 | unit | NOT_RUN |
| A-04 | `?view=complete` renderiza Visão geral (não fica em branco) | G-NAV-06 | unit | NOT_RUN |
| A-05 | `?section=financial` abre Financeiro; seção inválida cai em Visão geral | G-NAV-07 | unit | NOT_RUN |
| A-06 | Avaliação não envia sem nota geral; critérios não escolhidos não vão no payload | G-REV-01 | unit | NOT_RUN |
| A-07 | Não existe toggle de visibilidade sem efeito | G-REV-02 | unit | NOT_RUN |
| A-08 | Solicitação não envia sem potência, tipo e financiamento escolhidos | G-REQ-01 | unit | NOT_RUN |
| A-09 | Falha no refresh após POST bem-sucedido mantém a confirmação | G-REQ-02 | unit | NOT_RUN |
| A-10 | Sem botão "Favoritar" sem persistência | G-PRO-03 | unit | NOT_RUN |
| A-11 | Composer visível sem rolar a página em 375×667 | G-CHAT-01 | Playwright | NOT_RUN |
| A-12 | Mensagem pendente sobrevive à volta de foco e à reconexão | G-CHAT-04 | unit | NOT_RUN |
| A-13 | Doze larguras (320…1920), light/dark, sem overflow externo | W2 | Playwright | NOT_RUN |
| A-14 | Safari iOS, Chrome Android e PWA instalado | todos | manual em dispositivo | BLOCKED (B-01) |
| A-15 | Nenhuma rota privada no cache do SW | G-SEC-02 | unit | NOT_RUN |

As linhas são atualizadas com SHA e comando a cada execução.
