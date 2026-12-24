# ADR 0015: Ingestão do catálogo direto em produção, sem staging, em ondas progressivas

- **Status:** aceito para implementação (2026-12-12); ativação em produção depende de PR aprovado, deploy e gates operacionais
- **Data:** 2026-12-12
- **Escopo:** ingestão dos 7.732 produtos aptos do Catalog Engine V1.1 como drafts, pelo ledger
  `SolarPanelIngestion` (ADR-0013), na VM de produção existente

## Contexto

O caminho homologado previa o piloto `staging_batch_01` em um staging isolado antes de produção. A
medição de 2026-12-12 na VM de produção (somente leitura) mostrou:

| Recurso | Valor |
| --- | --- |
| Memória | 3.915 MB no total, cerca de 545–572 MB disponíveis |
| Swap | 1.583 MB de 2.047 MB em uso |
| CPU | 2 vCPUs, load average em torno de 0,4 |
| Disco | 60 GB livres de 116 GB |
| Postgres | 13 de 100 conexões, banco com 469 MB |

O staging do template precisa de cerca de 1,5 GB, e o `infra/staging/README.md` exige ≥ 2 GB livres
para reaproveitar a VM. Reaproveitar a VM é inviável sem risco de OOM na produção.

## Decisão (responsável pelo produto, 2026-12-12)

1. **Não provisionar staging.** Sem contratação de VM, sem aumento do servidor e sem gasto adicional.
2. **Ingerir direto em produção**, somente como draft, em ondas de 20 (piloto), 100, 500, 1.000, 2.000 e o
   saldo, cada onda em lotes de até 100 produtos (`ApplyBatch::MAX_LIMIT`).
3. Publicação separada da ingestão, com homologação própria.
4. Restrições: nenhuma exclusão definitiva, nenhuma desativação de MFA, nenhum bypass de segurança,
   nenhum item em quarentena, nenhuma publicação automática e nenhuma indisponibilidade planejada.

## Gates que dependiam de staging e o que os substitui

| Gate anterior | Substituto proposto | Evidência exigida |
| --- | --- | --- |
| Staging isolado | Piloto de 20 drafts em produção, invisíveis ao público | Contagem pública de produtos inalterada (`/api/v1/sitemaps/products` `meta.count`), drafts fora do sitemap, da busca e do MCP |
| Rollback homologado | Rollback do piloto executado de verdade em produção, antes da onda de 100 | 20 arquivados pelo `RollbackRun`, auditoria e reaplicação idempotente (`already_applied`) |
| Zero escrita produtiva não autorizada | Autorização por digest do plano nas duas pontas (abaixo) e MFA de duas pessoas | Ledger com `plan_sha256`, aprovador ≠ executor, recibos por lote |

## Mudanças de política que precisam de revisão (não aplicadas)

1. **Transporte da CLI em `prod`.** Hoje `catalog_gateway.resolve_command('prod')` sempre recusa. Proposta:
   aceitar `prod` somente quando `AVALIA_CATALOG_PRODUCTION_PLAN_SHA256` é igual ao `plan_sha256` da
   requisição. Do lado do Rails, `CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN` continua exigindo o mesmo
   digest. Um digest diferente em qualquer das pontas falha fechado.
2. **Execução.** O gateway roda em container efêmero (`docker run --rm -i --memory=384m`) com a imagem já
   implantada, nunca com `rails runner` dentro do `ab0-backend`.
3. **Guarda de recursos entre lotes.** Antes de cada lote, a CLI lê `MemAvailable` e o swap da VM. Ela
   para a onda se a memória disponível ficar abaixo de 300 MB, se o swap livre ficar abaixo de 200 MB ou
   se `/health/liveness` falhar. Retomar exige nova chamada de `resume` com MFA.

## Pré-requisitos encontrados no preflight

1. A ativação de TOTP do `/admin` estava quebrada (rota e 4 defeitos encadeados). A correção está no
   PR #418.
2. As chaves `ACTIVE_RECORD_ENCRYPTION_*` não existem em produção: não há variáveis no container e o
   `credentials.yml.enc` foi removido do repositório. Sem elas, o `OperatorMfa` responde
   `MFA_UNAVAILABLE`. Gerar as três chaves exige autorização, e elas precisam ser guardadas também fora
   da VM. Se forem perdidas, os segredos TOTP precisam ser recadastrados.
3. O login do `/admin` não exige OTP mesmo com `otp_required_for_login`. O gate da ingestão não depende
   disso, mas a correção fica registrada como pendência de segurança.

## Riscos residuais aceitos

- **Sem ensaio prévio:** o primeiro uso real do ledger acontece em produção. Mitigação: piloto de 20
  produtos, rollback real antes de crescer e ondas progressivas.
