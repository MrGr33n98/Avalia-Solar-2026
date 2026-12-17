# Especificações Técnicas — MCP Product Visual Engine Parity

## 1. Diagnóstico de URL (`Mcp::Public::MediaUrl`)

`MediaUrl.allowed(value)` permanece inalterado quanto à segurança: aceita apenas `URI::HTTPS`, sem `userinfo`, `<= 2048` bytes e com origem autorizada.
Novo método `MediaUrl.diagnose(value, allowed_origins: effective_allowed_origins)`:
- `status: 'missing_in_db'` quando `value.blank?`
- `status: 'illustrative_template'` quando `value` referencia `/product-templates/solar-panel/<key>.webp` (relativo ou sob origem oficial allowlisted)
- `status: 'invalid_url'` quando não é string válida, excede 2048 bytes, não é `https://`, possui `userinfo` ou lança `URI::InvalidURIError`
- `status: 'blocked_origin'` quando é HTTPS válido cuja origem não pertence à lista efetiva (`MCP_UI_RESOURCE_DOMAINS` + origens derivadas de Spaces/Storage + `https://www.avaliasolar.com.br` + `https://api.avaliasolar.com.br` quando configurado no ambiente MCP)
- `status: 'allowed'` quando HTTPS válido e dentro das origens permitidas

## 2. Resolução Visual no Backend (`Mcp::Public::ProductVisualResolver`)

Entradas: `product` (ActiveRecord `Product`), `allowed_origins`.
Saída para `identity`:
- `identity.image_url`: URL HTTPS oficial **somente** quando `product.images.attached?` gera URL allowlisted **ou** `product.image_url` tem `status == 'allowed'` e **não** é template `/product-templates/`. Caso contrário, `nil` (nunca disfarçar template ilustrativo ou URL bloqueada como foto oficial).
- `identity.visual`:
  ```json
  {
    "kind": "official | illustrative | none",
    "src": "https://... | null",
    "is_illustrative": false,
    "label": "Foto oficial | Imagem ilustrativa | Sem imagem",
    "template_key": "generic | bifacial | ...",
    "alt": "Descrição acessível em pt-BR",
    "reason": "official_sku_media | db_template_path | rule_match | unknown_family_no_official_image | blocked_origin | invalid_url | missing_in_db",
    "image_status": "official | illustrative_template | missing_in_db | blocked_origin | invalid_url"
  }
  ```
Regras de classificação para `illustrative` (paridade 1:1 com `SolarPanelVisualEngine`):
1. Somente aplicar fallback de painel quando a família técnica (`spec_template.product_type`, categorias ou título/descrição) identificar painel/módulo fotovoltaico (excluir inversores, baterias, carregadores EV, estruturas).
2. Precedência exata de texto normalizado (com remoção de acentos):
   `flexible` → `bipv` → `bifacial` → `full-black` → `thin-film` → `polycrystalline` → `monocrystalline` → `generic`.
3. Regra anti-chute: se houver conflito (`monocrystalline` + `polycrystalline` sem outro critério dominante) ou se `template_key` do path DB diferir do válido na lista dos 8 arquivos, normalizar somente para uma das 8 chaves válidas do manifesto; jamais inventar tecnologia quando só houver termos de célula (`TOPCon`, `PERC`, `HJT`, `N-Type`, `Half-Cell`) → usar `generic`.
4. Famílias não-painel (`solar.inversor`, `solar.bateria`, `ev.carregador`, ou desconhecidas) sem foto oficial retornam `kind: 'none'`, `src: null`, mantendo representação neutra sem imagem falsa de painel.

## 3. Contrato Zod (`packages/mcp-ui/src/contracts/products.ts`)

Adicionar `ProductVisualSchema` e propriedade opcional `visual: ProductVisualSchema.nullable().optional()` em `ProductIdentitySchema`. Payloads legados sem `visual` continuam válidos.

## 4. CSP e Origens no `ResourceRegistry`

Em `Mcp::Ui::ResourceRegistry#public_logo_resource_domains`, incluir:
- `https://avalia-backups.nyc3.digitaloceanspaces.com`
- `https://avalia-backups.nyc3.cdn.digitaloceanspaces.com`
- `https://www.avaliasolar.com.br`
- `https://api.avaliasolar.com.br`

## 5. Padronização UI MCP (`ProductThumb` + `BrandIdentityBadge`)

1. **`ProductThumb`:**
   - Recebe `name`, `imageUrl`, `visual`, `productType`, `categories`, `shortDescription`, `size` (`56` cards, `64` detalhe, `32` tabela comparativa) e `showCaption` opcional.
   - Cadeia de resolução:
     1. Foto oficial (`visual?.kind === 'official'` com `src`, ou `imageUrl` HTTPS válido não-template).
     2. Se `img` falhar (`onError` / HTTP 404) ou não houver foto oficial → `visual?.kind === 'illustrative'` (validando URL HTTPS) ou `resolveProductIllustrativeFallback` (`solar.painel` → uma das 8 WebPs em `https://www.avaliasolar.com.br/product-templates/solar-panel/<key>.webp`).
     3. Se template também falhar (`onError`) ou família não for painel sem foto → fallback neutro com ícone vetorial geométrico limpo / iniciais (`initialsForName`), sem quebrar contraste em light/dark.
   - Quando o asset exibido for ilustrativo (`isIllustrative = true`), exibir identificação explícita `"Imagem ilustrativa"` (selo discreto/legenda ou `title`/chip acessível fora de corte de texto, sem poluir células compactas de `32px`, mantendo rótulo semântico legível).
2. **`BrandIdentityBadge`:**
   - Recebe `brand` (`{ id, name, slug, logo_url, initials } | null`) e tamanho compacto (`18px`/`20px`).
   - Se `logo_url` HTTPS válido carregar → exibe miniatura da marca separada do nome e sem competir com a foto do produto; se ausente ou erro de carregamento (`onError`), exibe badge/iniciais neutras da marca + nome textual, garantindo 100% de legibilidade nos 97,08% com logo e nos 2,92% sem logo.
3. **Orçamento & Responsividade:**
   - `280px` a `1120px` sem overflow horizontal (`scrollWidth <= clientWidth`).
   - Temas `light` e `dark` com conformidade WCAG AA (`axe-core`).
   - Manter todos os bundles em `packages/mcp-ui/dist/` abaixo do teto de 150 KiB gzip (`scripts/bundle-budget.test.mjs`).
