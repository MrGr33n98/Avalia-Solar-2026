# Product comparison build activation

Root cause: PR #374 merged and all seven PR workflows passed, but NEXT_PUBLIC_PRODUCT_COMPARISON_MODAL_V1 was not declared as a Docker build ARG/ENV nor passed by either production build workflow. Next.js inlines public environment values at compile time. A runtime container variable or a PWA reload cannot enable a bundle built without it.

Fix: declare the flag in Dockerfile.frontend with local default false; pass it to Next build; check that enabled output contains the shared dock marker. Both production pipelines pass the GitHub repository variable with fallback true for this explicit comparison rollout; staging uses its own variable with fallback true. Set the appropriate variable to the literal string false and rebuild to roll back. Existing deployment health checks and CI gates remain unchanged.

Scope: only the public comparison UI flag. Technical filter pilot, save, RFQ, intent analytics and source publication retain their independent gates. No dataset changes or migration executed here. Bundle marker is a build guard, not a browser test.

Acceptance after deployment: confirm release SHA, backend comparison endpoint and migrations; open a public active product directly on PWA and desktop; compare checkbox present without login, select two eligible products, open modal, verify Ads slot/fallback and selection after navigation/reload. If older service worker controls the PWA, verify with fresh browser session and inspect update lifecycle. A successful PR alone does not prove deployed availability.
