# Multi-domain preview — shared infrastructure

## ADR
One Next.js/Rails codebase and shared PostgreSQL/Redis/Sidekiq. A trusted, deployment-configured US origin resolves to the US directory, never to the BR catalog. The domain is not a tenant authorization credential. No domain purchase or DNS change is implied.

## Flags (default off)
- Rails: US_MARKET_DIRECTORY_ENABLED=true
- Next server: US_MARKET_PREVIEW_ENABLED=true, US_MARKET_DOMAIN_ENABLED=true
- Next build: NEXT_PUBLIC_US_MARKET_PREVIEW_ENABLED=true, NEXT_PUBLIC_US_MARKET_DOMAIN_ENABLED=true, NEXT_PUBLIC_US_MARKET_ORIGIN=https://www.avaliasolar.com (example only)

Origin must be HTTPS with no userinfo, path, query, custom port, or reserved BR/internal hostname. Build and runtime configuration must match. Reserved US hostnames fail closed when inactive. No arbitrary host-derived redirects.

## Preview behavior
US host root rewrites internally to /markets/us. Other routes and all API/mutation requests are denied; no BR ads, navigation, login, analytics, PWA registration or catalog fallback. US API calls are server-side to the existing Rails API. /markets/us remains available as a BR-host preview when enabled. Country switch is a full document navigation to avoid shared client state across markets. No SSO, cookie sharing, paid features, indexation or hreflang yet.

## Infrastructure
1. Confirm ownership, target host and TLS; use separate Cloudflare zone.
2. Add DNS to the existing reverse proxy, Cloudflare Full (strict), valid origin certificate, preserve validated Host; configure a default reject vhost and restrict direct origin access.
3. Review infra/nginx/us-market.preview.conf.example and adapt to actual server. Do not install as-is. Validate nginx -t, backup and reload only after approval.
4. Bypass Cloudflare/Nginx caching for US preview (including HTML/RSC), do not cache responses or run legacy PWA/service workers on US host.
5. Check BR performance: the preview uses request headers in root layout only when enabled, which may make BR routes dynamic. Benchmark ISR/cache and Core Web Vitals; use a separate Next process of the same image on the same infrastructure or route-group refactor if regression is unacceptable.
6. Run staging smoke on both origins; verify US /companies, /api/v1/companies, /dashboard, /manifest.webmanifest and /sitemap.xml return 404, verify spoofed shell headers do not change BR content, inspect browser network for BR ads and tracking.
7. Rollback by disabling domain and preview flags, removing public navigation and DNS/vhost only if appropriate. Keep BR configuration unchanged.

## Not included
Domain registration/SSL issuance, production DNS changes, dynamic database-backed domain management, global SSO, US legal onboarding, country-specific advertisements, SEO, monetization, full localized app shell and additional countries. These require separate approval and integration tests before launch.

## Operator diagnostics
Set `US_MARKET_PUBLIC_ORIGIN` in Rails to the same approved HTTPS origin as the Next build. The ActiveAdmin Global Markets page and `avalia mission hub global_markets` display the expected origin, currency, directory flag and presence counts. They are deliberately read-only and do not certify DNS/TLS or change deployment flags. Use the opt-in Playwright staging test with explicit BR and US origins for external checks.

### Two-origin staging smoke
Build the staging frontend with `NEXT_PUBLIC_PUBLIC_ORIGIN` pointing to the BR staging origin, and the existing US origin/preview flags set for staging. Run from AB0-1-front:

```sh
PLAYWRIGHT_GLOBAL_MARKETS_STAGING=true \
PLAYWRIGHT_BR_MARKET_ORIGIN=https://br-staging.example \
PLAYWRIGHT_US_MARKET_ORIGIN=https://us-staging.example \
npx playwright test tests/e2e/global-us-market.spec.ts --project=chromium
```

Replace example origins with owned staging hosts. The tests are opt-in and do not replace production readiness verification.

## DOM-011–015 capability increment
The US preview has localized metadata, a canonical only on the approved origin, robots disallow, no sitemap and no fabricated hreflang. Indexing remains disabled. Optional US-only manifest and network-only worker use `NEXT_PUBLIC_US_PWA_ENABLED`; never enable legacy BR offline queues on US. `NEXT_PUBLIC_US_BRAND_NAME` and `NEXT_PUBLIC_US_BRAND_COLOR` are validated build settings; images reuse the existing logo assets. The US analytics runtime requires `NEXT_PUBLIC_US_ANALYTICS_ENABLED=true`, a separate `NEXT_PUBLIC_US_GA_MEASUREMENT_ID`, canonical US origin, and explicit local consent. Advertising storage stays denied; GPC is respected. Cross-domain visitor stitching, GA admin configuration and consent audit integration remain out of scope until reviewed. All optional flags default false. Dockerfile accepts the public build arguments; production CI/CD variables and DNS remain unchanged. See `domain-launch-gates.md` for SSO and deployment blockers.
