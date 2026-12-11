# Staging isolado — provisionamento e verificação

Estado em 2026-12-10: **não existe staging isolado comprovado**. Os secrets `STAGING_SSH_*` não estão
configurados, `staging.avaliasolar.com.br` não resolve e as execuções do `cd-staging` foram canceladas.
O `mcp-staging` roda na mesma VM de produção (64.225.59.107) com `RAILS_ENV=production`; banco e Redis
são próprios, mas o storage e as integrações externas nunca foram comprovados como isolados.

## O que este diretório entrega

| Artefato | Papel |
| --- | --- |
| `docker-compose.staging.yml` | Projeto Compose `avalia-solar-staging`: volumes, rede e containers próprios; DB/Redis sem portas; app só no loopback; variáveis obrigatórias com `:?` (falha se faltar). |
| `staging.env.example` | Contrato de variáveis; copiar para `.env.staging` no servidor, com valores **próprios** de staging. |
| `scripts/staging/staging_doctor.py` | Doctor de host: lê `docker compose config --format json` e reprova projeto/containers/volumes/rede de produção, portas públicas, DB/Redis fora do projeto, URLs de produção, storage de produção, chaves live de Stripe/MercadoPago e **segredos reutilizados da produção** (compara hashes; nunca imprime valores). |
| `AB0-1-back/script/staging_doctor.rb` (`Ops::StagingDoctor`) | Doctor de runtime dentro do container: marcador `DEPLOY_ENVIRONMENT=staging`, nome/host do banco, Redis/filas, bucket, interceptor de e-mail ativo, pagamentos em modo teste, hosts públicos e URLs de saída (webhooks/n8n/OAuth). |
| `scripts/staging/validate-staging-endpoints.mjs` | Gate do workflow: `STAGING_API_URL`, `STAGING_API_BASE_URL` e `STAGING_SITE_URL` obrigatórias, HTTPS, host com marcador staging e nunca host de produção. |

## Integrações e como cada uma fica isolada

| Integração | Isolamento | Verificado por |
| --- | --- | --- |
| PostgreSQL | serviço `db` do projeto, volume `avalia-solar-staging_db_data` | doctor host (`*_database_target`, `data_volumes`) e runtime (`database_name`, `database_host`) |
| Redis / Sidekiq / Action Cable | serviço `redis` do projeto | doctor host (`*_redis_target`) e runtime (`redis_isolated`) |
| Storage (Active Storage) | `local` por padrão; Spaces só com bucket dedicado contendo `staging` | `storage` / `storage_isolated` |
| SMTP / Brevo | `EmailInterceptor` registrado à força quando `DEPLOY_ENVIRONMENT=staging`; remove todo destinatário fora de `SAFE_EMAIL_DOMAINS` | `email_interceptor`, `email_safe_domains` |
| Stripe / MercadoPago | só chaves `sk_test_`/`rk_test_` e `TEST-`; vazio desliga | `stripe_test_mode`, `mercadopago_test_mode` |
| Webhooks (n8n, WAHA) | qualquer URL de saída para host de produção reprova; WAHA desligado no template | `outbound_urls`, `*_production_urls` |
| OAuth (Google/LinkedIn/Facebook) | `OAUTH_FULL_HOST` = origem de staging; os apps OAuth precisam de callback de staging cadastrado (ação humana) | `host_oauth_full_host` |
| Analytics (PostHog/GA) | desligado no frontend do template | revisão do template |
| Busca | `SEARCH_ENABLED=false` | template |

## Reaproveitar a VM atual ou criar uma nova?

**É tecnicamente possível reaproveitar a VM de produção sem custo adicional**, desde que o doctor
passe — projeto, volumes, rede e containers são distintos e nada é publicado fora do loopback. Riscos
que permanecem e que só uma VM separada elimina:

1. **Memória compartilhada.** Os limites de produção somam ~2,9 GB (`db` 320m, `redis` 224m, `backend`
   560m, `worker` 768m, `waha` 768m, `frontend` 280m) e o staging do template soma ~1,5 GB. A memória
   total da VM **não foi verificada** nesta sessão (sem acesso SSH). Sem folga, um OOM no staging pode
   matar processos de produção — já houve OOM com `rails runner` no `ab0-backend`.
2. **Mesmo daemon Docker e mesmo host**: um `docker compose down -v` com o arquivo errado afeta produção.
   Mitigação: diretório e usuário próprios, `name:` fixo no Compose e o doctor antes de qualquer `up`.
3. **Mesmo IP de saída**: listas de bloqueio/limites de provedores externos são compartilhados.

Recomendação: **usar a VM atual só se `free -m` mostrar ≥ 2 GB livres com produção em pico**; caso
contrário, uma VM separada é necessária — e isso é contratação de recurso pago, que depende de
autorização explícita. Nada foi provisionado.

## Passos humanos para habilitar (nenhum executado)

1. Escolher o host (VM atual com folga comprovada, ou VM nova autorizada).
2. Criar DNS `staging.avaliasolar.com.br` e `api.staging.avaliasolar.com.br` + TLS no proxy do host.
3. No servidor: `~/avaliasolar-staging/` com este Compose e um `.env.staging` com segredos novos.
4. Rodar o doctor localmente no servidor (passando o `.env` de produção para comparar hashes):
   `docker compose -f docker-compose.staging.yml config --format json | python3 -I staging_doctor.py --compose-json - --production-env /caminho/.env`
5. GitHub: environment `staging` com secrets `STAGING_SSH_HOST/USER/KEY` e variables
   `STAGING_API_URL`, `STAGING_API_BASE_URL`, `STAGING_SITE_URL` (e `PRODUCTION_ENV_FILE` no servidor,
   opcional, para o doctor comparar segredos durante o deploy).
6. Cadastrar dois administradores reais distintos no staging (não reutilizar credenciais de produção).
7. Disparar `cd-staging` com `confirm_staging_isolation=true`. O deploy roda o doctor de host antes do
   pull e o doctor de runtime antes das migrations; qualquer falha interrompe o deploy.
