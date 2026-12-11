# ADR 0014: Catalog Snapshot Engine, um export integral e verificável do catálogo

- **Status:** aceito
- **Data:** 2026-12-11
- **Escopo:** `avalia products solar-panels snapshot-export | snapshot-verify` (módulo `catalog_snapshot`)

## Contexto

O snapshot de 10/12, feito com `products export --limit 100`, `brands list --limit 100` e `category list`,
tinha 3 produtos e trazia `complete: "não comprovado"`. Esses comandos não paginam, não informam a contagem
na origem e não detectam mudanças durante a leitura. Sem um snapshot completo, a verificação contra o
catálogo existente (#407) fica `incomplete`, e o piloto não pode exigir `complete`.

## Decisão

1. **Entidades e colunas fixas.**
   - `products`, `brands`, `categories`, `categories_products` e `spec_templates`;
   - `product_specifications` e `catalog_source_identities`. Esta última guarda a identidade de origem, com
     famílias e variantes, conforme a ADR-09.
   - Não exporta preço, estoque, descrição livre, SEO, contadores, permissões nem dados pessoais. As colunas
     excluídas ficam listadas no manifesto.
2. **Paginação por chave (keyset)** pela chave primária, ou pela chave composta em `categories_products`.
   - Páginas de 1 a 1000 registros.
   - Só uma página vazia encerra a leitura: uma página curta não prova o fim.
3. **Somente leitura comprovada.** Cada consulta roda em
   `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`. O manifesto registra
   `transaction_read_only`. Em `--env prod`, o comando exige `--confirm-prod-read-only`.
4. **Verificação de completude, por entidade.**
   - Antes e depois da paginação, a origem informa `COUNT(*)` e o sha256 da lista ordenada de chaves.
   - **Consistência:** a origem precisa estar igual antes e depois.
   - **Duplicados:** chaves repetidas entre páginas são detectadas.
   - **Ordem:** a sequência de chaves precisa ser estritamente crescente.
   - **Ausentes:** o sha256 das chaves exportadas precisa ser igual ao da origem, com a mesma contagem.
   - `complete` só vale quando todas as entidades passam.
5. **Manifesto versionado** (`catalog-snapshot/1.0`). Registra ambiente, banco, versão do servidor,
   `reference_time` (relógio do banco, em UTC) e, por entidade: sha256 do arquivo, contagem exportada e na
   origem, páginas e os resultados das verificações. É compatível com o formato que o pipeline já lê
   (`status`, `sha256`, `count`, `products.complete`).
6. **Escrita atômica.** O export grava em `<dir>.partial` e só renomeia no fim. Um export interrompido nunca
   tem o nome final. Uma tabela inexistente na origem vira entidade `absent`, com contagem 0.
7. **Verificação offline** (`snapshot-verify`): recalcula sha256, contagem e chaves de cada arquivo a partir
   do manifesto.

## Consequências

- A leitura de produção continua dependendo de acesso autorizado. O caminho atual da CLI (ssh e
  `docker exec ab0-postgres psql`) usa o usuário do container. O READ ONLY é imposto por transação, mas o
  ideal é um papel de banco somente leitura. **BLOCKED_EXTERNAL:** criar esse papel e autorizar a leitura.
- Com uma escrita no catálogo durante a leitura, o snapshot sai `incomplete`. Basta repetir em janela calma.
