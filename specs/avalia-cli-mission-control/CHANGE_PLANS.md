# Mission Control — incremento 06: plano tipado e diff real

## Escopo
Primeiro adapter administrativo: company.update_seo_title. Campo seo_title consta no permit_params do ActiveAdmin. O adapter só aceita JSON estrito (chaves operation, company_id, seo_title; sem duplicatas, sem campos arbitrários; título de 1 a 70 caracteres, sem controles ou HTML). A tarefa deve pertencer a Companies e a proposta precisa ter sido revisada e aceita.

## Contrato
- POST /api/v1/admin/mission_control_tasks/:task_id/change_plan: cria preview persistente, idempotente para o mesmo snapshot, sem efeitos no catálogo. Requer versão e digest da proposta.
- GET do mesmo endpoint: retorna diff persistido, hash e indicador de atualidade; não altera registro.
- Bind de tarefa, atribuição, revisão, proposal SHA-256, empresa, updated_at e valor anterior. Expiração de 30 minutos, limitada à janela de revisão. Um plano por atribuição. Alteração no registro/tarefa, revogação ou expiração invalida a indicação de atualidade.
- Não é validação integral do domínio: callbacks e efeitos externos do modelo Company ainda precisam ser avaliados para um futuro apply. A futura execução deverá revalidar tudo sob locks, com autorização separada, autenticada e consumo idempotente.
- Todas as flags anteriores e MISSION_CONTROL_PLANS_ENABLED devem estar explicitamente true. Padrão OFF. Não habilitar em produção.
- Não confundir Rails.env com identificação independente de staging; configuração de origem e ambiente continua pendente.

## Exemplo ilustrativo de proposta do agente
```json
{"operation":"company.update_seo_title","company_id":123,"seo_title":"Empresa solar | Avalia Solar"}
```

## Comandos (operador isolado)
```bash
avalia mission proposal-queue
avalia mission agent-show 7
avalia mission proposal-review 7 --decision accepted --version 2 --digest HASH --reason "Revisado"
avalia mission plan-build 7 --version 2 --proposal-digest HASH
avalia mission plan-show 7
avalia --json mission plan-show 7
avalia mission open
```
IDs e hashes ilustrativos. A aba Planos consulta por ID de tarefa. Nenhuma operação de aplicação ou aprovação de execução existe nesta entrega. Não compartilhar token de operador com agente.

## Release
PR #280 consolidada contra main, com conflitos de dois arquivos reconciliados com a versão exata da fundação. A PR deste incremento depende da #280. Reexecutar CI geral, contratos Python e Rails, migrations em DB isolado, regenerar schema via Rails e revisar segurança. Sem deploy/flags em produção.

## Próximos gates
Autenticação reforçada do aprovador, autorização do plano exato, lock e execução transacional/compensação, auditoria de efeitos de Company, rate limits e isolamento de executores. Ampliar adapters e cobertura ActiveAdmin somente após o primeiro fluxo aprovado.

## Correção CI #281
O preview utiliza a formatação de título do domínio SeoStandardizable (incluindo sufixo/truncamento), rejeita títulos cujo resultado não seja idempotente e não salva Company. O parser lê explicitamente um objeto JSON plano com três pares escalares e rejeita chaves duplicadas após decodificação, sem depender de callbacks de Hash ou opções vulneráveis da versão do parser. Ainda é necessário avaliar demais callbacks antes de qualquer apply.
