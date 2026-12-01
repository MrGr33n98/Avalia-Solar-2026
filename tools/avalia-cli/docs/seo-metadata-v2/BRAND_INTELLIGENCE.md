# Brand Intelligence — auditoria READ ONLY

Extensão do PR #264. Os comandos não alteram banco, frontend, avaliações ou indexação.

## Exemplos de uso depois de integrar e instalar a CLI

```bash
avalia --env prod --json seo schema-audit --company-id 944
avalia --env prod --json seo schema-geo-audit --company-id 944
avalia --env prod --json seo schema-rating-audit --company-id 944
avalia --env prod --json seo schema-entity-audit --company-id 944
avalia --env prod --json seo schema-claims-audit --company-id 944
avalia --env prod --json seo faq-quality --company-id 944
avalia --env prod --json seo brand-certification --company-id 944 --with-gsc
avalia --env prod --json company address-consistency --limit 1000
avalia --env prod --json reputation detect-test-reviews --limit 1000
avalia --env prod --json seo index-queue --limit 1000
avalia --env prod --json seo index-coverage --company-id 944
avalia --env prod --json seo index-coverage --limit 10
```

Os seis comandos schema/FAQ e brand-certification aceitam URL posicional OU --company-id. O resolvedor reproduz a normalização do frontend, mas não prova elegibilidade pública. A fila inclui empresas ativas; não verifica sitemap nem prioriza por impressões. index-coverage limita a inspeção a 25 URLs por execução e interrompe em falha do provedor. Não há paginação ou certificação de cobertura global nesta versão.

A auditoria de endereços utiliza sinais textuais de UF, componentes ausentes e faixa de coordenadas. Não valida municípios por polígonos, CEP ou fontes institucionais. A detecção de testes busca marcadores no início de avaliações aprovadas (status=1), não prova fraude. A auditoria schema identifica possíveis claims e conflitos; não verifica autenticidade nem rich results. Brand certification nunca emite aprovação automática.

## Testes
```bash
python -m pytest cli_anything/avalia/tests/test_seo_metadata_v2.py cli_anything/avalia/tests/test_brand_audit.py -q
```

## Integração
A main ainda não continha o pacote tools/avalia-cli no momento da implementação. Não mesclar a branch inteira sem revisar a integração da CLI base. As alterações foram feitas na branch do PR #264, sem deploy. O workflow isolado inclui os novos testes.
