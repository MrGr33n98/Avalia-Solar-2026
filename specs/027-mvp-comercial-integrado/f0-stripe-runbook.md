# F0 — Runbook Stripe + Admin (preços por período)

**Data:** 27/11/2026 · **Status:** Concluído com sucesso em produção via SSH · **Tarefas:** T001, T002 (`tasks.md`)

## Estado dos Planos em Produção (Aplicado e Verificado em 27/11/2026)

| ID | Plano | Produto Stripe | Price ID 6 meses (R$) | Price ID 12 meses (R$) | Exibir no /pricing |
|---|---|---|---|---|---|
| **1** | Plano Free | — | — | — | Sim (`true`) |
| **2** | Essential | `prod_Uc2Dia8bQ5UFNU` | `price_1U5HEBAyddIZ7JJT2g5qrXKv` (R$ 330) | `price_1U5HEBAyddIZ7JJTQ5obUkFq` (R$ 590) | Sim (`true`) |
| **3** | Plano Pro | `prod_UawvDi3Twhl94S` | `price_1U5HJBAyddIZ7JJTRT2265bB` (R$ 840) | `price_1U5HJBAyddIZ7JJTQKtHgyYx` (R$ 1.500) | Sim (`true`) |
| **4** | Plano essencial 6m (Legado) | `prod_Uc2Dia8bQ5UFNU` | *(limpo / nil)* | *(limpo / nil)* | **Não (`false`)** |

Auditorias geradas no banco (`PlanConfigurationAudit` IDs 5, 6, 7) registrando todas as alterações com snapshots de `before_state`, `after_state` e justificativas.

## Passos
1. **Stripe:** abrir cada preço "— 6 meses" e "— 12 meses" (17/08) e copiar o `price_…`.
2. **Admin `/admin/plans`:**

| Plano | Campo 6 meses | Campo 12 meses |
|---|---|---|
| 2 · Essential | Essencial — 6 meses (R$ 330) | Essencial — 12 meses (R$ 590) |
| 3 · Pro | Pro — 6 meses (R$ 840) | Pro — 12 meses (R$ 1.500) |
| 4 · Essencial 6 meses | apagar | apagar + desmarcar "Exibir no /pricing" |

   Preencher o motivo: "Separar preços de 6 e 12 meses (auditoria 27/11)".

   **Ordem:** limpar primeiro o plano 4. Depois do deploy da T010, o admin recusa um price ID que já esteja em outro plano ou repetido nos dois campos do mesmo plano.
3. **Opcional:** arquivar (não excluir) os 4 preços que sobram, depois de trocar o preço padrão do produto.
4. **Teste sem cobrar:** iniciar o checkout das 4 combinações e parar na tela do Stripe. Esperado: R$ 330/6m, R$ 590/ano, R$ 840/6m + setup R$ 499, R$ 1.500/ano + setup R$ 499.

## Por que limpar o plano 4
`Billing::SubscriptionSyncService` descobre o plano por `Plan.find_by(stripe_price_id_monthly|yearly: price_id)`. O mesmo ID em dois planos deixa a resolução ambígua; um ID sem nenhum plano faz uma assinatura nova cair no Free.

## Pontos abertos revelados pelo Stripe
- WEG (372), GoodWe (944) e Kaju (1137) estão no Pro **sem assinatura no Stripe**: plano atribuído manualmente. Registrar se é cortesia (com prazo) ou cobrança fora do Stripe.
- A descrição do Essencial no Stripe promete "selo visual de integradora verificada", mas o selo depende de verificação manual (D3). Ajustar o texto para "após verificação".
- **D2 pendente:** o Essencial unificado inclui `leads_marketplace`? O plano 2 diz não, o plano 4 diz sim; os recursos do plano 2 passam a valer para os dois períodos.
