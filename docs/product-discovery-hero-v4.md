# Product Discovery Hero V4 — Global UI i18n & sponsored background

## Architecture and scope
- UI copy is statically typed for pt-BR, en, es, pt-PT, zh-CN. Catalog UI follows the current LocaleProvider even when localized database content is disabled. Existing content flags, public-route eligibility, canonical and hreflang contracts remain in force.
- Listing uses canonical category IDs, known family keys and localized labels; no translation of slugs, SKUs or specification keys. Unknown category names remain source content. Filters preserve the route locale prefix and unrelated query parameters.
- BannerSlot uses the same delivered products_hero query for two mutually exclusive presentation formats. Only photo_with_html with media can become the absolute background. Raster creative with embedded text remains a separate contain banner. The original campaign photo must be suitable for decorative use and have mobile art direction; campaign copy should not be rasterized into this mode.
- Background is non-interactive except for a dedicated, localized commercial CTA. Search is a separate form; no ad click on search. The media must load before sponsored disclosure and viewability tracking. The CTA shares click_instance_id and delivery_id between redirect and analytics. Existing click route safety remains unchanged.
- No eligible campaign or failed media: institutional gradient, no false sponsor label. No production campaigns created or edited. Legacy campaigns can add height under the hero.
- Search input uses 16 CSS px, 44 CSS px touch target; category rail cards use 56 CSS px minimum. Content may wrap; exact geometry depends on localized text and viewport.

## Data audit
The backend product_categories_payload currently INNER JOINs active products. A category without any active product does not appear in metadata, so the resolver cannot distinguish a valid zero-product category from a missing/unmatched category. The UI now distinguishes a valid ID with null count from a missing ID and true zero. A future dedicated authoritative product taxonomy endpoint is needed to expose zero-inventory categories without including service categories or exposing draft inventory. No visibility rule was weakened.
The catalog uses active products only. Do not promote drafts merely to fill empty states.
The campaign endpoint does not currently expose localized ad targeting/content; static UI is translated, but actual localized campaign metadata and image variants require a separately approved commercial contract.

## Test and release gates
- Jest: five locales, clear/submit, structured technology filters, format routing, background failure, disclosure and click identity.
- Playwright: 320/375/390/430/768/1280, one hero, dedicated CTA, geometry, search, localized prefix with preview flag enabled.
- Before deployment: run TypeScript/build, full affected tests, real WebKit/Safari and Android, visual screenshots for all five locales, actual campaign asset review, API eligibility inspection, and tracking/redirect dedup verification.
- Remaining independent work: floating AI collision arbitration across the entire page, localized detail/slugs smoke coverage, true zero-inventory category metadata, campaign locale targeting and mobile asset inventory. No assertion of completion or live deployment until verified.
