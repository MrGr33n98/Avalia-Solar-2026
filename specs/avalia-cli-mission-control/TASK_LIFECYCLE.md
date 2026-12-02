# Mission Control — incremento 03: planejamento e Kanban persistente

## Entrega
- Estados de planejamento: backlog, planning, ready, blocked, cancelled. Ready significa pronto para revisão, não autorizado para execução.
- Transições exclusivamente por operador admin autenticado e flag MISSION_CONTROL_TASKS_ENABLED, desligada por padrão.
- Controle otimista por lock_version e lock de linha. Versão obsoleta retorna 409. Estado e evento são gravados na mesma transação.
- Histórico append-only pela camada de aplicação, com ator real, motivo e versão. Sem endpoint de edição ou exclusão. Não equivale a log imutável contra DBA.
- Filtros por departamento/estado, paginação, inspector com últimas 100 transições.
- TUI de quatro telas: filas, comandos, tarefas e aprovações. R carrega dados explicitamente; não despacha ações.
- Kanban real em cinco colunas a partir de 150 caracteres; layout empilhado abaixo disso. Contagens por página, não totais globais.

## Comandos
```bash
avalia mission board --department products
avalia mission tasks --status planning
avalia mission task-show 7
avalia mission task-move 7 --to planning --version 0 --reason "Preparar auditoria"
avalia --json mission board
avalia mission open
```
IDs e versões acima são ilustrativos. Usar somente registros existentes e versão retornada pelo servidor. Nenhuma operação de negócio é executada.

## Aceite e limites
- Usuário anônimo/comum não pode movimentar tarefas.
- Não aceitar running, approved, executed ou done nesta fase.
- Transição antiga não repete evento.
- Histórico identifica o ator autenticado, não um campo enviado pelo cliente.
- Sem credenciais de operador em agentes.
- Migrations em banco isolado; schema regenerado pelo Rails na homologação. Rollback da restrição exige que não existam tarefas em estados além de backlog; não apagar registros para forçar rollback.
- Testes de API, cliente e renderização no CI. Não habilitar flag ou produção sem gates.

## Próxima etapa
Identidades de agentes escopadas, claim/lease e propostas de plano sem efeitos externos; depois vínculo com a aprovação MCP existente e execução de domínio idempotente. A paridade ActiveAdmin permanece não mensurada.
