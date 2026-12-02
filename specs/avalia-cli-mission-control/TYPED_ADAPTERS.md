# Typed administrative adapters (local pilot)

Seventeen explicit operations reuse the same accepted proposal, exact JSON shape, department, immutable diff, digest, expiry, locks, MFA and receipt. No arbitrary model dispatch, dynamic fields, bulk changes, production apply or agent mutation. List supported operations via `avalia mission adapters`.

| Operation | Department | ID key | Input field |
|---|---|---|---|
| company.update_seo_title | companies | company_id | seo_title |
| product.update_seo_title | products | product_id | seo_title |
| category.update_seo_title | categories | category_id | seo_title |
| article.update_seo_title | content | article_id | seo_title |
| review.request_analysis | reviews | review_id | status=in_analysis (pending only) |
| chat_lead.qualify | crm | chat_lead_id | sales_status=qualified (new and consented only) |
| company_service.update_description | companies | company_service_id | description |
| brand.update_name | products | brand_id | name |
| knowledge_article.update_draft_title | content | knowledge_article_id | title (draft only) |
| company.update_seo_description | companies | company_id | seo_description |
| product.update_seo_description | products | product_id | seo_description |
| category.update_seo_description | categories | category_id | seo_description |
| article.update_seo_description | content | article_id | seo_description |
| product.update_name | products | product_id | name |
| company_service.update_name | companies | company_service_id | name |
| knowledge_article.update_draft_content | content | knowledge_article_id | content (draft only, plain text) |
| chat_lead.mark_contacted | crm | chat_lead_id | sales_status=contacted (qualified and consented only) |

Example: {"operation":"product.update_seo_title","product_id":123,"seo_title":"Módulo fotovoltaico de alta eficiência"}.

Preview never saves records. SEO title/description plans include persisted aliases where applicable. Review target ID is distinct from proposal review ID, preserving existing non-review plan digests. CRM contacted status records an operator-confirmed status only; no message is sent. Apply rejects unexpected model attribute normalization, uses normal domain save and CRM ActiveAdmin status service, and records a receipt. Native callbacks can update derived metrics, activity logs, cache, jobs and other associated data; this is not a preview of every downstream effect. Review approval/rejection, verification, category editorial publication, media upload, creation/deletion, batch operations, billing and scheduler are deliberately excluded until their specific domain contracts and compensation are implemented. No changes to ratings, author comments, PII, ownership or credentials. Local only; schema regeneration, successful CI execution of the all-adapter positive request tests, callback audits and staging remain required.
