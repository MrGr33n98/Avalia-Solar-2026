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