- **Memória apertada:** a VM já usa swap. Um gateway efêmero adiciona até 384 MB. Mitigação: limite de
  memória no container, guarda de recursos entre lotes e execução fora do horário de pico.
- **Backup:** o dump diário (03:17 UTC, enviado ao Spaces) é a única recuperação além do rollback lógico.
  A restauração nunca foi ensaiada. Antes do piloto, é preciso um dump manual sob demanda.
- **Marcas:** só a Restar Solar será decidida para o piloto. As demais 635 entidades seguem bloqueadas até
  a decisão humana, e nenhum produto delas entra.

## Autorização temporária por onda

Para evitar qualquer entrada de senha ou TOTP na CLI/cron, a interface `/admin/catalog_ingestion_authorizations`
emite e prepara uma autorização temporária para uma onda exata. MFA permanece obrigatório nas duas etapas
administrativas e é validado com a identidade de cada pessoa.

- O aprovador e o operador são `AdminUser` distintos. O operador precisa ter TOTP cadastrado.
- O aprovador autentica no Admin com senha + TOTP e envia o plano; o servidor recalcula o digest e emite o
  token aleatório. O token bruto é baixado uma única vez como arquivo JSON, com `Cache-Control: no-store`,
  para instalação controlada no executor. O servidor armazena somente SHA-256 do token; o arquivo da CLI
  permanece regular `0600`, em diretório `0700`. O token nunca aparece no Ledger, logs ou saída CLI.
- A concessão vincula ambiente, execução, digest SHA-256 do plano, operador, ações (`apply`/`resume`) e lista
  exata de 1 a 100 IDs de origem. A concessão expira em 30 minutos, não pode sobrepor outra concessão ativa
  para os mesmos itens e pode ser revogada pelo aprovador com MFA.
- O operador distinto localiza a autorização atribuída a si no Admin, confirma o aceite com sua própria
  senha + TOTP e registra o claim no Ledger antes de qualquer chamada CLI. A CLI e o cron só aceitam ondas
  já autenticadas; nunca solicitam nem transportam senha/TOTP. Reuso por outro operador, plano, ambiente,
  ação, escopo ou depois da expiração/revogação falha fechado. Interrupções e retomadas não exigem outro MFA.
- A autorização é consumida e auditada por lote. O kill switch, limites de recurso, fail-fast, transações por
  item, idempotência e segregação existentes continuam ativos. Revogação bloqueia novos lotes; a transação
  do item já iniciada termina ou falha atomicamente antes do próximo item.
- Em produção, `approve` pela CLI é recusado e `apply`/`resume` exigem o arquivo de onda já emitido e aceito.
  Operações sem onda permanecem submetidas ao MFA original fora desse fluxo. Login administrativo e demais
  operações sensíveis não são alterados. A concessão não aprova marcas, não retira itens de quarentena e não publica
  produtos: ingestão permanece em draft; publicação exige o fluxo separado de moderação.

### Alternativas consideradas

1. Solicitar MFA pelo terminal ou repetir a autenticação a cada lote: rejeitada por causar timeouts e
   Broken pipe no gateway e por não funcionar com cron.
2. Token de longa duração ou autorização sem vínculo de operador/digest: rejeitada por ampliar o impacto de
   roubo/replay e permitir uso fora da onda revisada.
3. Desativar MFA ou editar o Ledger/banco para registrar aprovação: rejeitada; quebraria identidade, auditoria
   e segregação.

### Threat model e controles

O risco principal é roubo, replay ou uso fora de escopo do token. Mitigações: MFA do aprovador na emissão e
MFA do operador no aceite, segredo aleatório de alta entropia, persistência somente do digest no servidor,
download sem cache, arquivo local com permissões estritas, comparação constante, operador e aprovador
distintos, escopo exato por IDs, digest/plano/ambiente/ações vinculados, expiração curta, revogação, claim
único auditado, advisory lock para um gateway simultâneo, kill switch e fail-fast. A autorização não protege
uma estação local já comprometida; revogue a onda e remova o arquivo local nesse caso. Eventos de concessão,
claim, uso e revogação são registrados no Ledger sem conter token, senha ou TOTP.

### Consequências e gates

O contrato só fica ativo após testes RSpec/Pytest, migração pelo deploy homologado, CI obrigatório verde e
revisão do PR. Antes do merge, o fluxo permanece indisponível em produção. A concessão de cada onda deve
ser emitida por responsável autorizado e referenciar somente os itens já aprovados para ingestão. A
concessão W0 deve conter exatamente os 20 IDs do piloto; digest de plano contendo outros itens não amplia
esse escopo.
