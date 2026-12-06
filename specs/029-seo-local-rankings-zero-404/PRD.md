# PRD — Zero 404 em Rankings Locais (`/melhores-empresas`) e Consolidação de Rotas Legadas

- **Spec ID:** `029-seo-local-rankings-zero-404`
- **Status:** Implementação em andamento
- **Domínio:** SEO Programático / Descoberta Local (`LocalRankingsDiscovery`)
- **Evidência Primária:** Exportação Google Search Console `sc-domain:avaliasolar.com.br` (`2026-12-06`, problema `Não encontrado (404)` — `1.447` páginas afetadas; amostra de `1.000` URLs em `Tabela.csv`).

---

## 1. Declaração de Capacidade (Capability Statement)

**Quem é beneficiado:** consumidores em busca de instaladores solares por cidade/categoria, buscadores (Googlebot) e agentes de resposta (AEO/GEO).  
**O que passa a existir:** um diretório `/melhores-empresas` orientado exclusivamente por dados reais elegíveis do backend (zero produto cartesiano estático) somado a redirecionamentos `301` para rotas legadas.  
**Qual resultado muda:** elimina a origem de **96,8%** (`968/1.000` URLs da amostra) dos `1.447` erros `404` no Google Search Console, estanca o desperdício de crawl budget e garante que 100% dos links internos em `/melhores-empresas` resolvam para páginas reais (`200 OK`, indexáveis).

---

## 2. Root Cause Analysis (Blameless, Baseada em Evidências)

### 2.1 Timeline Factual (`Gráfico.csv` do GSC)
- `2026-09-13`: `590` páginas em `Não encontrado (404)`.
- `2026-09-21`: `627` páginas.
- `2026-10-19`: salto para `898` páginas (`+271`).
- `2026-10-23`: salto para `1.118` páginas (`+220`).
- `2026-11-13` → `2026-11-16`: salto para `1.355` → `1.436` páginas.
- `2026-11-27` → `2026-11-29`: `1.447` páginas afetadas.

### 2.2 Fatores Contribuintes (Múltiplas Camadas)
1. **Produto cartesiano cego na camada de apresentação (`AB0-1-front/app/melhores-empresas/page.tsx`)**:
   - A página buscava todas as categorias com `companies_count > 0` e cruzava cada categoria com toda a lista estática `SEO_CITIES`, gerando links `<Link href="/melhores-empresas/{cat}/{uf}/{cidade}">` sem verificar se havia empresas reais naquela interseção.
   - A rota destino (`/melhores-empresas/[category_slug]/[state]/[city]/page.tsx`) corretamente retorna `notFound()` quando `companies.length === 0`, transformando cada célula vazia da matriz em um `404` interno rastreável pelo Googlebot (`968/1.000` URLs = `96,8%`).
2. **Desacoplamento entre a fonte de verdade do sitemap e o índice HTML**:
   - O backend já possuía `GET /api/v1/sitemaps/local_rankings` filtrando `COUNT(companies.id) >= 3`, mas a página `/melhores-empresas` não consumia esse contrato.
3. **Ausência de teste automatizado de invariante (TDD)**:
   - Nenhum teste garantia que o índice `/melhores-empresas` só pudesse emitir URLs presentes no conjunto de combinações elegíveis do backend.
4. **Rotas legadas e links malformados sem `301` (`3,2%` restantes)**:
   - `/advertise` (`2`), `/categories/*/(reviews|guides|about)` (`6`), `/companies/*/reviews` (`1`), `/blog/www.avaliasolar.com.br` (`1`, link relativo sem `https://`), além de `50` URLs vazadas em `app.avaliasolar.com.br` e `7` no apex sem `www` (endereçadas no PR #355).

---

## 3. Invariantes e Restrições de Engenharia

| ID | Tipo | Invariante / Restrição |
|---|---|---|
| `INV-01` | Domínio | **Zero Produto Cartesiano:** `/melhores-empresas` só pode renderizar links para combinações `(category_slug, state, city_slug)` explicitamente retornadas por `GET /api/v1/sitemaps/local_rankings`. |
| `INV-02` | Domínio | **Normalização & Unicidade:** toda entrada é validada contra as 27 UFs brasileiras (`[a-z]{2}`), slugs sanitizados e deduplicada por `category_slug\|state\|city_slug`. |
| `INV-03` | Resiliência | **Degradação Segura (Fail-Closed sem 404):** em timeout/erro HTTP/JSON inválido do backend, o repositório retorna `[]` e renderiza estado vazio limpo — **nunca** faz fallback para produto cartesiano estático. |
| `INV-04` | SEO / Protocolo | **Preservação de Autoridade:** rotas legadas conhecidas (`/advertise`, `/categories/:slug/(reviews\|guides\|about)`, `/companies/:slug/reviews`, `/blog/www.avaliasolar.com.br`) retornam HTTP `301` permanente para seus destinos canônicos. |
| `INV-05` | Dados | **Zero Mock Data:** nenhum contador ou cidade fictícia pode ser exibido; `companies_count` só aparece quando retornado pelo backend. |

---

## 4. Não-Objetivos (Non-Goals)
- Não remover ou alterar a rota de detalhe `/melhores-empresas/[category_slug]/[state]/[city]` (que já protege contra thin pages com `notFound()` e `robots`).
- Não criar redirects individuais para slugs de empresas excluídas sem evidência de backlinks externos (avaliados separadamente com o CSV completo de slugs).
- Não alterar banco de produção nem fazer deploy automático neste PR.

---

## 5. Metas e KPIs de Sucesso

| Métrica | Baseline (`2026-12-06`) | Meta 30 dias pós-deploy | Meta 90 dias |
|---|---:|---:|---:|
| Erros `Não encontrado (404)` no GSC | `1.447` | `<= 300` | `<= 50` |
| % de links 404 originados em `/melhores-empresas` | `96,8%` (`968/1.000`) | `0%` | `0%` |
| Taxa de URLs indexáveis em `/melhores-empresas` | `< 10%` | `100%` | `100%` |
| Tempo de resposta cacheado (ISR) de `/melhores-empresas` | Variável | `< 200 ms` (warm) | `< 150 ms` |
