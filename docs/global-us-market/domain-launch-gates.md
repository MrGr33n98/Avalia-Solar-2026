# DOM-001–015 — implementation and launch gates

The BR and US storefronts share the existing codebase, database and infrastructure. The US preview remains public-read-only and noindex; no external domain, DNS, certificate, analytics property or identity provider is provisioned by this branch.

| ID | Current code scope | Remaining acceptance |
|---|---|---|
| DOM-001 | Deployment-owned domain registry | Confirm owned hostname |
| DOM-002 | Host resolver with canonical US origin | Two-origin staging |
| DOM-003 | Read-only ActiveAdmin Global Markets | Dynamic domain mutations intentionally prohibited until verified ownership and approval workflow exist |
| DOM-004 | Middleware with US route isolation | Proxy and negative tests in staging |
| DOM-005 | Nginx preview template | nginx -t and approved reload |
| DOM-006 | DNS/TLS runbook | Owned domain, Cloudflare zone, origin TLS, Full (strict) |
| DOM-007 | no-store for US preview | Cache/ISR benchmark on BR and edge rules |
| DOM-008 | Cross-origin country selector | Two-origin staging |
| DOM-009 | Jest contracts + opt-in Playwright | Execute against both owned origins |
| DOM-010 | Identity architecture decision | Implement and validate real SSO with approved central identity service |
| DOM-011 | Localized metadata, US canonical, robots isolation | Indexing off; reciprocal hreflang only for genuine equivalent published pages; no US sitemap until launch |
| DOM-012 | Consent-gated separate US GA runtime | GA property/stream, consent audit, cross-domain attribution configuration and verification; no visitor stitching in preview |
| DOM-013 | US-only opt-in manifest and network-only worker | Installation and rollback across supported browsers; no offline data or mutation queue |
| DOM-014 | Mission Control hub and typed US presence operations | Domain changes remain deployment-only |
| DOM-015 | Validated US name/color build settings | Branding approval; logos use existing assets |

## DOM-010 decision record — Global SSO

Existing Devise/OmniAuth writes BR-domain cookies and redirects to the BR callback. The Doorkeeper MCP authorization server is not assumed to be a web identity provider. Do not broaden cookie Domain, expose a JWT in a URL, or permit arbitrary return URLs. US preview intentionally has no login.

Required implementation:
- Confirm central web identity provider and supported protocol; prefer OIDC authorization code with PKCE S256.
- Register exact HTTPS BR/US redirect URIs with separate clients or explicitly approved client policy. Do not reuse MCP scopes or credentials.
- Store one-time state, nonce, code verifier and expiry in a secure, host-only session; validate issuer, signature, audience, nonce, expiry, redirect URI and code replay; map stable issuer/subject to the existing User record via explicit account linking. Never auto-link by unverified email.
- Issue independent Secure, HttpOnly, SameSite=Lax, host-only web sessions. Enforce existing active/approved user and company authorization rules. Support local logout and defined provider logout/revocation.
- Add CSRF, login fixation, open redirect, code replay, disabled-account, role and cross-market authorization tests. Require security review and staging evidence before exposing US login.
- No SSO implementation or activation is claimed by this ADR.

## Build and deployment checklist

1. Keep all US flags false for the normal production image. The Dockerfile accepts public build arguments; pass them explicitly for a staging image. Never put secrets in NEXT_PUBLIC variables.
2. For US preview use the same owned canonical origin in NEXT_PUBLIC_US_MARKET_ORIGIN (build) and US_MARKET_PUBLIC_ORIGIN (Rails runtime). Set US_MARKET_PREVIEW_ENABLED and US_MARKET_DOMAIN_ENABLED in the Next runtime, and US_MARKET_DIRECTORY_ENABLED in Rails only after migration.
3. Use a distinct GA measurement ID for the optional US stream; analytics remains off by default. No BR tracker, shared consent cookie, linker, ad signals, user identifiers or query-string reporting in the preview. Enhanced measurement and consent handling need external configuration verification before enablement.
4. Run the opt-in two-origin Playwright test with PWA off, then on using PLAYWRIGHT_US_PWA_ENABLED=true. Verify installability manually, validate service worker scope, and test disabling the worker. No offline access to catalog is promised.
5. For rollback turn off runtime preview/domain and rebuild with public flags off; remove US edge routing when appropriate. Do not change BR routing or cookie configuration.
6. Record exact CI, DNS/TLS, browser, analytics and security evidence before declaring any production launch task complete.
