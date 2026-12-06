# Design system, UI/UX and frontend
Use existing Avalia Solar brand/components, Carbon-inspired density, Swiss hierarchy, native-like PWA glass bottom nav. No generic stock icons, no invented ratings, no promotional winner. Reuse CompanyLogo, company badge, conversion entitlement and locale contracts. Visual reference is direction not production proof. One identity/header, progressive disclosure; all criteria closed initially. Use neutral evidence chips, separate sponsored content.

## Surfaces
| Screen / component proposed | States / action |
|---|---|
| ServiceOfferCard / OfferList | company logo, service, region, evidence/date, availability unknown/confirmed, select |
| RFQWizard | category, geo, needs, recipient picker, draft, review, submit receipt |
| ApprovalReview | exact recipients/data/action, price/payee when financial, edit/cancel/confirm, expiry; no prechecked consent |
| ProposalInbox / ProposalCard | pending/draft not visible to buyer/published/expired, version, total, terms |
| ProposalComparison | aligned columns, compact sticky identity, differences + unknown, one group open |
| NegotiationThread | version history, changes requested, provider response, document handoff |
| SlotPicker | real slots, local TZ, hold expiry, conflict recovery |
| ContractReview | supplier, buyer, scope, total, terms, download, sign link, status |
| CheckoutReview | amount, currency, merchant, refund terms, hosted payment, processing/failure |
| ProjectTimeline | server milestones, evidence, actual progress, no fake completion |
| SupportCase | refund/cancel/dispute, timeline, receipt, support |
| CapabilityFallback | host unsupported / auth required / provider unavailable; safe handoff |

## Tokens (proposed CSS px)
Spacing 4/8/12/16/24; mobile gutter 12–16; text 13–14 body / 16–20 headings; line height 1.4–1.6; touch targets >=44x44, controls min44, radius 10–12; brand primary tokens from repo, semantic success/warning/danger with text not color alone. Focus visible 2px contrast, WCAG AA 4.5:1 normal text, dynamic type and 200% zoom. Use CSS sticky with safe areas measured per host; no overlays cover final CTA. Reduced motion 0, else 160–220ms. No fixed checkout footer competing with bottom nav.
## Frontend contracts
Next.js server-first read data, client islands for wizard/accordion/approval UI, cache invalidation on revision; never store bearer tokens or signed approval in localStorage; use same-site secure session or OAuth host bridge. Form errors mapped by field, accessible live status. React keys resource/revision, cancel stale requests, optimistic UI only for reversible draft edits. External host components use schema-versioned data, ui:// resources where supported, CSP allowlists, no arbitrary iframe/payment forms; fallback text+trusted URL. Payment method handled only by PSP. No auto-generative summaries; if AI later, cite data, mark uncertainty, no write authorization.
## i18n and RTL readiness
Use existing translation provider, pluralization, Intl currency/date/number, avoid truncating legal terms. Country/legal copy version separate from language. QA PT-BR/EN/ES/PT-PT/ZH-CN at 320/375/390/430/768/1024/1440; Safari iOS/PWA, Android Chrome, desktop; browser back, refresh, expired sessions, slow network and safe area.
## Acceptance
No duplicate company identity, no fake badges, no CTA when ineligible, no hidden destructive actions, approval summary always visible before commit, correct pending receipt. Screenshot diff and Playwright; audit keyboard + VoiceOver/TalkBack manually. Performance budgets in PRD.

