---
name: state-company-onboarding
description: >-
  Pipeline sistematizado para curadoria estadual de empresas de energia solar, enriquecimento SEO
  hiperlocal, deduplicação contra produção, upload transacional via SSH/CLI (`cli-anything-avalia`),
  sincronização pós-import (IBGE, categorias, trust/ranking, WhatsApp) e coleta/anexo de logos reais
  (sites + Instagram/LinkedIn/Facebook) direto no DigitalOcean Spaces + ActiveStorage sem boot do Rails.
---

# State Company Onboarding — Avalia Solar 2026

Use esta skill sempre que precisar curar, enriquecer para SEO, subir em produção e anexar logos reais de um lote estadual de empresas de energia solar (ex.: `dados_estados/<uf>/` ou qualquer CSV comercial + Receita Federal).

## Comandos Nativos da CLI (`cli-anything-avalia`)

Todos os passos agora vivem nativamente sob `cli-anything-avalia curation ...` com governança **Plan/Apply (`--dry-run` padrão, `--apply --reason "..."` obrigatório)**, saída `--json` determinística e suporte a `--env local` ou `--env prod`:

| Comando | Risco | O que faz |
|---|---|---|
| `curation curate-state` | `R0` | Cruza CSV principal + CSV auxiliar de curadoria/Receita, deduplica contra o banco, protege slugs de marcas nacionais, normaliza arrays JSONB/taxonomia/SEO e gera `<uf>_curated.csv`, `<uf>_import.sql` e `<uf>_logo_targets.json`. |
| `curation onboard-state` | `R2` | Pipeline completo ponta a ponta: `curate-state` → SQL transacional (`ON CONFLICT DO NOTHING` + `categories_companies`) → pós-sync (`autofill-coords`, `sync-primary-category`, `sync-score-tables`, `normalize-locations`, `normalize-whatsapp-links`) → coleta e upload de logos no Spaces + ActiveStorage. |
| `curation attach-logos` | `R2` | Coleta e anexa logos reais (sites oficiais + Instagram/LinkedIn/Facebook) para qualquer estado (`--state <UF>`), manifesto (`--manifest`) ou slug (`--slug`) via SigV4 puro em Python (~25 MB RAM, **zero `rails runner`**, zero risco de OOM). |

## Fluxo Operacional Padrão (Zero Surpresas)

### Passo 1 — Preview Seguro (`--dry-run`, sem escrita)
```bash
cli-anything-avalia --env prod --json curation onboard-state \
  --state GO \
  --file /home/felipe/Downloads/dados_estados/go/Avalia_Solar_GO_Enriquecido.csv \
  --curadoria-file /home/felipe/Downloads/dados_estados/go/avalia_solar_GO_curadoria.csv \
  --out-dir /tmp/onboard_go \
  --dry-run
```
Verifique no JSON de retorno:
- `summary.curated_count` e `summary.skipped_count` (duplicatas de CNPJ/slug já existentes)
- `summary.indexable_cities_gte_3` (cidades que atingem massa crítica SEO `>= 3` empresas)
- `summary.max_seo_title_len <= 60`, `summary.max_meta_description_len <= 158`, `summary.ellipsis_meta_count == 0`
- `summary.logo_candidates_count` (empresas com site ou redes sociais)

### Passo 2 — Aplicar Onboarding Completo em Produção (`--apply`)
```bash
cli-anything-avalia --env prod --json curation onboard-state \
  --state GO \
  --file /home/felipe/Downloads/dados_estados/go/Avalia_Solar_GO_Enriquecido.csv \
  --curadoria-file /home/felipe/Downloads/dados_estados/go/avalia_solar_GO_curadoria.csv \
  --out-dir /tmp/onboard_go \
  --with-logos \
  --post-sync \
  --apply \
  --reason "Onboarding estadual GO curado com SEO hiperlocal e logos sociais"
```

### Passo 3 — Rodar Coleta/Anexo de Logos Avulsa (Backfill de Estados Existentes)
Para complementar logos em um estado já importado (ex.: `MT`, `MS`, `SC`, `PR`, `SP`):
```bash
# Preview (Plan)
cli-anything-avalia --env prod --json curation attach-logos --state MT --dry-run

# Aplicar (Apply)
cli-anything-avalia --env prod --json curation attach-logos \
  --state MT \
  --apply \
  --reason "Backfill de logos reais de sites e Instagram para empresas ativas de MT"
```

### Passo 4 — Verificação Pós-Import (Obrigatória)
```bash
# 1. Zero lacunas de metadados SEO na base ativa
cli-anything-avalia --env prod --json seo audit-metadata

# 2. Saúde geral de produção (PostgreSQL + API)
cli-anything-avalia --env prod --json system doctor

# 3. Smoke test ao vivo das páginas estaduais e principais cidades (>= 3 empresas)
curl -sS -o /dev/null -w "HTTP %{http_code} (%{time_total}s)\n" \
  https://www.avaliasolar.com.br/companies/energia-solar/go
```

## Guardrails Inegociáveis
1. **Zero alucinação de dados:** nunca inventar CNPJ, telefone, WhatsApp, endereço, serviços ou avaliações. Enriquecer apenas com fatos presentes no CSV principal ou no CSV auxiliar de curadoria/Receita Federal.
2. **Proteção de slugs nacionais:** empresas locais homônimas (ex.: `Aldo Solar` local, `GE Energias Renováveis` local) sempre recebem sufixo da cidade (`aldo-solar-aquidauana`) via `RESERVED_NATIONAL_SLUGS` para nunca sequestrar URLs de marcas nacionais.
3. **Qualidade de logos:** validar magic bytes (`PNG`/`JPEG`/`WEBP`), tamanho (`400B..5MB`) e descartar automaticamente qualquer hash compartilhado por `>= 4` empresas (ícones genéricos de plataforma), preservando filiais legítimas (`<= 3`). Nunca contornar CAPTCHA ou bloqueios anti-bot.
4. **Zero OOM em produção:** **nunca** rodar `bundle exec rails runner` em lote dentro do container `ab0-backend` (divide RAM com o Puma e sofre OOM `exit 137`). Use sempre `curation attach-logos` / `upload_spaces_object()` (SigV4 Python puro + SQL ActiveStorage).
5. **Regras de SEO (`seo` skill):**
   - `seo_title <= 60` caracteres com nome + cidade/UF
   - `meta_description` entre `120–158` caracteres, sem reticências `"…"` e com CTA natural
   - `categories_companies` + `primary_category_id` coerentes (`70` Energia Solar, `71` Instaladores, `72` Residencial, `73` Comercial/Industrial, `74` Rural, `80` O&M/Limpeza, `81` Financiamento)
   - `status = 'active'` e `moderation_status = 'approved'` apenas para empresas solares válidas e deduplicadas.

