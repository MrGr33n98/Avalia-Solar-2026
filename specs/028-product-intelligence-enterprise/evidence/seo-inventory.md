# PI-29 / PI-30 — inventário SEO de produto

## Estado observado

- `AB0-1-front/app/products/[slug]/page.tsx` resolve o ID do primeiro segmento do slug, busca o produto, gera metadata e renderiza JSON-LD no Server Component.
- A metadata usa o nome real, recorta espaços da descrição publicada e omite descrição vazia. O canonical segue `/products/${slug}`; a origem absoluta vem de `NEXT_PUBLIC_SITE_URL` ou do domínio público padrão.
- A página emitia dois objetos Product JSON-LD. Ambos foram reduzidos a uma única saída server-side por `lib/seo/product-jsonld.ts`.
- O endpoint de reviews consultado por essa página é company-scoped (`Reviews.published.where(company_id: @product.company_id)` em `Api::V1::ProductsController#reviews`). Seu aggregate não prova avaliação do produto. O Product JSON-LD não declara `aggregateRating`.
- O JSON-LD anterior dizia `InStock` sem consultar estoque/oferta e tratava a empresa como marca. O builder atual omite `offers` e só define `brand` quando `product.brand` está explicitamente associado. `price`, `stock`, ratings de empresa e specs sem evidência não são copiados para schema.
- `Api::V1::ProductsController#set_product` foi alterado para buscar apenas `Product.active_status`, impedindo que a rota pública de detalhe renderize draft/archived/disabled.
- `lib/seo/sitemap-builders.ts:getStaticSitemapEntries` inclui a rota genérica `/products`, mas não emite URLs individuais de produto. O sitemap efetivamente servido e a descoberta por outro builder não foram consultados.
- `app/robots.ts` permite `/` e desabilita rotas de busca/comparação e parâmetros de faceta conhecidos; não há regra específica para detalhe de produto. Isso não equivale a uma política aprovada de indexabilidade de produto.
- Existem políticas de facetas/noindex no SEO para categorias; essa regra não equivale a uma política aprovada de elegibilidade de produtos.
- Nenhum dado de Google Search Console foi consultado e nenhum cohort foi indexado.

## Mudanças nesta branch

- `AB0-1-front/lib/seo/product-jsonld.ts` emite somente `Product` com `@id`, nome e atributos opcionais com origem no DTO (`description`, `image_url`, `sku`, brand associado).
- Removido JSON-LD duplicado e afirmações de oferta, disponibilidade, rating e specs não verificadas do client component.
- Metadata não acrescenta categoria desconhecida nem vendedor/oferta quando os campos estão ausentes. `product-page-ssr.spec.ts` valida descrição vazia omitida em metadata/OpenGraph/Twitter, descrição publicada, canonical e JSON-LD produzido pelo Server Component sem `offers`, `aggregateRating` ou `additionalProperty` sem evidência.
- RSpec de request cobre detalhe ativo e 404 para draft; o comparador público também retorna 404 quando um dos IDs não é ativo.

## Pendências

PI-30 continua parcial até confirmar o SSR/browser no build integrado, sitemap servido com política de produto/lastmod, hreflang recíproco e contrato localizado. PI-29 exige aprovação de SEO sobre qualidade mínima, canonical, noindex/facetas e cohort; não inferir tráfego ou indexação sem GSC. A ausência de URLs de produto no sitemap é intencionalmente mantida enquanto elegibilidade e qualidade não forem aprovadas.
