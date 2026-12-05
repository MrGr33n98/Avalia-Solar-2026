# Categories Native Density V1

## Scope
Public category index /categories. Reuses real category tree, featured query, canonical detail links, existing quote flow and sponsored placement. No dependency or backend changes. Separate from PR #341.

## Design contract
- Mobile title 26px, page gutters 16px, section spacing 16px, controls at least 44px, two-column featured grid with min-height 144px and 64px visual.
- Real groups with canonical 3D artwork; collapsed by default, auto-expanded for active search/filter; full names wrap and group destination remains available.
- Optional sponsored component returns null directly, without permanent empty wrapper; no fabricated institutional or sponsored campaign. Pending: measure CLS when a real ad arrives asynchronously.
- Category labels and count controls localized across five locales; actual category names depend on taxonomy/API localization. Existing solution-type slug heuristic intentionally unchanged; taxonomy migration is out of scope.
- Existing consent-gated MobiVolt launcher portals into an optional mobile navigation slot on the category index. No duplicate assistant session or new route. The original 64px floating glass pill, 18px blur, 1.8 saturation, highlights, shadows and 380ms sliding lens are retained on the category index as well. The lens follows the four/five-column layout; empty assistant slots do not reserve space. All other routes retain current chrome, glass lens and launcher behavior. Invite bubble suppressed on category index.
- No unsupported universal verification claim. Real ratings preserved where API provides them.

## Validation
npm run typecheck
npm test -- --runInBand --no-coverage components/categories/CategoryNativeDensity.test.tsx __tests__/navigation/MobileBottomNav.test.tsx
PLAYWRIGHT_TEST_BASE_URL=https://YOUR-STAGING npx playwright test tests/e2e/categories-native-density.spec.ts --project=chromium

## Release gate
CI success, actual Safari iOS / Chrome Android / standalone PWA, dynamic viewport and consent/assistant opening and closing, real ad placement and CLS, long names at 320px, international routes, search/filter and back-navigation. Scroll/filter persistence on remount remains a follow-up. No merge or production deployment.
