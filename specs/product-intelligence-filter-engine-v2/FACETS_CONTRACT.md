# Contextual technical facets (draft contract)

Enabled only with PRODUCT_FILTER_ENGINE_V2_ENABLED=true and product_type supplied.
GET /api/v1/products/filters accepts the same commercial and technical query parameters as the product index.
Technical options: numeric {min,max}; enum/string/boolean [{value,count}].
Each technical facet excludes its own selected expression, preserving other filters.
available_count counts products with known values in that facet context; total counts all selected active products.
Global categories, brands and companies retain their legacy semantics.
Without the flag or family parameter the legacy response remains unchanged.
Clients must explicitly handle both response shapes. Range and multienum are not supported yet.
No production activation or performance claim.
