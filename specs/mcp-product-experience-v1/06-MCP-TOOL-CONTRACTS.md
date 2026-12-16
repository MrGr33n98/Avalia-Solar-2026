# 06 — MCP Tool Contracts & Zod/JSON Schema Parity (W1)

Todas as 4 tools operam exclusivamente em modo `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `additionalProperties: false`, sob flag **`MCP_PUBLIC_PRODUCTS_ENABLED=true`**.

## 1. Envelope Canônico (`schema_version: "1.0.0"`)
Preservado em `AB0-1-back/app/services/mcp/public/output_validator.rb` e `packages/mcp-ui/src/contracts/products.ts`:
- `schema_version`: `'1.0.0'`
- `data_as_of`: ISO-8601 UTC (`Time.current.utc.iso8601`)
- `source_type`: `'company_declared' | 'platform_verified' | 'review_aggregate' | 'platform_derived' | 'unknown'`
- `data`: objeto estrito tipado por tool
- `limitations`: `string[]` (máx. 500 bytes por item)
- **Teto de payload:** `65.536` bytes (`OutputValidator::MAX_BYTES`).

## 2. Ferramentas Públicas W1

| Tool | Input Principal | Validação `InputValidator` | Saída Zod (`contracts/products.ts`) |
|---|---|---|---|
| `search_products` | `query`, `product_type`, `category_id`, `brand_slug`, `specs`, `sort`, `limit (1..20)`, `cursor` | `anyOf` exigindo >=1 filtro; `specs` requer `product_type`; cursor assinado | `SearchProductsPayloadSchema` (`products: ProductSummary[]`, `total_count`, `next_cursor`, `applied_filters`) |
| `get_product_details` | `oneOf: [product_id, slug]` | Exatamente 1 identificador; slug kebab; `404` (`ProductService::NotFound`) para drafts | `GetProductDetailsPayloadSchema` (`product: ProductDetail`) |
| `compare_products` | `product_ids` (array `2..4` ints únicos), `include_descriptive` | IDs positivos distintos; sem duplicidade | `CompareProductsPayloadSchema` (`ProductComparison`: `conclusive_rows` + `descriptive_rows` + `non_comparable` + `technical_coverage`) |
| `get_product_facets` | `product_type`, `specs`, `category_id`, `brand_slug` | `specs` requer `product_type`; sem `product_type` retorna sumário rápido sem full-scan | `GetProductFacetsPayloadSchema` (`families`, `facets`, `categories`, `brands`) |

## 3. Entidades Versionadas em `packages/mcp-ui/src/contracts/products.ts`
1. `ProductIdentitySchema`
2. `ProductSummarySchema`
3. `ProductDetailSchema`
4. `ProductSpecificationSchema`
5. `ProductEvidenceSchema`
6. `ProductComparisonSchema`
7. `ProductFacetSchema`
8. `ProductVariantSchema`
9. `DeclaredSupplierRelationshipSchema` (+ `CommercialOfferSchema`, `BrandIdentitySchema`, `ManufacturerIdentitySchema`, `ProductFamilySchema`)

## 4. Manifesto Público Candidato
Publicado sem quebrar a baseline de produção (`public/mcp-tools.json`): [mcp-product-tools.v1.json](../../AB0-1-front/public/mcp-product-tools.v1.json).
