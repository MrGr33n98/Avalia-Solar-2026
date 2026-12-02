# Mission Control — Admin Parity e operações agentic

Status: fase inicial, somente leitura. Base auditada: 50ed8a9f950a83e9a8a81c2bd7af7c37926f9239.

## Discovery

- CLI Python 0.15.0, Click, Rich, Prompt Toolkit (Spec 035), registry derivado da árvore Click.
- 103 arquivos Ruby sob AB0-1-back/app/admin (inclui hubs/páginas; não equivale a 103 recursos).
- Testes existentes exigem >=480 comandos e >=60 grupos; contagem real deve ser medida em runtime.
- Governance já tem tools, auth, context, policy, plan e audit. Risco extraído de help não é autorização; comandos sem classificação podem aparecer como R0.
- O CLI legado tem acesso SQL/SSH e Plan/Apply. A política existente permite mutações R2 sem aprovação humana. Não disponibilizar essas credenciais a executores de IA.
- O relatório atual tools.coverage compara comandos com tabelas, não comprova equivalência de ações ActiveAdmin.

## Entrega desta PR

- avalia mission open: navegação por teclado em modo somente leitura.
- avalia mission dashboard [--live]: inventário real e filas agregadas.
- avalia mission kanban [--live]: contagens de claims, reviews e pending changes via founder.briefing; não confundir filas com tarefas persistentes.
- avalia mission commands --query ...: catálogo informativo, sem executar comandos nem autorizar agentes.
- avalia --json mission kanban: saída estruturada; sem backend por padrão.
- Reutiliza tema institucional azul/amarelo solar existente, com suporte NO_COLOR. Sem nova dependência, VM ou frontend.

## Backlog e gates

| Épico | Entrega | Aceite |
| --- | --- | --- |
| MC-01 | Inventário de ações ActiveAdmin, inclusive custom/batch | matriz ação x comando x serviço x policy x teste, exceções explícitas |
| MC-02 | API Rails de operações e identidades | escopos por agente, sem SSH/SQL, deny by default, credenciais revogáveis |
| MC-03 | Task Engine persistente | estados, dependências, leases atômicos, retries, logs e artefatos |
| MC-04 | Aprovação humana | hash do plano, versões, ambiente, expiração, identidade, prevenção de replay e autoaprovação |
| MC-05 | Kanban TUI completo | cards de tarefas reais, inspector, diff, aprovação/rejeição, filtros, status e logs |
| MC-06 | Claude Code e Antigravity | adapters testados e skill; agentes só recebem credenciais da API escopada |
| MC-07 | Paridade funcional | Companies, Products, Categories primeiro; demais recursos descobertos depois |
| MC-08 | Workflows, limites e auditoria | orçamento, kill switch, idempotência, observabilidade, scheduler |
| MC-09 | Release | testes, staging, benchmark, autorização explícita para produção |

## User stories críticas

- Como operador, quero consultar filas e descobrir comandos sem disparar operações.
- Como administrador, quero aprovar ou rejeitar propostas antes de qualquer escrita de negócio.
- Como agente, quero assumir uma tarefa autorizada, anexar evidências e solicitar aprovação, sem acesso ao banco.
- Como administrador, quero acompanhar progresso, custo, falha e histórico no Kanban.
- Como mantenedor, quero impedir regressões na paridade e autorização em CI.

## Política

Agentes só propõem alterações; o servidor valida e executa o plano aprovado. A TUI nunca é a fronteira de autorização. Não habilitar automações pagas ou flags críticas. R0/R1 não substituem autorização. Sem alterações diretas em main, sem deploy nesta fase.

## Validação

```bash
cd tools/avalia-cli
python -m pip install -e '.[dev]'
python -m pytest cli_anything/avalia/tests/test_mission_control.py cli_anything/avalia/tests/test_spec035_ui_and_shell.py
avalia mission open
avalia --json mission dashboard
```

A homologação live exige ambiente e credenciais de operador; o modo offline não inventa contagens. Os testes mockam o backend e não alteram dados de produção.
