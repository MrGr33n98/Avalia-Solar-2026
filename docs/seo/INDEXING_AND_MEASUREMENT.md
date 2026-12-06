# Indexação, Medição (GSC) e Auditoria de Rotas `/[locale]`

## 1. IndexNow (`INDEXNOW_ENABLED`)

- **Backend (`IndexNow::Client` + `IndexNow::SubmitUrlsJob`)**:
  - Controlado por feature flag (`INDEXNOW_ENABLED=true`) e chave (`INDEXNOW_KEY`) + host (`INDEXNOW_HOST`, padrão `www.avaliasolar.com.br` quando configurado).
  - Envia URLs via `POST https://api.indexnow.org/indexnow` em lotes de até `10.000` URLs por chamada, com deduplicação de 10 minutos em `Rails.cache` e retry exponencial no Sidekiq (`attempts: 5`).
  - Disparado via `after_commit` (`IndexNowNotifiable`) em `Company`, `Product` e `Review` (somente quando `IndexNow::Client.configured?` é verdadeiro).
- **Frontend (`/<INDEXNOW_KEY>.txt`)**:
  - `next.config.js` (`afterFiles` rewrite) direciona `/:key([a-zA-Z0-9-]{8,128}).txt` para `/api/seo/indexnow-key?key=:key`.
  - `/api/seo/indexnow-key` só responde `200 text/plain` com a chave quando `INDEXNOW_ENABLED=true` e `key` coincide exatamente com `process.env.INDEXNOW_KEY`. Caso contrário retorna `404`.
  - Nunca armazene a chave no repositório: configure `INDEXNOW_KEY` apenas em variáveis de ambiente/secrets.

## 2. Google Search Console no CI (`scripts/seo/post-deploy-audit.py`)

- Quando `GSC_SERVICE_ACCOUNT_JSON` (JSON da service account) ou `GOOGLE_APPLICATION_CREDENTIALS` (caminho para arquivo JSON) estiver configurado no ambiente:
  - O script autentica via JWT RS256 (`https://oauth2.googleapis.com/token`, escopo `https://www.googleapis.com/auth/webmasters.readonly`).
  - Consulta a propriedade `GSC_SITE_URL` (padrão `sc-domain:avaliasolar.com.br`):
    - Status de sitemaps (`errors`, `warnings`, `lastSubmitted`, `contents`).
    - Consultas de Search Analytics para **7 dias** e **28 dias**.
- Quando nenhuma credencial estiver configurada, o relatório mantém `gsc.status = "not_collected"` sem quebrar a auditoria pública.
- **Permissão necessária no Search Console**: conceder acesso de leitura (**Restricted** ou **Full User**) para o `client_email` da service account na propriedade `sc-domain:avaliasolar.com.br`.

## 3. Auditoria das Rotas `/[locale]` (Proposta — sem alteração de indexação neste PR)

Auditoria realizada em `AB0-1-front/app/[locale]/` e `AB0-1-front/lib/i18n/seo.ts`:

- **Estado atual**:
  - `app/[locale]/page.tsx`, `app/[locale]/[resource]/page.tsx` e `app/[locale]/[resource]/[slug]/page.tsx` exigem `I18N_PUBLIC_ROUTES_PREVIEW_ENABLED === 'true'`; caso contrário retornam `404` (`notFound()`).
  - Todas usam `internationalPreviewMetadata(...)` (`noindex, nofollow`).
  - `app/[locale]/page.tsx` e `app/[locale]/[resource]/page.tsx` renderizam os componentes principais em **português** (`<Home />`, `<CompaniesPage />`, `<ProductsPage />`, `<CategoriesPage />`, `<BlogIndexPage />`) com apenas `title`/`intro` traduzidos em `INTERNATIONAL_COPY`.
  - Apenas `app/[locale]/[resource]/[slug]/page.tsx` possui renderização localizada real via `getInternationalPage(locale, resource, slug)` (com `PROFILE_COPY`, `REVIEW_COPY`, `TECHNICAL_COPY`, `SECTION_COPY`), sujeita à disponibilidade de conteúdo traduzido publicado.
- **Proposta para decisão antes de habilitar indexação internacional**:
  - **Opção (a) — Recomendada**: manter `noindex` e fora dos sitemaps para `/[locale]` e `/[locale]/[resource]` enquanto renderizarem cópia em português; habilitar `index` + `catalogAlternates` (`hreflang`) **exclusivamente** para `/[locale]/[resource]/[slug]` quando houver conteúdo traduzido completo e publicado (`getInternationalPage` com tradução validada).
  - **Opção (b)**: manter todo o prefixo `/[locale]` em `noindex` e bloqueado para crawlers públicos até que home, listagens e páginas de detalhe tenham tradução integral e revisão editorial.
