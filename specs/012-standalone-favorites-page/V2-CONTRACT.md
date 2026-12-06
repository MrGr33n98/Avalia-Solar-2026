# Spec 012 V2 — Personal Favorites Workspace

## Domain
Favorite is a user-owned association to Company or Product, independent of commercial plans, Creator and Reviews. The authenticated principal is the sole collection owner. Retain the existing unique index and records; no migration or automatic import of anonymous browser storage.

## Surfaces
- Public mobile drawer: /favorites; no duplicate Chat; no additional bottom-navigation item.
- Reviewer dashboard: /review-dashboard/favorites; same FavoritesClient.
- Company profile, catalog and search: authenticated heart state; mutation events only after successful REST response.
- Private collections must not be published, indexed or exposed by the public MCP.

## REST contract
Existing routes retained. GET /api/v1/favorites accepts type=Company|Product, q (120 characters), sort=recent|oldest, page, per_page (max 100). meta includes total, page, per_page, total_pages, by_type (search-matched visible counts before type filter). Results are stable-sorted by created_at and id. Only active companies and active products with an active or absent supplier are visible. Existing hidden associations are retained, not deleted. Unavailable product creation returns 404. All responses are private, no-store. Product price is included only for fixed/starting_at positive prices; hidden/on_request price is null. Image URLs are actual catalog media.

## Acceptance and gates
- Both MVP flags expose Favorites; no new footer shortcut.
- List/grid, search, retry, pagination, authenticated isolation, confirmed deletion and rollback, i18n supported by existing locale flag.
- Tests: favorites request spec; reviewerNavigation and capability tests; ReviewerJourney; MobileCategoriesDrawer; FavoriteButton; FavoritesClient; status batching.
- CI, Playwright, Safari iOS, production data and performance measurements remain release gates; no results claimed without execution.
- Private CLI/MCP: separate authorization review required; use current-user REST or an OAuth principal mapped to that same user. Never accept arbitrary user_id or use direct DB credentials to impersonate an owner. Public registry unchanged. Add/remove require explicit authorized mutations. Audit/orphan report requires separate admin policy and must return aggregate counts unless approved. Comparison consumes only public data for user-authorized saved items. No private tool enabled by this release.
