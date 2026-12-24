# 04 — Product Requirements Document (PRD): MCP Product Experience v1

## 1. Problema
O servidor MCP remoto público do Avalia Solar (`https://api.avaliasolar.com.br/mcp`) atende descoberta de empresas e categorias, mas não expõe ferramentas de pesquisa, detalhamento, facetas ou comparação de equipamentos solares e EV (apesar de o banco possuir `7.735` produtos ativos, `73` `SpecTemplate`s e `71.582` especificações).

## 2. Objetivos Mensuráveis (W0/W1)
1. Corrigir timeout (`21s+`) em `GET /api/v1/products/filters` e eliminar N+1 SQL em `Product#as_json`.
2. Expor 4 tools públicas read-only atrás da flag `MCP_PUBLIC_PRODUCTS_ENABLED`: `search_products`, `get_product_details`, `compare_products`, `get_product_facets`.
3. Publicar contratos versionados Zod e JSON Schema separando Produto, Marca, Fabricante, Família, Variante, Relacionamento Declarado e Oferta Comercial.
4. Garantir transparência total: dados `source_reported` exibidos de forma descritiva com limitações explícitas e `ranking_eligible: false`.

## 3. Requisitos Funcionais (W1)
- **RF-01 (`search_products`):** Buscar produtos ativos por `query`, `product_type`, `category_id`, `brand_slug` e `specs`, com paginação por cursor assinado e bloqueio total de produtos `draft`/`archived`/`disabled` ou de empresas inativas.
- **RF-02 (`get_product_details`):** Consultar ficha pública por `product_id` ou `slug`, separando `brand`, `manufacturer`, `product_family`, `declared_suppliers`, `variants` e `commercial_offer` (`availability: 'unknown'` e campos `null` quando `ProductOffer` estiver vazio).
- **RF-03 (`compare_products`):** Comparar `2..4` produtos ativos retornando `conclusive_rows` (somente evidência `verified` compatível via `ProductComparisonService`) e `descriptive_rows` (`source_reported` sem vencedor ou ranking).
- **RF-04 (`get_product_facets`):** Retornar famílias ativas (`solar.painel`, `solar.inversor`, `solar.bateria`, `ev.wallbox`, `ev.dc_rapido`, `ev.ocpp_software`), facetas contextuais, categorias e marcas.

## 4. Fora de Escopo (Reservado para W2–W6)
- Novos entrypoints HTML compilados e superfícies UI completas (`W2–W4`).
- Mutações autenticadas (`save_product_favorite`, `submit_product_rfq`, `SavedProductComparison`) e telemetria de Buyer Intent (`W5`).
- Ativação de flags em produção antes dos gates de staging (`W6`).
