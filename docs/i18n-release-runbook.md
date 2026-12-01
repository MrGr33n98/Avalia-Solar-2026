# Avalia Solar Global — runbook de implantação

## Gate de release

Este PR não é uma tradução integral da plataforma. Publicar a infraestrutura em produção não equivale a ativar todos os idiomas. Não fazer bypass de CI ou de aprovação do ambiente. Confirmar CI do SHA exato, staging, backup PostgreSQL restaurável, saúde dos containers e espaço/memória antes de merge. O CD de produção existente usa CI de main, imagem por SHA, migration, contrato de schema, smoke e rollback de imagens. As migrations 20261201090000–20261201090500 são aditivas. Não fazer rollback destrutivo das tabelas com traduções reais.

## Build

As cinco variáveis NEXT_PUBLIC_I18N_* são compiladas no Dockerfile.frontend. O CD de staging usa STAGING_NEXT_PUBLIC_I18N_*; produção usa NEXT_PUBLIC_I18N_* no GitHub Actions. Valores ausentes mantêm false. Alteração de flags públicas exige novo build de imagem; alteração no .env em runtime não reescreve o bundle.

## Ativação em etapas

1. Implantar infraestrutura com flags false. Verificar migrations, schema e smoke sem tradução; validar rotas pt-BR, login, orçamento, CRM e MCP.
2. Staging: habilitar NEXT_PUBLIC_I18N_NAV_PREVIEW e NEXT_PUBLIC_I18N_CONTENT_PREVIEW; validar seletor e navegação Web/PWA nos cinco idiomas. Backend: LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED e LOCALIZED_CONTENT_PRODUCT_API_ENABLED somente após testes. Não usar API de produção como fallback de staging para escrita.
3. Ativar I18N_PUBLIC_ROUTES_PREVIEW_ENABLED no runtime frontend e NEXT_PUBLIC_I18N_ROUTES_PREVIEW no build; prévias noindex, no-store, canonical original. Verificar 404 para conteúdo não aprovado.
4. Dashboard/e-mail: NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW e NEXT_PUBLIC_I18N_EMAIL_PREFERENCE_ENABLED no build; LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED no backend/worker. Usar destinatários de teste.
5. Curadoria: LOCALIZED_CONTENT_ADMIN_ENABLED; habilitar HTML manual após auditoria. MCP_PUBLIC_LOCALIZATION_ENABLED somente após validar contratos e tamanho do payload.
6. Manter LOCALIZED_CONTENT_CLI_WRITE_ENABLED, LOCALIZED_CONTENT_GENERATION_ENABLED e LOCALIZED_CONTENT_MEMORY_ENABLED desligadas até homologar acesso, revisão e orçamento. Não há preço real configurado. Não ativar geração por mera solicitação de implantação.
7. Indexação definitiva: ainda não implementada. Exige páginas integrais, traduções efetivas, hreflang recíproco, sitemaps e aprovação editorial.

## Evidência e rollback

Registrar SHA do merge, run CI de main, run CD, SHA de imagens, migrations aplicadas, HTTP status e smoke pt-BR e preview. Se houver regressão: desligar flags de backend/runtime, restaurar imagens anteriores conforme CD e manter tabelas aditivas. Desligar flags de build exige reimplantar imagem com false. Não marcar release concluído sem verificar produção.

## Limitações

Acesso ao ambiente real, configurações GitHub e SSH não foram verificados. Não executar comandos de escrita, seeds, tradução paga, mudança de variáveis ou deploy neste runbook sem confirmação operacional. Não há cobertura real do catálogo nem homologação integral ainda.
