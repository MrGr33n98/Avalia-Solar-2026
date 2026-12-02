# Workflow Engine (`MissionControl::WorkflowEngine`)

- Workflows declarativos versionados (`name`, `version`, `enabled`, `trigger_type`, `steps_schema`).
- Parser seguro via `YAML.safe_load` sem classes/símbolos arbitrários.
- Validação estrutural de grafo DAG (detecção de ciclos e referências desconhecidas no model `MissionControlWorkflow` e ordenação topológica em `WorkflowEngine.topological_sort`).
- Somente operações allowlisted de diagnóstico/auditoria/criação de propostas (`companies.audit`, `products.audit`, `categories.audit`, `reviews.audit`, `seo.audit`, `media.duplicates`, `analytics.buyer_intent_audit`, `mission.create_proposals`, `mission.request_human_review`).
- Mutações sensíveis nunca herdam aprovação automática de workflows.

