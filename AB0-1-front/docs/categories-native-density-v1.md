# Categories Native Density V1

## Scope
Public category index /categories. Reuses real category tree, featured query, canonical detail links, existing quote flow and sponsored placement. No dependency or backend changes. Separate from PR #341.

## Design contract
- Mobile title 26px, page gutters 16px, section spacing 16px, controls at least 44px, two-column featured grid with min-height 144px and 64px visual.
- Real groups with canonical 3D artwork; collapsed by default, auto-expanded for active search/filter; full names wrap and group destination remains available.
- Optional sponsored component returns null directly, without permanent empty wrapper; no fabricated institutional or sponsored campaign. Pending: measure CLS when a real ad arrives asynchronously.
- Category labels and count controls localized across five locales; actual category names depend on taxonomy/API localization. Existing solution-type slug heuristic intentionally unchanged; taxonomy migration is out of scope.
- The public mobile navigation always has four destinations in a single row: Home, Explore, Compare and Sign in (guest) or Messages (authenticated). The original 64px floating glass pill, 18px blur, 1.8 saturation, highlights, shadows and 380ms sliding lens are retained, with fixed 25% lens width. Categories and localized category routes keep Explore active. MobiVolt is an independent floating launcher above the bar, with the existing feature flag, cookie decision, session and communication-surface arbitration preserved. No route-specific portal or fifth navigation slot. This replaces the docking exception introduced by PR #342 without reverting category discovery improvements.
- No unsupported universal verification claim. Real ratings preserved where API provides them.

## Validation
npm run typecheck
npm test -- --runInBand --no-coverage components/categories/CategoryNativeDensity.test.tsx __tests__/navigation/MobileBottomNav.test.tsx
PLAYWRIGHT_TEST_BASE_URL=https://YOUR-STAGING npx playwright test tests/e2e/categories-native-density.spec.ts --project=chromium

The critical Chromium E2E suite runs the category geometry checks, including four equal-width contained entries and a separate visible AI launcher after a cookie decision, on the branch test environment. Device-level Safari/PWA and authenticated layout checks remain required.

## Release gate
CI success, actual Safari iOS / Chrome Android / standalone PWA, dynamic viewport and consent/assistant opening and closing, real ad placement and CLS, long names at 320px, international routes, search/filter and back-navigation. Scroll/filter persistence on remount remains a follow-up. No merge or production deployment.
