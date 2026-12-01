# PDR-027 — configuração de flags do Global MVP em staging

Esta alteração prepara a ativação via **CD — Staging Deploy (Manual)**. Não configura variáveis efetivas do GitHub, não dispara deploy e não modifica produção.

## Modos

- `configured` (padrão): mantém o comportamento original, incluindo as variáveis de staging previamente configuradas.
- `mvp`: compila NAV, CONTENT e ROUTES como true; Dashboard e Email false. Ativa o runtime frontend e as duas flags de prévia pública/produto no backend e worker por override Compose. Mantém geração paga, memória, escrita CLI, HTML, reviews, emails e MCP i18n desativados.
- `disabled`: recompila as cinco flags públicas false e desativa o runtime e as flags de preview. Usar este modo explicitamente para rollback de flags (não apenas configured).

## Pré-requisitos

1. Operador confirma backup restaurável e isolamento de staging, incluindo as credenciais e redes efetivas. Checkbox não substitui auditoria.
2. `STAGING_API_URL` e `STAGING_API_BASE_URL` explicitamente configuradas, com origem HTTPS idêntica e hostname dedicado (com componente staging, stage ou stg). `STAGING_SITE_URL` também deve ser staging HTTPS. Em modos MVP/disabled, o gate rejeita fallback de API para produção.
3. Secrets SSH de staging e variáveis de New Relic existentes; Docker Compose v2, Python 3 e os serviços db, redis, backend, worker, frontend provisionados em `docker-compose.staging.yml` do host.
4. DB/Redis devem usar os serviços do projeto staging; volumes de dados nomeados, não externos, sem bind mounts; não usar nomes de containers de produção. O gate conservador pode recusar topologias legítimas diferentes; não contornar sem revisão.
5. Executar workflow manual após integração e aprovação. Escolher `i18n_mode=mvp` e confirmar isolamento. A configuração temporária só é usada nesse deploy; não modifica .env. Containers podem perder overrides se recriados por comandos externos. Usar sempre o modo explícito nas próximas implantações da prévia.

## Aceite

CI, build com flags, migrations, schema, flags efetivas, smoke SSR da Home/seletor e quatro rotas internacionais noindex/nofollow. Depois homologar visual, conteúdo revisado e conversões Web/PWA manualmente. Não é um release de produção.

Em caso de falha após troca de containers, revisar logs e restaurar a imagem anterior conforme runbook; não presumir rollback automático. Para desligar prévia, executar modo disabled com novo build. Não remover migrations aditivas. Não habilitar indexação nem geração paga.

Produção permanece com configuração existente até aprovação específica após staging.
