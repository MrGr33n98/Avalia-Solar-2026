# Incremento 07 — readiness e inventário administrativo

## Entrega
- GET administrativo e default-off: /api/v1/admin/mission_control_diagnostics/readiness e /inventory.
- CLI: avalia mission readiness; avalia mission admin-inventory --query companies; saída JSON.
- Inventário derivado das rotas reais Rails admin/*, incluindo candidatas custom. Rotas são candidatas, não cobertura funcional. Ações em lote, parâmetros de formulários, escopos e políticas exigem auditoria adicional.
- Readiness identifica tabelas, flags, campos OTP, configuração explícita da associação de aprovador (User da API vs AdminUser do ActiveAdmin) e identificação de ambiente. Nenhum segredo, nenhum OTP, nenhum ID de usuário é retornado. A configuração da associação ainda não é autenticação reforçada.

## Bloqueio crítico
AdminUser usa devise-two-factor 5.1.0. O schema versionado contém two_factor_secret/two_factor_enabled, mas não otp_secret/consumed_timestep/otp_required_for_login. Verificar schema real em staging, estratégia de migração de credenciais, chaves de Active Record Encryption e login/replay antes de qualquer integração de MFA. Não copiar secrets legados, desativar 2FA ou presumir que os registros User e AdminUser são equivalentes. Não alterar autenticação legada sem PR específica e homologação.

## Configuração proposta (somente diagnóstico)
MISSION_CONTROL_DIAGNOSTICS_ENABLED default-off.
MISSION_CONTROL_APPROVER_USER_ID e MISSION_CONTROL_APPROVER_ADMIN_USER_ID são IDs de vínculo explicitamente provisionado por operador autorizado; nunca inferir por email.
MISSION_CONTROL_DEPLOYMENT_ID deve identificar o ambiente de forma inequívoca. Ainda não é usado para autorizar execução.

## Gates remanescentes
Step-up real, rate limit durável, plano autorizado consumível uma vez, execução com locks e callbacks auditados, isolamento dos executores, autorização por domínio, inventário de batch actions, matriz de testes de paridade e homologação. production_ready e execution_enabled permanecem false por construção. Nenhuma alteração de negócio nesta PR.
