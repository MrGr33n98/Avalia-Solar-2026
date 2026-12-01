# Spec 034 — Buyer Workspace & Native-like Messaging

Evolução da jornada do comprador em `/review-dashboard/proposals`: lista, detalhe, dez views, oito abas, comparação, chat, decisões, projeto e avaliação. A meta vale igualmente para o Web App e o PWA.

| Documento | Conteúdo |
|---|---|
| [PROMPT_MASTER.md](PROMPT_MASTER.md) | Prompt original da spec (não editar) |
| [PRD.md](PRD.md) | Problema, objetivos, escopo e não-objetivos |
| [AS_IS_GAP_MATRIX.md](AS_IS_GAP_MATRIX.md) | Gaps com evidência `arquivo:linha@SHA`, separando o confirmado das hipóteses |
| [NAVIGATION_STATE_CONTRACT.md](NAVIGATION_STATE_CONTRACT.md) | URL como fonte única, parâmetros, transições e capabilities |
| [UI_UX_NATIVE_LIKE.md](UI_UX_NATIVE_LIKE.md) | Geometria, composição adaptativa e padrões mobile/PWA |
| [MESSAGING_ARCHITECTURE.md](MESSAGING_ARCHITECTURE.md) | Motor de chat único e reconciliação REST/WS |
| [SECURITY_PERFORMANCE.md](SECURITY_PERFORMANCE.md) | Threat model, SW, metas (propostas, **não medidas**) |
| [TASKS.md](TASKS.md) | Tasks por wave, rastreadas aos gaps |
| [ACCEPTANCE_MATRIX.md](ACCEPTANCE_MATRIX.md) | Cenários de certificação e status de execução |

## Estado atual

- **W0:** discovery estático concluído sobre `e1adf21c1`.
- **W1:** slices P0 em andamento na branch `feat/spec-034-w1-navigation-integrity` (veja `TASKS.md`).
- **W2–W6:** não iniciadas.

## Regras

Não ligar flags em produção, não enviar mensagens reais, não aceitar propostas reais, não fazer merge nem deploy sem autorização. Todo resultado precisa de evidência (SHA e comando); metas não são medições.
