# Product discovery / retail media V5 readiness

## Decisions
- Reuse products_hero and products_category_top, BannerSlot, BannerContainer, existing delivery policy and banner analytics. Do not introduce competing campaign tables or organic ranking effects.
- Desktop: 300px minimum discovery hero, 56% search safe zone, 38% advertiser copy safe zone. Mobile: 248px minimum, bottom CTA clearance. Campaign media appears only after load; fallback stays institutional. Legacy image-only creative stays separate to avoid cropping rasterized text.
- Compact mode after explicit search, category/brand filters or pagination. Brand rail uses actual positive-count facets, not invented manufacturers. No campaign when compact.
- Keep one eligible background campaign per delivery. Do not enable rotation until per-slide continuous viewability, impression identity and reduced-motion tests exist.
- No product publication or ad creation authorized by this branch.

## Production data diagnosis (read-only, operator required)
Compare public /api/v1/products and /api/v1/products/filters HTTP status, data length, total and facet arrays. Distinguish a genuine empty result from invalid payload or API failure. Check Rails console using Product.group(:status).count, Product.where(status: Product.statuses[:active]).count. Inspect category/brand associations for active rows and import approval evidence; never promote drafts simply to populate the UI. Review eligible products_hero delivery via the current banner API and admin configuration, media URLs, format, schedule and category targeting. Do not use bypass caps for production analytics.

## Creative contract
Recommended art: 1920x420 or 2560x560 desktop; separate 1080x720 mobile. Keep left side clear, equipment on right, no baked-in text for photo_with_html. Store approved localized campaign copy and CTA in current banner fields. Verify actual image weights <=200KB desktop / <=120KB mobile where quality permits. Verify destination and sponsorship disclosure; retain click and delivery IDs.

## Acceptance
- Playwright: 320,375,390,430,768,1024,1280,1440,1920; media ready/failure, no horizontal overflow, disjoint search/campaign rectangles, category compact mode, locale navigation.
- Unit: SSR missing-facet recovery, banner disclosure and failed media, search submission, category state.
- CI: typecheck, lint, Jest, Playwright; no claims of passing until jobs finish.
- Staging: visual comparison with actual approved creative in each breakpoint, keyboard navigation and WCAG 2.2 AA audit; field performance p75 LCP <=2.5s, CLS <=0.1, INP <=200ms. No merge or deploy until review and CI are green.
- Remaining: verify live inventory and actual campaign eligibility, curated launch metadata, technical autocomplete, contextual category/brand/product placement delivery, campaign rotation and per-slide impression qualification, advertiser attribution/reporting and commercial packaging. Existing backend capabilities should be inventoried before adding schemas. No estimated revenue is treated as measured demand.
