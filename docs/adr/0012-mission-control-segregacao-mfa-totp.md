# ADR 0012: Segregação de funções e MFA TOTP de produção no Mission Control

- **Status:** aceito
- **Data:** 2026-12-11
- **Escopo:** Mission Control / Bulk Operations Engine (aprovação, execução, worker e rollback de lotes)

## Contexto

O Bulk Engine (#398) exigia flags por estágio, kill switch, TTL de aprovação e operador explícito, mas:

1. **Não havia segregação.** A identidade do operador era um único `MISSION_CONTROL_OPERATOR_USER_ID`, usado para
   aprovar e para executar. Nada impedia que o criador aprovasse ou que o aprovador executasse.
2. **Não havia MFA de produção.** O único verificador era o `LocalOperatorMfa`: uma seed global em variável de
   ambiente, que só funciona com `MISSION_CONTROL_LOCAL_APPLY_ENABLED`. Em produção, toda aprovação era recusada.
3. **O 2FA dos admins estava incompleto.** O `AdminUser` declara `:two_factor_authenticatable` (`devise-two-factor`
   5.1), mas `admin_users` não tinha `otp_secret`, `consumed_timestep` nem `otp_required_for_login`, e o Active
   Record Encryption não estava configurado. Sem essas colunas, o cadastro de 2FA dos admins não tem onde gravar
   a seed.

## Decisão

1. **Papéis explícitos e disjuntos.**
   - O operador (executor) continua sendo `MISSION_CONTROL_OPERATOR_USER_ID`.
   - Os aprovadores ficam em `MISSION_CONTROL_APPROVER_USER_IDS`.
   - Se as listas se sobrepõem, o resultado é `SEGREGATION_ROLES_OVERLAP`. Se não há aprovadores, é
     `APPROVERS_NOT_CONFIGURED`.
2. **Segregação por lote.**
   - O criador não aprova: `SEGREGATION_CREATOR_CANNOT_APPROVE`.
   - O aprovador não executa nem faz rollback: `SEGREGATION_APPROVER_CANNOT_EXECUTE`.
   - O worker reaplica as mesmas regras no momento da execução.
3. **Obrigatória em `RAILS_ENV=production`**, o que inclui o staging. Fora dele, só vale com
   `MISSION_CONTROL_SEGREGATION_REQUIRED=true`. Isso preserva o fluxo local de um único operador, coberto pelos
   specs existentes.
4. **MFA de produção com TOTP por admin (`OperatorMfa`).**
   - O código vem do próprio admin que age, vinculado de User para AdminUser pelo e-mail.
   - Exige senha e código de 6 dígitos, cadastrados pelo fluxo de 2FA do admin.
   - A seed fica em `otp_secret`, criptografada pelo Active Record Encryption.
   - O consumo é único por janela (`consumed_timestep`).
   - Tudo falha fechado:
     - sem AdminUser, sem 2FA obrigatório ou sem seed: `MFA_NOT_ENROLLED`;
     - código ou senha inválidos, ou replay: `MFA_FAILED`;
     - sem chaves de criptografia: `MFA_UNAVAILABLE`.
   - A seed local nunca é aceita em produção.
5. **Migration reversível** com as três colunas do `devise-two-factor`. O `schema.rb` da `main` já está defasado
   em relação às migrations e o CI roda `db:schema:load db:migrate`, por isso só a migration é versionada, como
   no ledger (#394).
6. **Chaves de criptografia** vêm apenas de `ACTIVE_RECORD_ENCRYPTION_*` ou das credenciais. Chaves fixas e
   públicas existem só em dev/test.

TOTP foi escolhido como solução inicial porque já está no stack (`rotp`, `devise-two-factor`), não depende de
serviço externo e cobre o MVP. WebAuthn ou passkeys ficam como evolução futura, sem compromisso nesta decisão.

## Consequências

- Operar em produção ou staging exige pelo menos **duas pessoas**: um aprovador e um operador, cada um com 2FA
  cadastrado.
- **Bloqueio externo**: gerar e guardar as três chaves `ACTIVE_RECORD_ENCRYPTION_*` no secret store do ambiente
  e cadastrar o 2FA dos admins aprovador e operador. Até lá, o MFA responde `MFA_UNAVAILABLE` ou
  `MFA_NOT_ENROLLED`, recusando por padrão.
- O ledger de ingestão de produtos já tinha segregação própria (`SEGREGATION_REQUIRED`: quem aprova o run não
  aplica) e não muda.

## Adendo 1 (11/12/2026): RecoveryEngine e revogação

- O rollback por compensação (`RecoveryEngine.approve_rollback!` e `apply_rollback!`) passa a seguir o
  mesmo contrato do Bulk Engine:
  - kill switch;
  - aprovador declarado, diferente de quem criou o plano;
  - operador declarado, diferente de quem aprovou;
  - aprovação com validade (`approved_at`, migration reversível) e TTL `MISSION_CONTROL_APPROVAL_TTL_MINUTES`;
  - MFA R4 por `BulkGovernance.verify_mfa!`, que usa o `OperatorMfa` em produção e grava o AdminUser que confirmou;
  - `lock` do plano com nova checagem de status dentro da transação, contra aplicação concorrente.
- O `apply_rollback!` continua restrito aos ambientes em que existe `ApplyChangePlan` (dev/test). O
  contrato foi unificado, mas a superfície de produção não foi ampliada.
- **Revogação** (Bulk Engine e RecoveryEngine): com segregação, a aprovação deixa de valer
  (`APPROVAL_REVOKED`) se o aprovador perder o papel de admin ou sair de `MISSION_CONTROL_APPROVER_USER_IDS`
  antes da execução. O worker reaplica a regra.
- O controller de recovery devolve os códigos de bloqueio da governança com status 403.
