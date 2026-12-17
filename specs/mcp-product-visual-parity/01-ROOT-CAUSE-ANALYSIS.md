# Root Cause Analysis (RCA) — Ausência de Imagens e Logotipos nos Widgets MCP de Produtos

## 1. Evidência Empírica do Catálogo (Read-only em Produção)

Amostragem integral das 78 páginas de `GET https://api.avaliasolar.com.br/api/v1/products?per_page=100`:

| Métrica observada | Valor | Percentual | Detalhamento |
| --- | ---: | ---: | --- |
| Produtos ativos amostrados | 7.735 | 100,00% | Base ativa retornada pela API pública |
| `image_url` nulo no banco/API | 0 | 0,00% | Todos retornam string em `image_url` |
| Caminhos de template ilustrativo (`/product-templates/solar-panel/*.webp`) | 7.732 | 99,96% | `generic.webp` (4.057), `bifacial.webp` (3.292), `flexible.webp` (187), `bipv.webp` (113), `full-black.webp` (83) |
| URLs HTTPS externas/oficiais | 3 | 0,04% | ZK Inverter IDs 7740, 7741 e 7742 em `https://avalia-backups.nyc3.digitaloceanspaces.com/products/zk-inverter/` |
| Produtos com `brand.logo_url` preenchido | 7.509 | 97,08% | Origem `https://api.avaliasolar.com.br/rails/active_storage/blobs/proxy/...` |
| Produtos com `brand.logo_url` nulo | 226 | 2,92% | Marcas sem anexo de logo |

Verificação HTTP direta de ativo WebP em produção:
- `GET/HEAD https://www.avaliasolar.com.br/product-templates/solar-panel/generic.webp` → `HTTP/1.1 200 OK`, `Content-Type: image/webp`, `Content-Length: 27462`.

Os 8 templates declarados em [manifest.json](../../AB0-1-front/public/product-templates/solar-panel/manifest.json) existem em [AB0-1-front/public/product-templates/solar-panel/](../../AB0-1-front/public/product-templates/solar-panel/):
`bifacial.webp`, `bipv.webp`, `flexible.webp`, `full-black.webp`, `generic.webp`, `monocrystalline.webp`, `polycrystalline.webp`, `thin-film.webp`.

## 2. Causas Raiz Confirmadas

### RC-1 — `MediaUrl.allowed` retorna `nil` silenciosamente para caminhos relativos e origens não listadas
Em [media_url.rb](../../AB0-1-back/app/services/mcp/public/media_url.rb), `Mcp::Public::MediaUrl.allowed(value)` exige `URI::HTTPS` absoluta com `origin` contida em `ENV['MCP_UI_RESOURCE_DOMAINS']`.
- Como 7.732 de 7.735 produtos armazenam caminhos relativos (`/product-templates/solar-panel/*.webp`), `URI.parse` não produz `URI::HTTPS` → `allowed` retorna `nil`.
- Não havia método de diagnóstico para distinguir ausência de valor no banco (`missing_in_db`), template ilustrativo (`illustrative_template`), URL inválida (`invalid_url`) e origem fora da allowlist (`blocked_origin`).

### RC-2 — Risco semântico de `NO FAKE PRODUCT IMAGES` ao promover templates em `identity.image_url`
Os arquivos `/product-templates/solar-panel/*.webp` são **ilustrações técnicas por família**, não fotografias oficiais de SKU.
- Preencher `identity.image_url` diretamente com esses templates faria os clientes interpretarem um desenho ilustrativo como foto oficial do fabricante.
- **Resolução correta:** preservar `identity.image_url` estritamente para fotos oficiais (`official`, ex.: anexos ActiveStorage em `images` ou URL oficial allowlisted não pertencente a `/product-templates/`), mantendo `identity.image_url = nil` para templates, e expor metadado explícito `identity.visual` (`kind: 'official' | 'illustrative' | 'none'`, `is_illustrative`, `label`, `template_key`, `reason`, `image_status`).

### RC-3 — `ProductThumb` e superfícies W2–W4 ignoram templates WebP e `brand.logo_url`
- [ProductThumb.tsx](../../packages/mcp-ui/src/widgets/shared/ProductThumb.tsx) aceita apenas `imageUrl`; quando recebe `null` (99,96% dos SKUs) ou erro de carregamento, renderiza apenas iniciais tipográficas (`initialsForName`).
- [ProductsWidget.tsx](../../packages/mcp-ui/src/widgets/ProductsWidget.tsx), [ProductDetailView.tsx](../../packages/mcp-ui/src/widgets/ProductDetailView.tsx) e [ProductCompareView.tsx](../../packages/mcp-ui/src/widgets/ProductCompareView.tsx) nunca consomem `identity.brand.logo_url` (presente em 97,08% do catálogo), nem exibem indicação explícita de `Imagem ilustrativa`.

### RC-4 — Origens de fallback no CSP do `ResourceRegistry`
Em [resource_registry.rb](../../AB0-1-back/app/services/mcp/ui/resource_registry.rb), `public_logo_resource_domains` incluía apenas `avalia-backups.nyc3.digitaloceanspaces.com` e CDN. Em ambientes em que `MCP_UI_RESOURCE_DOMAINS` não inclui explicitamente `https://www.avaliasolar.com.br` (templates) e `https://api.avaliasolar.com.br` (ActiveStorage proxy dos logotipos de marca), o host MCP bloquearia imagens por CSP `resourceDomains`.
