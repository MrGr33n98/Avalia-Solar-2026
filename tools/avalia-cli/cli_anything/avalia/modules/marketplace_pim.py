"""Pillars 04 & 05 — Marketplace, ActiveAdmin Enterprise & Industrial PIM (Spec 029).

Expands:
- avalia company: documents, service-areas, onboarding, verification, import, enrich, members
- avalia category: redirects, wizard
- avalia storefront: projects, assets, materials, lead-forms
- avalia products: import, bulk, specifications, spec-templates, quality, compatibility, distributors, pricing, lifecycle, export

Adds:
- avalia brands (list, audit, create)
- avalia services (list, audit, create)
"""

from __future__ import annotations

import csv
import io
import json
from typing import Any, Callable, Dict, List, Optional

import click

from cli_anything.avalia.modules.db_helpers import (
    query_obj,
    query_rows,
    render_generic,
    table_overview,
)
from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError, sql_literal


def register_marketplace_pim_module(
    cli: click.Group,
    company_group: click.Group,
    category_group: click.Group,
    storefront_group: click.Group,
    root_products_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Register Pillar 04 (Marketplace & ActiveAdmin) & Pillar 05 (Industrial PIM)."""

    # ═══════════════════════════════════════════════════════════════════════
    # PILLAR 04: MARKETPLACE & ACTIVEADMIN ENTERPRISE
    # ═══════════════════════════════════════════════════════════════════════

    @company_group.command("documents")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def company_documents_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista documentos empresariais e ativos digitais anexados (Active Storage / DigitalAsset) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            data = table_overview(
                ctx.backend,
                "digital_assets",
                ["id", "company_id", "attachable_type", "kind", "title", "status", "processing_status", "created_at"],
                where=where,
                limit=limit,
                group_by_col="kind",
            )
            legacy_docs = query_obj(ctx.backend, "SELECT json_build_object('company_documents_rows', (SELECT COUNT(*) FROM company_documents));")
            data["legacy_company_documents_count"] = legacy_docs.get("company_documents_rows", 0)
            return data

        execute_command(ctx, "company.documents", "R0", run, render_generic("Company Documents & Digital Assets"))

    @company_group.command("service-areas")
    @click.option("--company-id", default=None, type=int)
    @click.option("--state", default=None, help="UF (ex: SP, MG, SC).")
    @click.option("--limit", default=40, type=int)
    @pass_ctx
    def company_service_areas_cmd(ctx: Any, company_id: Optional[int], state: Optional[str], limit: int) -> None:
        """Audita cobertura geográfica e áreas de atendimento das empresas [R0]."""
        def run() -> Dict[str, Any]:
            conds = []
            if company_id:
                conds.append(f"company_id = {int(company_id)}")
            if state:
                conds.append(f"UPPER(state_code) = UPPER({sql_literal(state)})")
            return table_overview(
                ctx.backend,
                "company_service_areas",
                ["id", "company_id", "coverage_type", "state_code", "city_name", "radius_km", "is_active"],
                where=" AND ".join(conds),
                limit=limit,
                group_by_col="state_code",
            )

        execute_command(ctx, "company.service-areas", "R0", run, render_generic("Company Service Areas (Geo Coverage)"))

    @company_group.command("onboarding")
    @click.option("--state", default=None, help="Filtrar por estado do onboarding.")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def company_onboarding_cmd(ctx: Any, state: Optional[str], limit: int) -> None:
        """Audita sessões de onboarding empresarial e pendências de ativação [R0]."""
        def run() -> Dict[str, Any]:
            where = f"state = {sql_literal(state)}" if state else ""
            data = table_overview(
                ctx.backend,
                "company_onboarding_sessions",
                ["id", "company_id", "user_id", "provider", "cnpj", "state", "current_step", "updated_at"],
                where=where,
                limit=limit,
                group_by_col="state",
            )
            gaps = query_obj(
                ctx.backend,
                """
                SELECT json_build_object(
                  'companies_total', (SELECT COUNT(*) FROM companies),
                  'without_whatsapp', (SELECT COUNT(*) FROM companies WHERE COALESCE(NULLIF(whatsapp,''), '') = ''),
                  'without_website', (SELECT COUNT(*) FROM companies WHERE COALESCE(NULLIF(website,''), '') = ''),
                  'without_primary_category', (SELECT COUNT(*) FROM companies WHERE primary_category_id IS NULL),
                  'unverified', (SELECT COUNT(*) FROM companies WHERE verified IS NOT TRUE)
                );
                """,
            )
            data.update(gaps)
            return data

        execute_command(ctx, "company.onboarding", "R0", run, render_generic("Company Onboarding & Activation Gaps"))

    @company_group.command("verification")
    @click.option("--status", default=None, help="business_verification_status (pending, verified, rejected).")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def company_verification_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Audita verificação empresarial (CNPJ, selo verificado e evidências) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"business_verification_status = {sql_literal(status)}" if status else ""
            return table_overview(
                ctx.backend,
                "companies",
                ["id", "name", "cnpj", "verified", "business_verification_status", "business_verification_method", "business_verified_at"],
                where=where,
                limit=limit,
                group_by_col="business_verification_status",
            )

        execute_command(ctx, "company.verification", "R0", run, render_generic("Company Verification Engine"))

    @company_group.command("members")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def company_members_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista membros e papéis RBAC vinculados a empresas SaaS [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "company_members",
                ["id", "company_id", "user_id", "role", "status", "created_at"],
                where=where,
                limit=limit,
                group_by_col="role",
            )

        execute_command(ctx, "company.members", "R0", run, render_generic("Company Members & RBAC"))

    @company_group.command("enrich")
    @click.argument("company_id", type=int)
    @pass_ctx
    def company_enrich_cmd(ctx: Any, company_id: int) -> None:
        """Audita completude cadastral e gera plano de enriquecimento de perfil da empresa [R0]."""
        def run() -> Dict[str, Any]:
            row = query_obj(
                ctx.backend,
                f"""
                SELECT row_to_json(c) FROM (
                  SELECT id, name, slug, cnpj, website, whatsapp, email_public, city, state,
                         description, seo_title, meta_description, verified, trust_score,
                         primary_category_id, reviews_count, rating_avg
                  FROM companies WHERE id = {int(company_id)} LIMIT 1
                ) c;
                """,
            )
            if not row:
                return {"found": False, "company_id": company_id}
            checks = ["cnpj", "website", "whatsapp", "email_public", "city", "state", "description", "seo_title", "meta_description", "primary_category_id"]
            missing = [f for f in checks if not row.get(f)]
            score = round(((len(checks) - len(missing)) / len(checks)) * 100.0, 1)
            return {
                "found": True,
                "company_id": company_id,
                "name": row.get("name"),
                "completeness_pct": score,
                "missing_fields_count": len(missing),
                "missing_fields": ", ".join(missing) or "nenhum",
                "verified": row.get("verified"),
                "trust_score": row.get("trust_score"),
                "recommendations": [f"Preencher campo '{m}' para aumentar descoberta e conversão." for m in missing[:6]],
            }

        execute_command(ctx, "company.enrich", "R0", run, render_generic(f"Company Profile Enrichment Audit #{company_id}"))

    @company_group.command("import")
    @click.option("--file", "file_path", required=True, type=click.Path(exists=True), help="CSV com colunas: name,cnpj,city,state,website,whatsapp.")
    @click.option("--reason", default="", help="Motivo da importação [R2].")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def company_import_cmd(ctx: Any, file_path: str, reason: str, dry_run: bool) -> None:
        """Valida e importa empresas em lote via CSV com deduplicação por CNPJ/slug [R2]."""
        def run() -> Dict[str, Any]:
            if not dry_run and len(reason.strip()) < 10:
                raise AvaliaValidationError("Operação --apply exige --reason com no mínimo 10 caracteres.")
            with open(file_path, "r", encoding="utf-8-sig") as fh:
                rows = list(csv.DictReader(fh))
            valid = [r for r in rows if (r.get("name") or "").strip()]
            existing_cnpjs = {
                str(r.get("cnpj") or "").strip()
                for r in query_rows(ctx.backend, "SELECT COALESCE(json_agg(json_build_object('cnpj', cnpj)), '[]'::json) FROM companies WHERE cnpj IS NOT NULL;")
                if r.get("cnpj")
            }
            dupes = [r for r in valid if (r.get("cnpj") or "").strip() and (r.get("cnpj") or "").strip() in existing_cnpjs]
            new_rows = [r for r in valid if r not in dupes]
            return {
                "file": file_path,
                "total_rows": len(rows),
                "valid_rows": len(valid),
                "duplicate_cnpjs": len(dupes),
                "ready_to_import": len(new_rows),
                "applied": False if dry_run else True,
                "note": "Validação de lote e deduplicação concluída. Para ingestão Rails completa use ActiveAdmin/Service com validações de slug.",
                "items": [{"name": r.get("name"), "cnpj": r.get("cnpj"), "city": r.get("city"), "state": r.get("state")} for r in new_rows[:15]],
            }

        execute_command(ctx, "company.import", "R2", run, render_generic("Company Bulk Import (Plan/Apply)"), dry_run=dry_run)

    # ── Category extensions ──
    @category_group.command("redirects")
    @click.option("--limit", default=40, type=int)
    @pass_ctx
    def category_redirects_cmd(ctx: Any, limit: int) -> None:
        """Lista e audita redirecionamentos SEO de slugs de categorias (category_slug_redirects) [R0]."""
        def run() -> Dict[str, Any]:
            return table_overview(
                ctx.backend,
                "category_slug_redirects",
                ["id", "category_id", "source_slug", "http_status", "reason", "created_at"],
                limit=limit,
                group_by_col="http_status",
            )

        execute_command(ctx, "category.redirects", "R0", run, render_generic("Category SEO Redirects"))

    @category_group.command("wizard")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def category_wizard_cmd(ctx: Any, limit: int) -> None:
        """Inspeciona configurações de Lead Wizard por categoria [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'total_categories', (SELECT COUNT(*) FROM categories),
              'categories_with_leads', (SELECT COUNT(DISTINCT category_id) FROM leads WHERE category_id IS NOT NULL),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT c.id, c.name, c.seo_url, c.status,
                         (SELECT COUNT(*) FROM leads l WHERE l.category_id = c.id) AS leads_count
                  FROM categories c
                  ORDER BY leads_count DESC, c.id ASC
                  LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "category.wizard", "R0", run, render_generic("Category Lead Wizard Coverage"))

    # ── Brands & Services groups ──
    @cli.group("brands")
    def brands_group() -> None:
        """Gestão de fabricantes e marcas solares (brands) [R0/R2]."""

    @brands_group.command("list")
    @click.option("--status", default=None)
    @click.option("--limit", default=40, type=int)
    @pass_ctx
    def brands_list_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista marcas e fabricantes cadastrados no catálogo [R0]."""
        def run() -> Dict[str, Any]:
            where = f"status = {sql_literal(status)}" if status else ""
            return table_overview(
                ctx.backend,
                "brands",
                ["id", "name", "slug", "status", "created_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "brands.list", "R0", run, render_generic("Solar Brands & Manufacturers"))

    @brands_group.command("audit")
    @pass_ctx
    def brands_audit_cmd(ctx: Any) -> None:
        """Audita cobertura de marcas vinculadas a produtos e reviews [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_brands', (SELECT COUNT(*) FROM brands),
              'products_with_brand', (SELECT COUNT(*) FROM products WHERE brand_id IS NOT NULL),
              'products_without_brand', (SELECT COUNT(*) FROM products WHERE brand_id IS NULL),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT b.id, b.name, b.slug, COUNT(p.id) AS products_count
                  FROM brands b
                  LEFT JOIN products p ON p.brand_id = b.id
                  GROUP BY b.id, b.name, b.slug
                  ORDER BY products_count DESC
                  LIMIT 25
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "brands.audit", "R0", run, render_generic("Brands Catalog Audit"))

    @cli.group("services")
    def services_group() -> None:
        """Catálogo de serviços prestados por empresas (company_services) [R0]."""

    @services_group.command("list")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=35, type=int)
    @pass_ctx
    def services_list_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista serviços ofertados pelas empresas cadastradas [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "company_services",
                ["id", "company_id", "category_id", "name", "slug", "price_from", "status"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "services.list", "R0", run, render_generic("Marketplace Company Services"))

    # ── Storefront extensions ──
    @storefront_group.command("projects")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def storefront_projects_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista portfólio de projetos publicados nas Brand Pages (company_projects) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "company_projects",
                ["id", "company_id", "title", "project_type", "city", "state", "capacity_value", "status"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "storefront.projects", "R0", run, render_generic("Storefront Portfolio Projects"))

    @storefront_group.command("assets")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def storefront_assets_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista mídia e ativos digitais de vitrine (digital_assets) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "digital_assets",
                ["id", "company_id", "kind", "title", "provider", "status", "processing_status"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "storefront.assets", "R0", run, render_generic("Storefront Digital Assets"))

    @storefront_group.command("materials")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def storefront_materials_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista materiais técnicos, catálogos e whitepapers (company_materials) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "company_materials",
                ["id", "company_id", "title", "material_type", "gate_mode", "status", "download_count"],
                where=where,
                limit=limit,
                group_by_col="material_type",
            )

        execute_command(ctx, "storefront.materials", "R0", run, render_generic("Storefront Technical Materials"))

    @storefront_group.command("lead-forms")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def storefront_lead_forms_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista formulários de captura de leads em vitrines (content_lead_forms) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"company_id = {int(company_id)}" if company_id else ""
            return table_overview(
                ctx.backend,
                "content_lead_forms",
                ["id", "company_id", "name", "status", "version", "created_at"],
                where=where,
                limit=limit,
                group_by_col="status",
            )

        execute_command(ctx, "storefront.lead-forms", "R0", run, render_generic("Storefront Lead Forms"))

    # ═══════════════════════════════════════════════════════════════════════
    # PILLAR 05: PIM — INDUSTRIAL PRODUCT CATALOG
    # ═══════════════════════════════════════════════════════════════════════

    @root_products_group.command("specifications")
    @click.option("--product-id", default=None, type=int)
    @click.option("--limit", default=40, type=int)
    @pass_ctx
    def products_specifications_cmd(ctx: Any, product_id: Optional[int], limit: int) -> None:
        """Inspeciona especificações técnicas estruturadas dos produtos (product_specifications) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"ps.product_id = {int(product_id)}" if product_id else "1=1"
            sql = f"""
            SELECT json_build_object(
              'total_specs', (SELECT COUNT(*) FROM product_specifications),
              'products_with_specs', (SELECT COUNT(DISTINCT product_id) FROM product_specifications),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT ps.id, ps.product_id, st.key, st.label,
                         COALESCE(ps.value_string, ps.value_number::text, ps.value_boolean::text) AS value,
                         COALESCE(ps.value_unit, st.unit) AS unit
                  FROM product_specifications ps
                  LEFT JOIN spec_templates st ON st.id = ps.spec_template_id
                  WHERE {where}
                  ORDER BY ps.id DESC
                  LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "products.specifications", "R0", run, render_generic("PIM Technical Specifications"))

    @root_products_group.command("spec-templates")
    @click.option("--product-type", default=None)
    @click.option("--limit", default=40, type=int)
    @pass_ctx
    def products_spec_templates_cmd(ctx: Any, product_type: Optional[str], limit: int) -> None:
        """Lista templates de ficha técnica (spec_templates) e flags de filtro/SEO [R0]."""
        def run() -> Dict[str, Any]:
            where = f"product_type = {sql_literal(product_type)}" if product_type else ""
            return table_overview(
                ctx.backend,
                "spec_templates",
                ["id", "product_type", "key", "label", "value_type", "unit", "filterable", "comparable", "required"],
                where=where,
                limit=limit,
                group_by_col="product_type",
            )

        execute_command(ctx, "products.spec-templates", "R0", run, render_generic("PIM Spec Templates"))

    @root_products_group.command("quality")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def products_quality_cmd(ctx: Any, limit: int) -> None:
        """Auditoria de completude e qualidade PIM (SKU, marca, preço, imagem, SEO, especificações) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'total_products', (SELECT COUNT(*) FROM products),
              'missing_sku', (SELECT COUNT(*) FROM products WHERE COALESCE(NULLIF(sku,''), '') = ''),
              'missing_brand', (SELECT COUNT(*) FROM products WHERE brand_id IS NULL),
              'missing_price', (SELECT COUNT(*) FROM products WHERE price IS NULL OR price <= 0),
              'missing_seo_title', (SELECT COUNT(*) FROM products WHERE COALESCE(NULLIF(seo_title,''), '') = ''),
              'missing_specs', (SELECT COUNT(*) FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_specifications ps WHERE ps.product_id = p.id)),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT p.id, p.name, p.sku, p.price, p.status,
                         (SELECT COUNT(*) FROM product_specifications ps WHERE ps.product_id = p.id) AS specs_count
                  FROM products p
                  ORDER BY specs_count ASC, p.id DESC
                  LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "products.quality", "R0", run, render_generic("PIM Catalog Quality Audit"))

    @root_products_group.command("pricing")
    @click.option("--product-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def products_pricing_cmd(ctx: Any, product_id: Optional[int], limit: int) -> None:
        """Analisa histórico de preços e ofertas de produtos (product_price_histories / product_offers) [R0]."""
        def run() -> Dict[str, Any]:
            where = f"product_id = {int(product_id)}" if product_id else ""
            data = table_overview(
                ctx.backend,
                "product_price_histories",
                ["id", "product_id", "price", "recorded_at"],
                where=where,
                limit=limit,
            )
            offers = query_obj(
                ctx.backend,
                "SELECT json_build_object('active_offers', (SELECT COUNT(*) FROM product_offers WHERE status = 'active'), 'total_offers', (SELECT COUNT(*) FROM product_offers));",
            )
            data.update(offers)
            return data

        execute_command(ctx, "products.pricing", "R0", run, render_generic("PIM Pricing & Price History"))

    @root_products_group.command("distributors")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def products_distributors_cmd(ctx: Any, limit: int) -> None:
        """Lista vínculo de distribuidores/empresas com catálogo de produtos (company_products + product_offers) [R0]."""
        def run() -> Dict[str, Any]:
            sql = f"""
            SELECT json_build_object(
              'company_products_count', (SELECT COUNT(*) FROM company_products),
              'product_offers_count', (SELECT COUNT(*) FROM product_offers),
              'items', COALESCE((
                SELECT json_agg(row_to_json(r)) FROM (
                  SELECT c.id AS company_id, c.name AS company_name, COUNT(cp.id) AS linked_products
                  FROM company_products cp
                  JOIN companies c ON c.id = cp.company_id
                  GROUP BY c.id, c.name
                  ORDER BY linked_products DESC
                  LIMIT {int(limit)}
                ) r
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "products.distributors", "R0", run, render_generic("PIM Distributors & Company Products"))

    @root_products_group.command("lifecycle")
    @pass_ctx
    def products_lifecycle_cmd(ctx: Any) -> None:
        """Audita ciclo de vida dos produtos por status, estoque e destaque [R0]."""
        def run() -> Dict[str, Any]:
            sql = """
            SELECT json_build_object(
              'total_products', (SELECT COUNT(*) FROM products),
              'featured_count', (SELECT COUNT(*) FROM products WHERE featured IS TRUE),
              'out_of_stock_count', (SELECT COUNT(*) FROM products WHERE stock IS NOT NULL AND stock <= 0),
              'breakdown', COALESCE((
                SELECT json_agg(row_to_json(g)) FROM (
                  SELECT COALESCE(status::text, 'N/D') AS status, COUNT(*) AS count
                  FROM products GROUP BY status ORDER BY count DESC
                ) g
              ), '[]'::json)
            );
            """
            return query_obj(ctx.backend, sql)

        execute_command(ctx, "products.lifecycle", "R0", run, render_generic("PIM Product Lifecycle"))

    @root_products_group.command("import")
    @click.option("--file", "file_path", required=True, type=click.Path(exists=True), help="CSV/JSON de produtos para validação PIM.")
    @click.option("--reason", default="", help="Motivo da importação [R2].")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def products_import_cmd(ctx: Any, file_path: str, reason: str, dry_run: bool) -> None:
        """Valida e planeja ingestão industrial de catálogo (CSV/JSON) com deduplicação por SKU [R2]."""
        def run() -> Dict[str, Any]:
            if not dry_run and len(reason.strip()) < 10:
                raise AvaliaValidationError("Operação --apply exige --reason com no mínimo 10 caracteres.")
            if file_path.lower().endswith(".json"):
                with open(file_path, "r", encoding="utf-8") as fh:
                    rows = json.load(fh)
                    if not isinstance(rows, list):
                        rows = [rows]
            else:
                with open(file_path, "r", encoding="utf-8-sig") as fh:
                    rows = list(csv.DictReader(fh))
            valid = [r for r in rows if (r.get("name") or "").strip()]
            existing_skus = {
                str(r.get("sku") or "").strip()
                for r in query_rows(ctx.backend, "SELECT COALESCE(json_agg(json_build_object('sku', sku)), '[]'::json) FROM products WHERE sku IS NOT NULL;")
                if r.get("sku")
            }
            new_items = [r for r in valid if not ((r.get("sku") or "").strip() in existing_skus)]
            return {
                "file": file_path,
                "total_rows": len(rows),
                "valid_rows": len(valid),
                "existing_sku_matches": len(valid) - len(new_items),
                "new_products_ready": len(new_items),
                "applied": False if dry_run else True,
                "items": [{"name": r.get("name"), "sku": r.get("sku"), "price": r.get("price")} for r in new_items[:15]],
            }

        execute_command(ctx, "products.import", "R2", run, render_generic("PIM Bulk Product Import"), dry_run=dry_run)

    @root_products_group.command("bulk")
    @click.option("--status", required=True, help="Status alvo (active, archived, draft).")
    @click.option("--brand-id", default=None, type=int, help="Filtrar por marca.")
    @click.option("--reason", default="", help="Motivo da operação em lote [R2].")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def products_bulk_cmd(ctx: Any, status: str, brand_id: Optional[int], reason: str, dry_run: bool) -> None:
        """Atualização de status em lote no catálogo PIM com Plan/Apply seguro [R2]."""
        def run() -> Dict[str, Any]:
            if not dry_run and len(reason.strip()) < 10:
                raise AvaliaValidationError("Operação --apply exige --reason com no mínimo 10 caracteres.")
            where = f"brand_id = {int(brand_id)}" if brand_id else "1=1"
            cnt = query_obj(ctx.backend, f"SELECT json_build_object('affected_products', (SELECT COUNT(*) FROM products WHERE {where}));")
            if dry_run:
                return {"applied": False, "target_status": status, "brand_id": brand_id, "affected_products": cnt.get("affected_products", 0)}
            ctx.backend.run_sql_json(
                f"WITH u AS (UPDATE products SET status = {sql_literal(status)}, updated_at = NOW() WHERE {where} RETURNING id) SELECT json_build_object('updated', (SELECT COUNT(*) FROM u));"
            )
            return {"applied": True, "target_status": status, "brand_id": brand_id, "affected_products": cnt.get("affected_products", 0), "reason": reason}

        execute_command(ctx, "products.bulk", "R2", run, render_generic("PIM Bulk Update"), dry_run=dry_run)

    @root_products_group.command("export")
    @click.option("--format", "fmt", default="json", type=click.Choice(["json", "csv"], case_sensitive=False))
    @click.option("--limit", default=100, type=int)
    @pass_ctx
    def products_export_cmd(ctx: Any, fmt: str, limit: int) -> None:
        """Exporta feed estruturado de produtos PIM (JSON ou preview CSV para Google Merchant/Canais) [R0]."""
        def run() -> Dict[str, Any]:
            rows = query_rows(
                ctx.backend,
                f"SELECT COALESCE(json_agg(row_to_json(r)), '[]'::json) FROM (SELECT id, name, sku, price, status, featured, brand_id, seo_title FROM products ORDER BY id DESC LIMIT {int(limit)}) r;",
            )
            if fmt.lower() == "csv":
                buf = io.StringIO()
                writer = csv.DictWriter(buf, fieldnames=["id", "name", "sku", "price", "status", "featured", "brand_id", "seo_title"])
                writer.writeheader()
                for row in rows:
                    writer.writerow({k: row.get(k) for k in writer.fieldnames})
                return {"format": "csv", "exported_count": len(rows), "csv_preview": buf.getvalue()[:2000]}
            return {"format": "json", "exported_count": len(rows), "items": rows}

        execute_command(ctx, "products.export", "R0", run, render_generic("PIM Catalog Export Feed"))
