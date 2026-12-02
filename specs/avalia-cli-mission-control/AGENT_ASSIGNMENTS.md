# Mission Control — incremento 04: atribuição e proposta de agentes

## Segurança e limites
- Flags MISSION_CONTROL_TASKS_ENABLED e MISSION_CONTROL_AGENTS_ENABLED, ambas default-off.
- Credencial exclusiva por tarefa e versão, emitida por administrador, segredo aleatório de 256 bits, armazenado somente como digest SHA-256. Não reutiliza identidade MCP com privilégios mais amplos. O executor/nome é um rótulo atribuído pelo operador, não atestação do processo.
- Token de agente não autentica API administrativa, nem JWT humano autentica superfície de agentes.
- Claim único, lease de 5 minutos, TTL total de uma hora, heartbeat, revogação e invalidade após mudança da versão da tarefa. Sem reassignment/retry nesta etapa: criar nova tarefa para novo ciclo de análise, preservando a anterior.
- Proposta textual não executável, limite 16 KiB, digest e timestamp. Nenhuma ação de negócio, acesso SQL/SSH, despacho autônomo, aprovação, ferramenta MCP ou execução de código.
- Não confundir status submitted com aprovação. Tarefa permanece ready. A interface mostra a proposta por comando de inspeção.
- O token não deve ser entregue em chat, logs, PR ou processo com credenciais administrativas. Arquivo local exclusivo 0600, transferência segura para executor isolado; ambiente de agente sem secrets de operador, SSH/DB ou outras credenciais do CLI. A segurança do host e rate limits precisam ser homologados.

## Fluxo em staging/local (IDs ilustrativos)
1. Operador cria tarefa e move para ready, consultando a versão atual.
2. Operador executa:
   `avalia mission agent-assign 7 --executor claude-code --name "Product Agent" --version 2 --credential-file /caminho/privado/assignment.token`
3. Em executor isolado, carregar token pelo mecanismo de secrets local em AVALIA_MISSION_AGENT_TOKEN; utilizar somente `avalia --json mission agent-claim`, `avalia --json mission agent-heartbeat` e `avalia --json mission agent-submit --file proposal.md`.
4. Operador consulta `avalia mission agent-show 7`, e pode revogar por `avalia mission agent-revoke 7`.
5. Nenhum comando approve/apply está disponível nesta etapa. Excluir o arquivo local após transferência e revogar quando necessário.

## Gate
Executar migrations e testes em banco isolado. Regenerar schema via Rails. Validar rate limits, isolamento dos executores, credenciais, limites de tamanho e fluxo de expiração. As origens atuais do cliente são local/prod; nenhum host staging dedicado configurado. Não habilitar produção. Próximo: plano tipado, diff, approval com identidade humana separada, binding de versão/digest e adapter de domínio; somente então execução controlada. O registro global de agentes, reatribuição, tarefas concorrentes, integração nativa IDE e paridade ActiveAdmin permanecem pendentes.
