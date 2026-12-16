# 08 — ADR: Supplier Semantics (`company_products` vs `ProductOffer`)

- **Status:** Aceito e implementado na W1.
- **Contexto:** No banco de produção atual, `ProductOffer.count == 0` e `CompanyProduct.visible.where(authorized: true).count == 0`, enquanto produtos possuem `Product#company_id` ou registros `CompanyProduct(status: 'active', relationship_type: ...)`.

## Decisão
1. Enquanto `ProductOffer` não tiver ofertas ativas para o produto:
   - `commercial_offer` em `get_product_details` deve retornar `availability: 'unknown'`, `offer_id: null`, `price: null`, `currency: null`, `stock: null`, `lead_time_days: null`. Nunca usar `Product#price` legado como oferta verificada ou disponível em estoque.
   - `declared_suppliers` expõe exclusivamente vínculos ativos de `company_products` com `Company.active_status`; caso não existam vínculos em `company_products` e exista `Product#company` ativo, expõe um registro com `relationship_type: 'catalog_owner'`, `authorized: false`, `declaration_only: true`, `availability: 'unknown'` e `offers: []`.
2. **Proibições:**
   - Nunca atribuir `authorized: true` / "distribuidor autorizado" sem registro explícito em `company_products.authorized == true`.
   - Nunca inferir estoque, cobertura de entrega ou prazo de envio sem `ProductOffer` ativa.
   - Se `declared_suppliers` estiver vazio, retornar `[]` (`summary` informa `declared_suppliers_count: 0`) para estado vazio explícito na UI.
