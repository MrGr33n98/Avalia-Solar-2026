# Second implementation wave — workspace adoption
Base: feat/enterprise-ultra-pro-glass (PR #346). One design system, existing dashboard semantic tokens and responsive geometry. This is a stacked implementation, not a production rollout.
## Runtime scope
| Workspace | Changes | Existing capabilities retained by source inspection |
|---|---|---|
| Enterprise shell | remove duplicate outer headings in five panel declarations; responsive skeleton | 40 panel IDs and order exactly equal to parent; all aliases retained |
| Leads | compact filter/list/empty states, 44px filters and detail actions, input font on mobile | API filters, date validation, pagination, detail and CSV |
| Messages | shared search authorization, compact title and controls, accessible pressed/filter/sound states | inbox loading, conversation, sound, routing and realtime handlers |
| Proposals | wrap-safe header, accessible tabs and compact CTA | list, settings, draft wizard, deep links and eligible create |
| Reviews | one heading, compact cards and diagnosis | history, metrics, replies, collection link and accessible table |
| Collection | compact metrics, empty state, shared geometry | hub, editor, QR and form actions |
| Catalog | compact header, no decorative blur, responsive filter columns, context-specific create button | products/services tabs, product creation and filters, existing CRUD |
| Services | compact metric/list spacing, wrapping action bar | create/edit/delete and images |
| Company profile | shared card padding and responsive grid | current editing controls and sections |
| Categories | remove decorative hero blur, shared density | selected categories, plan limits, moderation and public preview |
| Projects/materials | shared header, scrolling tabs, no repeated bottom reserve | project/material/form/analytics/lead tabs, uploads and moderation |
| Performance | compact grid and shared shell reserve | existing metrics and filters |
| Ranking | shared geometry | existing ranking and evidence |
| Buyer Intent | compact heading, tabs and cards | existing queries, tabs, CSV, scoring and actions |
| Tracking | compact heading, 44px period/tabs, section landmark | periods, refetch, journey, tag, integrations and settings |
## Static verification
Compared DashboardTabPanel values in parent and this branch: 40, exact same order and IDs. No changes to API endpoints, schemas, backend logic, dependencies, registry IDs or billing policy in this wave.
## Tests
Extended existing LeadsOpportunities, lote1-unslop, CompanyMarketplaceProposalsWorkspace and TrackYourProspectsWorkspace tests. Tests require execution by CI. No existing tests skipped.
## Remaining
This wave migrates the specified internal surfaces, not every subcomponent of every workspace. Additional work: ad/billing/settings/team/support/webhooks/AI studio/media/widgets/badges and deep flows; cross-tenant and per-role action parity; complete theme/contrast, mobile and actual PWA device checks; performance baseline and before/after screenshots. Some legacy cards remain light surfaces; do not claim complete dark-mode certification. Existing PR #346 gates must pass before integration. No production deploy.
