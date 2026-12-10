# Companies top — Banner Geometry V2

## Scope and design decisions

- Canonical placement `companies_top` only; no Rails schema/API, ad targeting, commercial rules or tracking event changes.
- Art frame: 4:1 below 768 px, 6:1 from 768 px, 15:2 from 1024 px. Uploaded dimensions do not control the frame.
- Image-only: contain, no blur, no destructive crop; `image_mobile_url` is normalized and selected by the existing picture media query. If an old 7.5:1 art is used in a 4:1 frame, letterboxing is intentional; campaign owners should provide dedicated 4:1 mobile art. Existing rasterized text cannot become readable via CSS alone.
- Separate 20 px disclosure row, reserved for both sponsored and organic creatives to keep the image geometry stable. Inline badge is non-overlapping; no shadow. Outer frame owns its 8 px radius.
- HTML editorial creatives use intrinsic height (minimum 74 px), preserve headline, subtitle and CTA; the photograph can use cover. Long text is allowed to grow rather than being clipped. Mixed-format carousels may therefore be taller than image-only campaigns.
- Carousel indicators are below the creative at all widths for this placement. Existing view/click and media error handling preserved. No synthetic impressions added.
- Loading skeleton matches the image-only frame and disclosure row. A response with no campaign still collapses; multiple items add controls, so zero CLS is a target, not guaranteed.

## Review and acceptance

| Gate | Validation |
| --- | --- |
| No crop or sponsor overlap | Object-fit contain, nonintersecting disclosure and artwork rectangles |
| Responsive art | 320/375/390/430/768/1280 Playwright viewports, tolerance 2 px |
| CTA | Editorial content and CTA remain within frame at 320 px |
| Tracking | Existing click route and event tested, existing impression mechanism unchanged |
| Other placements | Regression test verifies search_mid retains prior behavior |
| Empty or failed campaigns | Existing failure path remains; check production console |
| Safari iOS / Android | Manual device QA and actual deployed campaign art required |
| CLS | Measure initial load with single, multiple, empty and failed campaigns |
| Commercial art | Review actual campaign IDs and upload 4:1 mobile variants where missing |

## Related placement audit (read-only)

The default 15:2 ratio also exists in companies_footer, home_top, search_mid,
compare_page_top, compare_page_inline, compare_page_bottom, article_footer_cta
and products_category_top. Audit each independently with screenshots and actual
campaign art before changing geometry. Do not automatically reuse companies_top.

## Release gate

Unit/Jest and Playwright suites must pass; inspect real art at mobile and desktop,
verify tracking, then merge/deploy through the existing pipeline. Rollback by
reverting this PR. Do not mutate production campaign data during this UI change.
