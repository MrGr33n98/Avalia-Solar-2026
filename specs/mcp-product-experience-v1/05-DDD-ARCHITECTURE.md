# 05 — Domain-Driven Design (DDD) Architecture

## 1. Bounded Contexts e Fluxo de Dependências

- **Catalog Discovery Context (`Mcp::Public::ProductService`, `FilterQuery`, `FacetQuery`)**
  - Fonte de verdade: `Product.active_status` com `company_id IS NULL OR company_id IN (Company.active_status)`.
  - Nunca lê rascunhos, arquivados ou empresas suspensas.
- **Technical Specification & Evidence Context (`SpecTemplate`, `ProductSpecification`, `ProductSpecificationEvidence`, `ComparisonEvidencePolicy`, `ProductComparisonService`)**
  - Governa tipos (`decimal`, `integer`, `boolean`, `enum`, `multienum`, `string`, `range`, `json`), condições de medição (`stc`, `nmot`, `noct`, `manufacturer_dimensions`, `manufacturer_warranty`, `nameplate`) e elegibilidade conclusiva.
- **Supplier & Commercial Offer Context (`CompanyProduct`, `Company`, `ProductOffer`)**
  - Separa vínculo cadastral (`catalog_owner`, `manufacturer`, `distributor`, `reseller`, `installer`, `authorized_partner`) de oferta comercial ativa (`price`, `stock`, `lead_time_days`).
- **MCP Protocol & Security Boundary (`PublicToolRegistry`, `InputValidator`, `Executor`, `OutputValidator`, `Canary::Guard`, `RemoteQuotaPolicy`, `TextSummaryFormatter`)**
  - Isola contrato público JSON Schema `1.0.0`, impõe cap de `65.536` bytes (`<= 64 KiB`), proíbe PII e exige opt-in explícito por flag `MCP_PUBLIC_PRODUCTS_ENABLED`.

## 2. Modelo Canônico de Separação de Entidades

```text
ProductIdentity
 ├── product (id, name, sku, slug, detail_url, image_url)
 ├── product_family (product_type, label)         <- derivada de SpecTemplate
 ├── brand (id, name, slug, logo_url, initials)   <- entidade Brand
 └── manufacturer (company_id, name, slug, ...)   <- apenas se CompanyProduct.relationship_type == 'manufacturer'

ProductDetail
 ├── identity (ProductIdentity)
 ├── specifications[] -> ProductEvidence?
 ├── declared_suppliers[] (CompanyProduct ativos + fallback catalog_owner; declaration_only=true)
 ├── variants[] (sibling_model da mesma marca ativa)
 └── commercial_offer (ProductOffer ativa ou availability='unknown' com campos null)
```
