# Homologação em staging — bloqueada por falta de isolamento comprovado (10/12/2026)

A autorização condicionava a execução à prova de isolamento de PostgreSQL, Redis, API e storage em relação à produção. A prova não foi obtida, então **nenhuma escrita foi feita**.

| Verificação | Evidência | Resultado |
|---|---|---|
| Workflow `cd-staging.yml` | Exige os secrets `STAGING_SSH_HOST/USER/KEY`, ausentes no repositório e no environment `staging`. 2 execuções, ambas `cancelled` | Staging não provisionado |
| DNS `staging.avaliasolar.com.br` | Não resolve; HTTP sem resposta | Inexistente |
| Fallback de API | `NEXT_PUBLIC_API_URL` cai para `https://api.avaliasolar.com.br` quando `vars.STAGING_API_URL` não existe, e ela não existe | **Fallback para produção** |
| Gate de isolamento do Compose | Só roda quando `i18n_mode != configured`. No modo padrão, DB/Redis não são verificados | Lacuna |
| `mcp-staging` (alternativa) | `mcp-staging.avaliasolar.com.br` resolve para `64.225.59.107`, o mesmo IP de `avaliasolar.com.br` e `api.avaliasolar.com.br`. O deploy usa os secrets `SSH_HOST` de produção | Mesma VM de produção (risco de OOM registrado) |
| `mcp-staging`: DB/Redis | Containers e volumes próprios (`postgres_staging_data`, `redis_staging_data`, rede interna) | Isolados |
| `mcp-staging`: storage | `RAILS_ENV=production` + `.env` do servidor. O bucket padrão é o de produção (`avalia-solar-assets`) se não for sobrescrito. O `.env` de produção não foi lido | Não comprovado |
| `mcp-staging`: ledger | `Rails.env.production?`, então a escrita exigiria `CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN` | Usaria o gate de produção |

Administradores de staging: não identificados, porque não existe ambiente para consultar. Nenhuma identidade foi criada nem reutilizada.

## Para destravar (decisão de infraestrutura)
1. Provisionar uma VM de staging dedicada, com `docker-compose.staging.yml` e os secrets `STAGING_SSH_*`, `vars.STAGING_API_URL` e `vars.STAGING_SITE_URL`.
2. Usar um bucket Spaces próprio (`SPACES_BUCKET` de staging) ou `ACTIVE_STORAGE_SERVICE=local`.
3. Tornar o gate de isolamento do `cd-staging.yml` incondicional e remover o fallback da API de produção.
4. Criar dois `AdminUser` reais em staging, um aprovador e um operador.
5. Executar o `COMMANDS.md` do pacote v1 (lote SoliTek, 20 itens).
