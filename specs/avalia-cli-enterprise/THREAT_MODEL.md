# Threat Model — Avalia Solar CLI & Mission Control

| Ameaça | Vetor | Mitigação Implementada | Teste Verificado |
|---|---|---|---|
| Dispatch arbitrário de métodos/SQL | Proposta de agente forjada | Catálogo fechado `TypedAdapters` + `SafeJsonParser` + `SchemaValidator` | `mission_control_enterprise_adapters_spec.rb` |
| Escalonamento de privilégio por agente | Token `mc_agent_*` em rotas admin | Escopo isolado em `AgentController` + rejeição em `BaseController` e CLI | `mission_control_security_spec.rb` |
| Replay de código MFA TOTP | Reutilização de código na janela de 30s | Coluna `mission_control_otp_consumed_at` sob row lock (`AdminUser.lock`) | `mission_control_change_plans_spec.rb` |
| TOCTOU / Alteração concorrente | Registro alterado entre preview e apply/rollback | `record_updated_at` + `lock_version` + `stale_record_detected` | `mission_control_security_spec.rb` |
| Upload malicioso / Path traversal / Decompression bomb | Arquivo `.exe`/script disfarçado de `.png` ou `../../` | `MediaEngine`: magic bytes, `File.basename`, dimensões máximas, quarentena | `mission_control_engines_spec.rb` |
| Terminal injection na TUI | Sequências ANSI em nomes cadastrados | Sanitização `_safe()` removendo caracteres não imprimíveis | `test_enterprise_mission.py` |
| Execução de código em YAML / Cron | YAML malicioso ou disparo duplicado | `YAML.safe_load`, operações allowlisted, Redis lock `NX EX`, kill switch | `mission_control_engines_spec.rb` |
| Vazamento de segredos para subprocessos de IA | Env vars herdadas pelo runtime Claude/Antigravity | `BaseRuntimeAdapter.sanitized_env` remove operator/DB/MFA/billing secrets | `test_enterprise_mission.py` |

