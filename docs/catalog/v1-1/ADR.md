# ADRs — Ingestão de catálogo de painéis V1.1

Data: 10/12/2026 · Estado: aceitas para implementação local; produção (W7) não autorizada.

## ADR-01 — Ledger no banco é a fonte de verdade
Tabelas `catalog_ingestion_runs`, `catalog_ingestion_batches`, `catalog_ingestion_items`, `catalog_ingestion_events` e `catalog_source_identities` (migration `20261210120000`, aditiva e reversível). Não havia ledger reutilizável. O checkpoint local em JSON foi removido da CLI: `status`, `audit`, `resume` e `rollback` consultam somente o ledger.

## ADR-02 — Rails é a fronteira de escrita; CLI é adaptador
A CLI chama `script/catalog_ingestion_gateway.rb` via `rails runner`, com a requisição JSON por STDIN. `SolarPanelIngestion::Gateway` identifica o ator por e-mail explícito de `AdminUser` e delega a `ApproveRun`, `ApplyBatch`, `RollbackRun` e `LedgerReport`. Nenhum dado é interpolado em Ruby ou SQL. O antigo `apply` com `Product.new` inline e o `rollback` com `update_all` foram removidos. O `AvaliaBackend` não tinha `rails_runner`, então o caminho legado nunca funcionou.
Limite conhecido: quem executa `docker exec` no host já é confiável no nível de infraestrutura. O e-mail do ator serve para atribuição e para checar a policy, não autentica o operador.

## ADR-03 — Identidade estável
A identidade é `source_system + source_id` (`catalog_dataset` + ID da fonte), com índice único. O SKU é o `codigo_avalia_solar` da proveniência, como na V1. A fingerprint técnica é o SHA-256 do JSON canônico de `product_type`, `name`, `specifications`, `reported_entity` e `model`. Replay só vale com identidade e fingerprint iguais; SKU igual sem identidade é conflito.

## ADR-04 — Plano imutável e integridade sem recanonizar
O Python serializa cada item uma única vez, em JSON canônico (UTF-8, chaves ordenadas, decimais como string). O plano lista `item_sha256`, e `plan_sha256` é o SHA-256 do cabeçalho canônico. O Rails confere apenas o SHA-256 dos bytes recebidos, sem reproduzir a canonização em Ruby.
- A aprovação vincula o digest ao `environment_key` (`Rails.env:banco`).
- Cada item roda em transação própria; não existe uma transação única para 11 mil itens.
- Lote máximo de 100, com advisory lock por execução.

## ADR-05 — URL canônica (sem mudança)
Mantida a derivação `buildProductPath(id, nome)`. Persistir slug fica para outro change set; esta missão não altera URLs.

## ADR-06 — Multienum (sem mudança)
A semântica atual de `ProductSpecifications::FilterQuery` foi preservada. Esta missão não alterou filtros.

## ADR-07 — Produção falha fechado
- A CLI recusa `--env prod` para escrita.
- No Rails, `Environment.ensure_writable!` só libera produção se `CATALOG_INGESTION_PRODUCTION_AUTHORIZED_PLAN` for igual ao digest do plano.
- O piloto em staging e a importação produtiva exigem autorização humana explícita.

## ADR-08 — Faixa de família não vira valor nominal (novo)
No `dataset_apenas_specs.csv`, a potência de 8.375 linhas é o ponto médio de uma faixa ("700 ~ 720 Wp" virou 710) e a eficiência é o máximo da faixa. O pipeline confronta cada linha com `dataset_solar_completo.csv`:
- Faixa: o valor vai para `power_range_wp` / `efficiency_range_pct` e a linha fica bloqueada (`family_power_range`) até a decisão editorial sobre variantes.
- Valor único: conferido contra o dataset reduzido.
- Sem o dataset completo, todas as linhas ficam bloqueadas.

