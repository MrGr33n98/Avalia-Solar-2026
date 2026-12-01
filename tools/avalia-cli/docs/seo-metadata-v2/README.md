# SEO Metadata Engine V2 — execução e limites

Base: CLI 0.15.0, commit d5867512abd7dd1716e3d75f8a89975162920be9. Diagnóstico fornecido pelo operador: 384 empresas candidatas a metadados e 46 categorias sem seo_description. Nenhuma consulta de banco de produção foi executada nesta sessão de implementação.

## Segurança
- A geração é exclusivamente de propostas. `--apply` legado é bloqueado antes de consultar o banco.
- `founder execute-launch-plan --apply` também é bloqueado antes de qualquer suboperação, pois inclui fluxos SEO e geográficos não certificados.
- Nenhuma proposta é aprovada automaticamente. Preservam-se os valores não vazios e sinalizam-se conflitos entre descrições. O frontend prioriza seo_description.
- Cada proposta contém os valores anteriores, novos, hash do estado anterior, updated_at observado e instrução de reversão esperada.
- Snapshot de rollback não é rollback executado. O publicador revisado, auditoria persistente transacional, compare-and-swap, integração com callbacks Rails e rollback real permanecem pendentes.
- A similaridade lexical não equivale a deduplicação semântica. A análise de duplicidade cobre as propostas, não toda a base.
- GSC é opcional; consulta page+query limitada a 25000 linhas. Ausência de linha não significa ausência de tráfego. A associação de empresas usa correspondência exata de caminho; rotas canônicas alternativas e categorias precisam de validação.
- A classificação heurística a partir de dados internos não substitui pesquisa institucional. A descrição de categoria é minuta, não conteúdo editorial definitivo. Não inferir país/UF, selos, preço ou disponibilidade comercial.

## Testes locais (checkout isolado)

```bash
git fetch origin feat/seo-metadata-engine-v2
git worktree add ../avalia-seo-v2 origin/feat/seo-metadata-engine-v2
cd ../avalia-seo-v2/tools/avalia-cli
python3 -m venv .venv-seo
source .venv-seo/bin/activate
python -m pip install -e '.[dev]'
python -m pytest cli_anything/avalia/tests/test_seo_metadata_v2.py -q
python -m pytest -q
```

Não utilize banco de produção para rodar testes. Verifique a configuração de eventuais testes E2E existentes antes da suite completa. Nenhum teste executado é alegado neste documento.

## Exportação READ ONLY em produção

Somente após os testes locais:

```bash
umask 077
avalia --env prod --json gsc doctor
avalia --env prod --json seo audit-metadata --limit 1000
avalia --env prod --json seo autofill-metadata --target companies --limit 1000 --reason "SEO V2 propostas para revisão" --with-gsc --dry-run > companies-seo-v2.json
avalia --env prod --json seo autofill-metadata --target categories --limit 100 --reason "SEO V2 categorias para revisão" --with-gsc --dry-run > categories-seo-v2.json
jq -e '.ok and (.data.manifest.proposals | type == "array")' companies-seo-v2.json
jq '.data | {records_to_update_count, review_required_count, publishable_count, limit_reached, gsc: .manifest.gsc.status, hash: .manifest_sha256}' companies-seo-v2.json
avalia --env prod --json seo verify-live-urls
avalia --env prod --json seo metadata-inspect --path /companies/volvo-recharge
```

Não versionar exportações brutas de produção. Inspecionar GSC doctor sem divulgar caminhos de credenciais ou identidade da service account. A nova auditoria inclui seo_description ausente mesmo quando meta_description existe, portanto o total pode superar 384; confirmar com inventário real.

## Revisão editorial

Usar skills de SEO efetivamente instaladas no Claude Code/Antigravity; não presumir instalação. Cruzar GSC, categoria, descrição, serviços e produtos, e consultar fonte institucional oficial. O arquivo pilot.editorial.json contém 10 minutas pesquisadas com fontes públicas; não constitui manifesto aplicável. Reconciliar ID, slug e todos os valores anteriores com exportação atual; checar correspondência jurídica/institucional e claims. Não inserir localidades ou CTAs sem evidências. Comparar metadados existentes e evitar sobrescrita não solicitada. Registrar fontes, data, justificativa, revisão humana e validação semântica. Fazer inspeção HTML de URLs canônicas reais. A inspeção de HTML não certifica indexação nem renderização JS.

## Gate de publicação (pendente)

Implementar e testar em staging um publicador que:
1. Consuma manifesto aprovado, checksum e identidade autenticada de aprovador.
2. Confira ambiente e valores anteriores, com locking e atualização condicional.
3. Aplique lote piloto atômico, preservando campos existentes; use serviços Rails e callbacks adequados.
4. Persista auditoria de cada alteração no mesmo commit transacional, com idempotency key e retorno de contagens reais.
5. Permita rollback condicional a partir da auditoria, sem sobrescrever alterações posteriores.
6. Valide API, cache/ISR, HTML e páginas móveis. Não publicar em produção sem aprovação explícita.

Não executar geração de landing pages locais enquanto a correção geográfica estiver pendente.
