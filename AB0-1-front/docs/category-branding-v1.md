# Category Branding V1 — draft integration

## Root cause
CategoryHero used object-contain over bg-slate-950 with a fixed ratio; inconsistent uploaded banners letterboxed. The former dynamic sponsored carousel also replaced the institutional hero. The new fixed hero uses the official BrandLogo, responsive geometry, localized HTML copy (all five current locales), and the existing canonical category icon as fallback. Legacy bannerUrl is retained in the interface for compatibility but ignored for the institutional slot.

## Assets
The external kit is draft material, not part of this commit. Extract avalia-solar-branding-kit-v1.zip and review the eight family arts; from AB0-1-front:
```sh
node script/import-category-branding.mjs /absolute/path/avalia-solar-branding-kit-v1
node script/import-category-branding.mjs /absolute/path/avalia-solar-branding-kit-v1 --apply
git add public/images/category-branding/v1 components/categories/category-branding-assets.ts
```
Dry run validates all 24 WebP variants, hashes, dimensions, byte limits. Apply copies only thematic assets (no raster brand or baked text). Unknown slugs inherit their immediate parent, then generic icon fallback. Specific photographs per category remain backlog. Existing category banner uploads remain stored.

## Review gate
- Confirm sponsor separation and placement with business owner: ads remain in their own carousel at top, with additional height on sponsored pages; verify impressions, clicks and mobile controls before merge. Sponsored creative formatting is not changed.
- Run npm run typecheck, npm run lint, npm test -- --runInBand components/categories/CategoryHero.test.tsx components/categories/category-branding.spec.ts.
- Playwright: all active category paths, five enabled locales as applicable, widths 320/360/390/768/1024/1440/1920; check no overflow, cropping of logo/copy, visual gap, missing images; simulate missing artwork, compare ad experience and LCP/CLS.
- Check actual category SEO URL vs slug aliases and confirm coverage against live taxonomy.
- No changes to Rails, ActiveAdmin, CLI, production deployment or paid image generation in this draft. Follow-up: approved artwork registry, admin publishing, audit command, visual regression CI.

## Quality gate and asset patch
- `node script/audit-category-branding.mjs` reports local coverage without writing any files.
- `node script/audit-category-branding.mjs --require-artwork` fails for incomplete, invalid or oversized family assets.
- The dedicated Category Branding workflow runs typecheck, targeted Jest tests and the strict artwork gate on PRs. Missing images intentionally block acceptance.
- The supplied binary Git patch contains the 24 reviewed-family WebP files (719534 bytes total) plus the generated registry, with no recompression. Apply from the repository root on this branch using `git apply --check /path/to/avalia-solar-branding-assets-pr341.patch` then `git apply /path/to/avalia-solar-branding-assets-pr341.patch`. Review before commit.
- Staging browser suite (200 cases across 50 slugs and 4 viewport widths): `PLAYWRIGHT_TEST_BASE_URL=https://YOUR-STAGING npx playwright test tests/e2e/category-branding.spec.ts --project=chromium`. Do not run against production by default.
- Remaining: photo approval, exclusive category art, staging results, all enabled locale visual checks, ad review, full ActiveAdmin/Rails and Avalia CLI integration. No release authorization implied.