## ADR-09 — Arquitetura híbrida família/variantes (10/12/2026)
Decisão de produto: preservar a família comercial e desdobrar variantes só quando o datasheet as comprova.
- **Família:** a linha original continua no plano como registro de origem (`family_expanded_into_variants`, não vira produto). Mantém `source_id`, SKU, hash da linha e a faixa (`power_range_wp`, `efficiency_range_pct`).
- **Variante:** item próprio com `source_id` `<id>:<W>wp`, SKU `<sku>-<W>W` e `source.family_source_id`. Leva `potencia_wp` = potência nominal listada no datasheet e `eficiencia_pct` = eficiência da mesma classe. A faixa da família vai como contexto. `source.variant_evidence` guarda o hash do PDF, o método e as linhas de evidência.
- **Prova exigida** (`check_variant_evidence`), validada pelo pipeline contra a linha e o PDF atuais:
  - linha de classes de potência com pelo menos 3 valores, passo constante (5/10/15/20/25 W) e os dois extremos da faixa da fonte;
  - eficiência por classe dentro da faixa e monotônica;
  - hash da linha e do PDF conferidos.
  - Sem isso: `variant_evidence_rejected:<motivo>` e nenhuma variante.
- **Nunca** se usa o ponto médio, nem se interpola eficiência ou qualquer outro atributo. As 874 famílias que comprovam as potências, mas não a eficiência por classe, seguem em revisão.
- **Sem migration:** o contrato v1.1 já admite metadados em `source`, e a identidade `source_system + source_id` cobre a variante. Uma entidade "família" navegável (página/agrupamento) exigiria schema e fica para decisão posterior.
- **Direitos:** o datasheet é usado só como evidência técnica interna. Associar ou publicar o PDF continua dependendo da aprovação de direitos.

Resultado real: de 8.375 famílias, 1.144 foram expandidas em 5.635 variantes. No plano v2 `7e2aa623…`, 5.460 dessas variantes estão aptas e 175 em revisão (conflitos herdados).

## ADR-10 — Arquitetura SEO de produtos (URLs, metadados, grupos)

**Status:** aceito (2026-12-10). **Contexto:** 7.740 produtos aptos (plano v2), referência competitiva
`silizium.com.br/produto-original-Inversor-Hopewind-HSNV50K-G01-50kW-Trifasico-380V` e alvo proposto
`/products/inversor-hopewind-hsnv50k-g01-50kw-trifasico-380v`.

**Decisões**

1. **URL canônica mantém o ID**: `/products/{id}-{slug(nome)}` (já em produção). O ID dá unicidade e
   persistência sem coluna nova: renomear gera 308 para o slug novo (a página já redireciona qualquer
   sufixo divergente) e nunca 404. O slug semântico (`painel-solar-{marca}-{modelo}-{potência}-wp`) entrega
   a mesma semântica do alvo. URL sem ID exigiria coluna `slug` única + tabela de histórico de slugs para
   301 — rejeitado agora: a prévia mostra 4 colisões sem ID (identidades duplicadas na fonte) e não há
   ganho de ranking que justifique migração de schema e de todas as URLs existentes.
2. **Uma única regra de slug** (port de `lib/slug.ts`): `Seo::ProductPath` no backend (sitemap, MCP) e
   `catalog_seo.frontend_slugify` na CLI, com vetores de paridade em Jest e RSpec. O `parameterize` do
   Rails divergia em 120/7.740 nomes ("_", "ß", "²"), publicando no sitemap URLs que respondem 308.
3. **Metadados individualizados** (`catalog_seo`): título `{marca} {modelo} {potência} Wp | Avalia Solar`
   sem repetir a potência já presente no modelo (exceto extremos de faixa), sufixo removido acima de 60,
   truncamento só do modelo até 70 preservando marca e potência; descrição em frases inteiras ≤ 155.
   O gerador anterior cortava 7.715 descrições no meio da palavra e repetia títulos de variantes.
4. **Variantes**: cada variante é um `Product` com URL própria; a família é preservada em
   `source.family_source_id`. **ProductGroup** (`isVariantOf`/`hasVariant`) fica para quando existir uma
   página de família — publicar `ProductGroup` sem URL própria e sem `variesBy` verificável não é feito.
5. **Duplicidade semântica** (mesma marca + modelo + potência em `source_id` diferentes) é bloqueio de
   identidade: 4 grupos / 8 itens (CNBM JT SHh 360-380W listado duas vezes na fonte) vão para revisão.
6. **Hreflang**: páginas de produto são pt-BR; não há conteúdo localizado de produto publicado. Nenhum
   `alternates.languages` é emitido até o conteúdo existir (evita hreflang para páginas inexistentes).
7. **Taxonomia/breadcrumbs**: `Início > Produtos > {categoria} > {produto}` (JSON-LD já emitido pela
   página); a categoria canônica dos painéis ainda depende da decisão de categoria do pacote.
8. **Sitemap**: só produtos `active` de empresas ativas (já em produção) — drafts importados não entram.
