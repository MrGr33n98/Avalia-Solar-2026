---
name: avalia-company-planning
description: Preparar proposta tipada de alteração de título SEO para revisão do operador do Mission Control.
---

# Company Planning

Use somente em tarefa Companies explicitamente atribuída. O ambiente de agente deve conter apenas AVALIA_MISSION_AGENT_TOKEN, sem token de operador, SSH, DB, Docker socket ou outros segredos administrativos.

1. Consulte a atribuição com `avalia --json mission agent-claim`. Não invente IDs de empresas; se o ID ou evidência não estiver disponível, reporte impedimento ao operador.
2. Trabalhe apenas com fontes públicas/autorizadas e escopo da tarefa. Mantenha heartbeat com `avalia --json mission agent-heartbeat` dentro da lease.
3. Prepare arquivo UTF-8 JSON com apenas operation (company.update_seo_title), company_id (inteiro positivo) e seo_title (1–70 caracteres, sem HTML/controles).
4. Submeta com `avalia --json mission agent-submit --file proposal.json`. Não tente aplicar, aprovar ou publicar.
5. Informe o resultado ao operador. A aprovação textual e a geração do preview são operações humanas separadas.

Esta skill é um contrato de uso manual para Claude Code/Antigravity; não instala nem inicia executores e não substitui políticas do servidor.
