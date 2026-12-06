# Wave 3 — completion of the planned workspace adoption
Branch feat/enterprise-ultra-pro-glass-completion, cumulative implementation based on #346 and #347. This document distinguishes runtime changes, static evidence, automation and manual verification.
## Runtime changes
- Ads: shared geometry, wrapping period/creation/guide controls, compact metrics; quota, campaign workflow and backend contracts unchanged.
- Webhooks: compact workspace header, existing actions preserved.
- Settings: adaptive tab height, wrapping controls and shared card geometry; moderation, UTM, team shortcut and tour retained.
- Team: compact metrics and tabs, permissions, invitations and actions retained.
- Subscription: compact header and data cards, existing billing management, feature access and checkout callbacks.
- AI Studio: compact forms, time controls, preview and publication actions; no model, workflow semantics or public activation changes.
- Reputation widgets and Content Studio: shared surfaces and spacing, preview and static exports retain their original behavior.
- Badges: compact official-status presentation; issuance and downloads remain gated on actual awards.
- Media: compact overview grid, upload/folder controls, adaptive gallery and preserved data/actions.
- Support: shared spacing, responsive cards, sticky support panel limited to desktop.
- Shell: removed 3 additional duplicated headings (billing, ads, media), preserved feature guards. Reviews retains an h2 as its canonical heading.
- Glass: dashboard semantic palette replaces fixed light/dark colors for all supported themes; original floating geometry, 18px blur, saturation, keyboard and reduced motion retained.
## Validation
Static panel inventory: 40 panel IDs in exact order versus Wave 2; original registry and aliases untouched. No new dependency, endpoint, schema or database change. Existing five focused unit suites extended. Added a dedicated Chromium critical gate using existing deterministic dashboard mock contract: 12 widths (320–1920), light/darkmodern/monokai, button bounds, touch targets, labels, nav lens, blur, overflow, keyboard Escape, accessibility via axe, screenshot attachments and lab observations (TTFB, observed LCP, layout shift sum, DOM/resources). The sum of shifts across a resize sequence is diagnostic, not production CLS. No claim of field INP/LCP or a before/after performance delta.
## Previous workflow evidence (checked on 2026-12-05)
PR #346: seven of seven workflows successful. PR #347: two of two workflows successful. Because stacked PRs do not trigger the full main-target CI, the cumulative completion PR is intentionally targeted at main, so all applicable CI gates can run on the integrated candidate. Do not independently merge earlier drafts and then merge this candidate without rechecking its diff.
## Remaining release gates
The integrated candidate requires all applicable CI tests and new browser gate to pass. The full 47-task program cannot be declared complete from static inspection: exhaustive per-role action/field parity, actual before/after performance baseline, deep-link and dirty-form/tenant behavior across all workspaces, manual VoiceOver/TalkBack, physical iOS Safari and standalone PWA, Android, cross-browser desktop, contrast of legacy controls and staging review remain to be validated. Dedicated quote form and other product surfaces require their own consumer audit; sponsored-description is an existing placeholder, not a newly implemented editor. Do not mark these as done or invent missing functionality. No merge/deployment in this delivery. Rollback: revert the integrated PR, without database migration.
