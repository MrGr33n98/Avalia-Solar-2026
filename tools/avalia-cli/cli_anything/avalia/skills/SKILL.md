---
name: cli-anything-avalia
description: Agent-Native Enterprise Operating & Growth CLI for Avalia Solar 2026 (486 commands across 64 domain groups covering Spec 028 + Spec 029 + Spec 030: tools, auth, context, policy, plan, audit, crm, waha, company, category, brands, services, storefront, products, reviews, trust, ranking, billing, proposals, projects, leads, analytics, intent, demand, growth, users, privacy, notifications, messaging, chat, reviewer, social, groups, moderation, ops, workflow, cron, jobs, mcp, gsc, seo, aeo, research, news, knowledge, content, market, admin).
---

# cli-anything-avalia (v0.15.0)

Agent-Native Command Line Interface for the **Avalia Solar 2026** platform, built with the [HKUDS/CLI-Anything](https://github.com/HKUDS/CLI-Anything) 7-Phase methodology + **Spec 035 Rich CLI Design System & Smart Shell** (`avalia`, `avalia <domínio>`, `avalia shell`, `avalia menu`, `avalia tree`, `avalia completion bash|zsh|fish`, `--no-color`, `--theme dark|light|mono`). It provides zero-boot, deterministic access to all **11 Enterprise Pillars (Spec 029)** + **18 Growth Subdomains (Spec 030)** + **ActiveAdmin/Media/DAM/SEO/GSC/Research (Spec 028)** (`R0..R3` risk tiers) with dynamic Tool Registry introspection (`avalia tools list|search|describe|coverage`), pure `--json` output, and Plan/Apply (`--dry-run` / `--apply --reason`) governance.

## Comandos Principais por Domínio

### 1. ActiveAdmin Parity (`avalia admin ...`)
- **Companies (`avalia admin companies ...`):**
  - `moderation-queue`: Fila de moderação de empresas pendentes (`pending_review`).
  - `moderate`: Aprovação, rejeição (com motivo obrigatório), suspensão e reativação.
  - `show`: Visão 360° com 14 painéis (Identidade, Operações, Comparador, SEO, Scores, ICP, Categorias, Botões CTA, Produtos, Membros, Reviews).
  - `update`: Atualização cadastral e atributos de perfil.
  - `sync-primary-category`: Atribuição em lote de `primary_category_id`.
  - `sync-score-tables`: Sincronização de read-models de scores com `companies`.
  - `icp`: Gestão de perfil de cliente ideal (`company_icp_profiles`).
  - `buttons`: Gestão de CTAs e botões personalizados (`company_buttons`).
- **Categories (`avalia admin categories ...`):**
  - `show`: Categoria 360° + Avaliação algorítmica de indexabilidade (`CategoryDiscovery::IndexabilityPolicy`).
  - `upsert`: Criação e edição de categorias com redirects automáticos em `category_slug_redirects`.
  - `unassign`: Desvinculação empresa-categoria (`categories_companies`).
  - `solution-types`: Tipos de soluções técnicas (`category_solution_types`), com `seed_defaults` para desbloqueio de SEO.
  - `wizard-audit`: Auditoria de Lead Wizard legado e versões normalizadas.
  - `editorial-revisions`: Histórico editorial, publicação e rollback de revisões.
- **Products, DAM & Enterprise Media (`avalia admin products ...` / `avalia products ...` / `avalia catalog ...`):**
  - `list`: Listagem com filtros por status, categoria e marca.
  - `get`: Ficha técnica e especificações do produto.
  - `create`: Cadastro no catálogo mestre.
  - `update`: Atualização de estoque, preço e status.
  - `archive`: Arquivamento seguro de produto.
  - `overview-360`: Visão agregada 360° de produtos, ofertas e empresas.
  - `offers`: Gestão de ofertas comerciais (`product_offers`).
  - `documents`: Gestão de Documentos Digitais (DAM) para manuais, garantias e datasheets técnicos (PDF até 25MB) via model `DigitalAsset`.
  - `media list`: Listagem de anexos ActiveStorage e blobs de produtos com URLs diretas DigitalOcean Spaces.
  - `media get`: Ficha técnica detalhada de anexo e blob (checksum MD5, key Spaces, MIME type, tamanho formatado).
  - `media upload`: Upload de imagem local para DigitalOcean Spaces e ActiveStorage com validação MIME/5MB e quotas de plano.
  - `media import-url`: Download de imagem de URL remota, gravação no Spaces e vinculação automática ao produto.
  - `media bulk-upload`: Varredura de pasta com matching por SKU ou ID e envio em lote com governança de slots.
  - `media remove`: Remoção de anexo de produto e purga atômica de blob órfão no Spaces.
  - `media primary`: Promoção de anexo para a coluna `image_url` principal do produto.
  - `media optimize`: Auditoria de catálogo para identificar PNGs pesados (>200KB) e JPEGs (>400KB) candidatos a WebP.
  - `media duplicates`: Detecção de imagens duplicadas por checksum MD5 no ActiveStorage com cálculo de MB desperdiçados.
  - `media missing`: Auditoria de produtos sem imagem cadastrada e taxa de cobertura visual do catálogo.
  - `media doctor`: Diagnóstico geral de saúde da infraestrutura ActiveStorage, DigitalOcean Spaces e blobs órfãos.
  - `media import-csv`: Importação em lote de imagens via planilha CSV com resolução de SKU/ID e texto alternativo.
  - `media replace`: Substituição atômica de imagem existente por novo arquivo local ou URL com descarte do blob antigo.
  - `media reorder`: Reordenação da galeria de fotos e promoção automática do primeiro anexo para thumbnail principal.
  - `media broken`: Varredura em tempo real de links de imagens quebrados (404/inacessíveis) no catálogo.
  - `media low-resolution`: Auditoria de imagens abaixo do padrão de e-commerce (<800x800 px ou <30KB).
  - `media alt-text`: Auditoria e atualização de texto alternativo para acessibilidade (WCAG) e SEO/AEO.
  - `media convert`: Conversão de formato de imagem para WebP/JPEG de alta performance com compressão lossy/lossless.
  - `media compress`: Recompressão otimizada de payload de imagem sem perda visível de fidelidade.
  - `media resize`: Redimensionamento de imagem para dimensões padronizadas de catálogo.
  - `media crop`: Recorte centrado para proporção quadrada 1:1 padrão de e-commerce.
  - `media background`: Normalização de fundo transparente para estúdio branco (#FFFFFF).
  - `media hash`: Cálculo de dHash perceptual de 64 bits para detecção de duplicidades visuais por distância Hamming.
  - `media download`: Download local de arquivos de mídia de produtos para diretório de trabalho.
  - `media metadata`: Inspeção técnica profunda de metadados EXIF, resolução, modo de cor e Spaces.
  - `media sources`: Auditoria de proveniência de imagens (Spaces gerenciado, URLs de fabricantes OEM, upload manual).
  - `media licenses`: Auditoria e registro de licença autoral e conformidade jurídica (OEM_OFFICIAL, CC-BY, FAIR_USE).
  - `media validate`: Scorecard de qualidade visual (0-100) e auditoria de conformidade com critérios de catálogo.
  - `media match`: Busca e identificação de produtos no catálogo por similaridade perceptual de imagem (dHash).

### 2. Rotinas de Founder e Operações (`avalia founder ...`, `avalia system ...`)
- `founder briefing`: Painel diário do Founder com métricas vitais e alertas de gargalo.
- `system doctor`: Diagnóstico de conectividade, containers, latência e migrações.
- `system sync-all-counters`: Sincronização global de contadores cacheados.

### 3. Governança e Modos de Execução
- **Modo Humano (Interativo / Terminal):** Cores, tabelas e caixas formatadas via `ReplSkin`.
- **Modo Agente de IA (`--json`):** Saída padronizada no envelope `{ok, command, env, risk_tier, dry_run, data, meta}`.
- **Ambientes:** `--env local` (Docker) ou `--env prod` (SSH seguro contra Postgres em produção).
- **Plan/Apply:** Mutações `R2/R3` operam por padrão em `--dry-run` e exigem `--apply` e `--reason` com no mínimo 10 caracteres.
