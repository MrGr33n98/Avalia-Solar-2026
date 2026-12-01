# Spec 034 — PRD

## Problema

O comprador recebe propostas de várias empresas, mas a jornada é inconsistente:

- No modo MVP, a navegação não leva a Propostas nem ao Chat (G-NAV-01).
- Deep links abrem telas vazias (G-NAV-06).
- Há seleções silenciosas de projeto e de proposta (G-NAV-08/09).
- Os formulários enviam dados que o comprador não escolheu: notas 5 automáticas e potência de 8,5 kWp (G-REV-01, G-REQ-01).
- O chat embutido é uma caixa de 650 px dentro de uma página que rola (G-CHAT-01).

## Objetivos

1. Comprador elegível alcança Propostas e Chat pela navegação real, igual no Web App e no PWA.
2. A URL descreve fielmente o que está na tela (refresh, voltar e deep link funcionam).
3. Nenhum dado comercial ou avaliativo é enviado sem escolha explícita do comprador.
4. O chat é imersivo no mobile: timeline como único scroll e composer sempre visível.
5. Existe um único motor de mensageria, sem perda nem duplicação de mensagens nos testes.

## Não-objetivos

- Desligar `REVIEWS_ONLY_MVP` ou reativar Creator/Social.
- Criar um terceiro motor de chat.
- Prometer entrega offline de mensagens.
- Inventar presença online, confirmação de entrega ou de leitura.

## Público

Comprador (`review_user`, confirmado e ativo), com propostas vinculadas por `buyer_user_id` ou pelo e-mail do lead.

## Métricas de sucesso (propostas, ainda sem baseline)

Veja `SECURITY_PERFORMANCE.md`. O baseline está bloqueado (B-02) até haver acesso a staging/RUM.

## Decisões em aberto (produto)

| ID | Decisão | Opções |
|---|---|---|
| D-01 | Quando ligar `NEXT_PUBLIC_BUYER_PROPOSALS_ENABLED` em produção | Após a certificação W1 em staging. É variável de build: exige `ARG` no `Dockerfile.frontend` e `--build-arg` no `cd-production.yml`, que ainda não estão ligados |
| D-02 | Favoritar proposta: criar contrato de backend ou descartar a feature | Removido do front até a decisão |
| D-03 | Visibilidade de avaliação (pública/privada) | Hoje não existe no backend; removido do front |
