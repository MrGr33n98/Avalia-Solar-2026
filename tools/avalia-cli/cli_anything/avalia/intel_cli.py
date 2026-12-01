"""Click command registrations for Zero-Cost SEO, GSC, Research, News, Knowledge, Content, Ops & MCP CLIs."""

from __future__ import annotations

import json
from typing import Any, Callable, Dict, Optional

import click

from cli_anything.avalia.utils.intel_backend import DEFAULT_GSC_PROPERTY, DEFAULT_SITE_URL
from cli_anything.avalia.utils.repl_skin import ReplSkin


def register_intel_commands(
    cli: click.Group,
    seo_group: click.Group,
    aeo_group: click.Group,
    content_group: click.Group,
    market_group: click.Group,
    ops_group: click.Group,
    pass_ctx: Callable[..., Any],
    execute_command: Callable[..., None],
) -> None:
    """Attach all zero-cost intelligence, SEO/AEO, News, Knowledge, Ops & MCP commands."""

    from cli_anything.avalia.brand_cli import register_brand_commands
    register_brand_commands(cli, seo_group, pass_ctx, execute_command)

    # ==================================================================
    # 1. avalia gsc (Google Search Console API — $0)
    # ==================================================================
    @cli.group("gsc")
    def gsc_group() -> None:
        """Google Search Console API oficial (desempenho orgânico, oportunidades, URL Inspection) [R0]."""

    @gsc_group.command("doctor")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY, help="Propriedade GSC (ex: sc-domain:avaliasolar.com.br).")
    @pass_ctx
    def gsc_doctor_cmd(ctx: Any, site_url: str) -> None:
        """Valida credencial GCP Service Account, OAuth2 e acesso à propriedade no GSC [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Google Search Console Doctor")
            skin.status("Status", str(data.get("status")))
            skin.status("Service Account", str(data.get("service_account_path") or "Não encontrado"))
            skin.status("Client Email", str(data.get("client_email") or "—"))
            skin.status("OAuth2 Token", "OK" if data.get("oauth_ok") else "FALHOU")
            skin.status("Propriedade Alvo", str(data.get("target_property")))
            skin.status("Acesso Liberado", "SIM" if data.get("target_property_accessible") else "NÃO")
            sites = data.get("accessible_sites") or []
            if sites:
                skin.table(["Propriedade GSC", "Nível de Permissão"], [[s["site_url"], s["permission_level"]] for s in sites])
            for inst in data.get("instructions") or []:
                skin.warning(f"• {inst}")
            if data.get("status") == "HEALTHY":
                skin.success("Google Search Console pronto para consultas em tempo real.")

        execute_command(ctx, "gsc.doctor", "R0", lambda: ctx.backend.gsc_doctor(site_url=site_url), render)

    @gsc_group.command("overview")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @click.option("--days", default=28, type=int)
    @pass_ctx
    def gsc_overview_cmd(ctx: Any, site_url: str, days: int) -> None:
        """Resumo de cliques, impressões, CTR e posição média (atual vs período anterior) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"GSC Overview ({data['period']['start']} → {data['period']['end']})")
            cur = data["current"]
            skin.status("Cliques", f"{cur['clicks']} ({data['clicks_delta_pct']:+}%)")
            skin.status("Impressões", f"{cur['impressions']} ({data['impressions_delta_pct']:+}%)")
            skin.status("CTR Médio", f"{cur['ctr_pct']}%")
            skin.status("Posição Média", str(cur["avg_position"]))

        execute_command(ctx, "gsc.overview", "R0", lambda: ctx.backend.gsc_overview(site_url=site_url, days=days), render)

    @gsc_group.command("queries")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @click.option("--days", default=28, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def gsc_queries_cmd(ctx: Any, site_url: str, days: int, limit: int) -> None:
        """Top queries orgânicas por cliques e impressões no Google Search Console [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"GSC Top Queries ({data.get('count', 0)})")
            rows = [[q["query"][:45], str(q["clicks"]), str(q["impressions"]), f"{q['ctr_pct']}%", str(q["position"])] for q in data.get("queries", [])]
            skin.table(["Query", "Cliques", "Impressões", "CTR", "Posição"], rows)

        execute_command(ctx, "gsc.queries", "R0", lambda: ctx.backend.gsc_queries(site_url=site_url, days=days, limit=limit), render)

    @gsc_group.command("pages")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @click.option("--days", default=28, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def gsc_pages_cmd(ctx: Any, site_url: str, days: int, limit: int) -> None:
        """Top páginas orgânicas por desempenho no Google Search Console [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"GSC Top Pages ({data.get('count', 0)})")
            rows = [[p["page"][:55], str(p["clicks"]), str(p["impressions"]), f"{p['ctr_pct']}%", str(p["position"])] for p in data.get("pages", [])]
            skin.table(["Página", "Cliques", "Impressões", "CTR", "Posição"], rows)

        execute_command(ctx, "gsc.pages", "R0", lambda: ctx.backend.gsc_pages(site_url=site_url, days=days, limit=limit), render)

    @gsc_group.command("opportunities")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @click.option("--days", default=28, type=int)
    @click.option("--min-impressions", default=50, type=int)
    @pass_ctx
    def gsc_opportunities_cmd(ctx: Any, site_url: str, days: int, min_impressions: int) -> None:
        """Detecta queries com CTR baixo e páginas em posições 5–15 (quick wins orgânicos) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("GSC Oportunidades Automáticas")
            skin.status("Alto Volume / CTR Baixo", str(data.get("low_ctr_count", 0)))
            skin.status("Posição 5–15 (Quase Top 3)", str(data.get("striking_distance_count", 0)))
            if data.get("low_ctr"):
                rows = [[x["query"][:35], str(x["impressions"]), f"{x['ctr_pct']}%", str(x["position"])] for x in data["low_ctr"][:15]]
                skin.table(["Query (CTR Baixo)", "Impr.", "CTR", "Pos."], rows)
            if data.get("striking_distance"):
                rows = [[x["query"][:35], str(x["impressions"]), str(x["clicks"]), str(x["position"])] for x in data["striking_distance"][:15]]
                skin.table(["Query (Pos 5–15)", "Impr.", "Cliques", "Pos."], rows)

        execute_command(ctx, "gsc.opportunities", "R0", lambda: ctx.backend.gsc_opportunities(site_url=site_url, days=days, min_impressions=min_impressions), render)

    @gsc_group.command("declining")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @click.option("--days", default=28, type=int)
    @pass_ctx
    def gsc_declining_cmd(ctx: Any, site_url: str, days: int) -> None:
        """Detecta páginas com queda de cliques (content decay) entre períodos [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"GSC Páginas em Queda ({data.get('declining_count', 0)})")
            rows = [[p["page"][:50], str(p["previous_clicks"]), str(p["current_clicks"]), f"{p['delta_pct']}%"] for p in data.get("declining_pages", [])]
            skin.table(["Página", "Ant.", "Atual", "Variação"], rows)

        execute_command(ctx, "gsc.declining", "R0", lambda: ctx.backend.gsc_declining(site_url=site_url, days=days), render)

    @gsc_group.command("cannibalization")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @click.option("--days", default=28, type=int)
    @pass_ctx
    def gsc_cannibalization_cmd(ctx: Any, site_url: str, days: int) -> None:
        """Detecta queries com múltiplas URLs competindo no Google [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"GSC Canibalização ({data.get('conflicts_count', 0)})")
            rows = [[c["query"][:40], str(c["competing_urls"]), str(c["total_impressions"])] for c in data.get("conflicts", [])]
            skin.table(["Query", "URLs Competindo", "Impressões"], rows)

        execute_command(ctx, "gsc.cannibalization", "R0", lambda: ctx.backend.gsc_cannibalization(site_url=site_url, days=days), render)

    @gsc_group.command("inspect-url")
    @click.argument("url")
    @click.option("--site-url", default=DEFAULT_GSC_PROPERTY)
    @pass_ctx
    def gsc_inspect_url_cmd(ctx: Any, url: str, site_url: str) -> None:
        """Inspeciona indexação real de uma URL via Google URL Inspection API [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("GSC URL Inspection")
            skin.status("URL", str(data.get("inspection_url")))
            skin.status("Veredito", str(data.get("verdict") or "—"))
            skin.status("Cobertura", str(data.get("coverage_state") or "—"))
            skin.status("Robots.txt", str(data.get("robots_txt_state") or "—"))
            skin.status("Canonical Google", str(data.get("google_canonical") or "—"))
            skin.status("Último Crawl", str(data.get("last_crawl_time") or "—"))

        execute_command(ctx, "gsc.inspect-url", "R0", lambda: ctx.backend.gsc_inspect_url(inspection_url=url, site_url=site_url), render)

    # ==================================================================
    # 2. avalia research (Search + Crawl + Competitors + Zero-Results) — $0
    # ==================================================================
    @cli.group("research")
    def research_group() -> None:
        """Pesquisa web autorizada, extração SSRF-safe, concorrentes e buscas sem resultado [R0/R2]."""

    @research_group.command("zero-results")
    @click.option("--limit", default=30, type=int)
    @click.option("--days", default=90, type=int)
    @pass_ctx
    def research_zero_results_cmd(ctx: Any, limit: int, days: int) -> None:
        """Minera a tabela search_zero_results para descobrir demanda real não atendida [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Mineração de Buscas Sem Resultado (search_zero_results)")
            skin.status("Total de Eventos", str(data.get("total_rows", 0)))
            skin.status("Consultas Únicas", str(data.get("distinct_queries", 0)))
            rows = [
                [
                    (q.get("normalized_query") or "—")[:40],
                    str(q.get("occurrences", 0)),
                    q.get("search_type") or "—",
                    (q.get("states") or "—")[:15],
                    (q.get("cities") or "—")[:20],
                ]
                for q in data.get("top_queries", [])
            ]
            if rows:
                skin.table(["Termo Buscado", "Qtd", "Tipo", "UF", "Cidades"], rows)
            else:
                skin.warning("Nenhuma busca sem resultado registrada nesta janela.")

        execute_command(ctx, "research.zero-results", "R0", lambda: ctx.backend.research_zero_results(limit=limit, days=days), render)

    @research_group.command("url")
    @click.argument("url")
    @click.option("--respect-robots/--ignore-robots", default=True)
    @click.option("--engine", default="stdlib", type=click.Choice(["stdlib", "firecrawl"], case_sensitive=False))
    @pass_ctx
    def research_url_cmd(ctx: Any, url: str, respect_robots: bool, engine: str) -> None:
        """Extrai metadados, headings, JSON-LD, links e Markdown (SSRF-safe + robots.txt) [R1]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Extração Web ({data.get('engine')})")
            skin.status("URL Final", str(data.get("final_url") or data.get("url")))
            skin.status("Status HTTP", str(data.get("status")))
            skin.status("Title", str(data.get("title") or "—"))
            skin.status("Canonical", str(data.get("canonical") or "—"))
            skin.status("Palavras / H1 / H2", f"{data.get('word_count', 0)} / {data.get('h1_count', 0)} / {data.get('h2_count', 0)}")
            skin.status("JSON-LD", ", ".join(data.get("json_ld_types", [])) or "nenhum")
            if data.get("untrusted_content_warning"):
                skin.warning("ALERTA DE SEGURANÇA: padrões suspeitos de prompt-injection detectados no texto externo!")

        execute_command(ctx, "research.url", "R1", lambda: ctx.backend.research_url(url=url, respect_robots=respect_robots, engine=engine.lower()), render)

    @research_group.command("sitemap")
    @click.argument("sitemap_url")
    @click.option("--max-sub-sitemaps", default=10, type=int)
    @pass_ctx
    def research_sitemap_cmd(ctx: Any, sitemap_url: str, max_sub_sitemaps: int) -> None:
        """Analisa qualquer sitemap ou sitemap-index XML remoto (SSRF-safe) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Análise de Sitemap XML")
            skin.status("Sitemap", str(data.get("sitemap_url")))
            skin.status("Tipo", str(data.get("kind")))
            skin.status("Total de URLs", str(data.get("total_urls", 0)))
            prefs = data.get("prefix_breakdown") or {}
            if prefs:
                skin.table(["Prefixo", "URLs"], [[k, str(v)] for k, v in prefs.items()])

        execute_command(ctx, "research.sitemap", "R0", lambda: ctx.backend.research_sitemap(sitemap_url=sitemap_url, max_sub_sitemaps=max_sub_sitemaps), render)

    @research_group.command("web")
    @click.argument("query")
    @click.option("--limit", default=8, type=int)
    @click.option("--engine", default="auto", type=click.Choice(["auto", "firecrawl", "rss"], case_sensitive=False))
    @pass_ctx
    def research_web_cmd(ctx: Any, query: str, limit: int, engine: str) -> None:
        """Pesquisa web autorizada (Firecrawl /search ou Google News RSS $0) [R1]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Pesquisa Web ({data.get('engine')}) — '{data.get('query')}'")
            rows = [[r["title"][:50], r["url"][:45]] for r in data.get("results", [])]
            if rows:
                skin.table(["Título", "URL"], rows)
            else:
                skin.warning("Nenhum resultado encontrado.")

        execute_command(ctx, "research.web", "R1", lambda: ctx.backend.research_web(query=query, limit=limit, engine=engine.lower()), render)

    @research_group.command("competitors")
    @click.option("--action", default="list", type=click.Choice(["list", "add", "sitemap"], case_sensitive=False))
    @click.option("--name", default=None)
    @click.option("--website", default=None)
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def research_competitors_cmd(ctx: Any, action: str, name: Optional[str], website: Optional[str], reason: str, dry_run: bool) -> None:
        """Lista, cadastra (sales_competitors) ou audita sitemaps de concorrentes [R0/R2]."""
        act = action.lower()
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Inteligência de Concorrentes ({act.upper()})")
            if act == "list":
                rows = [[str(c["id"]), c["name"], c.get("website") or "—", "Ativo" if c.get("active") else "Inativo"] for c in data.get("competitors", [])]
                if rows:
                    skin.table(["ID", "Concorrente", "Website", "Status"], rows)
                else:
                    skin.warning("Nenhum concorrente cadastrado em sales_competitors.")
            elif act == "add":
                skin.status("Concorrente", str(data.get("name")))
                skin.status("Website", str(data.get("website") or "—"))
                skin.status("Aplicado", "SIM" if data.get("applied") else "SIMULAÇÃO (DRY-RUN)")
            else:
                skin.status("Total de URLs no Sitemap", str(data.get("total_urls", 0)))
                prefs = data.get("prefix_breakdown") or {}
                if prefs:
                    skin.table(["Prefixo", "URLs"], [[k, str(v)] for k, v in prefs.items()])

        execute_command(
            ctx,
            "research.competitors",
            "R2" if act == "add" else "R0",
            lambda: ctx.backend.research_competitors(action=act, name=name, website=website, reason=reason, dry_run=dry_run),
            render,
            dry_run=dry_run if act == "add" else False,
        )

    @research_group.command("records")
    @click.option("--company-id", default=None, type=int)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def research_records_cmd(ctx: Any, company_id: Optional[int], limit: int) -> None:
        """Lista evidências estruturadas em sales_research_records [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Registros de Pesquisa ({data.get('count', 0)})")
            rows = [[str(r["id"]), (r.get("company_name") or "—")[:20], r.get("kind") or "—", r.get("certainty") or "—", r.get("source") or "—"] for r in data.get("records", [])]
            if rows:
                skin.table(["ID", "Empresa", "Tipo", "Certeza", "Fonte"], rows)
            else:
                skin.warning("Nenhum registro de pesquisa gravado em sales_research_records.")

        execute_command(ctx, "research.records", "R0", lambda: ctx.backend.research_records(company_id=company_id, limit=limit), render)

    # Intuitive top-level aliases for brainstorm ergonomics (no code duplication!)
    @cli.group("search")
    def search_alias_group() -> None:
        """Atalho para pesquisa web e mineração de buscas sem resultado (alias de research) [R0/R1]."""

    search_alias_group.add_command(research_web_cmd, "web")
    search_alias_group.add_command(research_zero_results_cmd, "zero-results")

    @cli.group("crawl")
    def crawl_alias_group() -> None:
        """Atalho para extração SSRF-safe de URLs e sitemaps (alias de research) [R0/R1]."""

    crawl_alias_group.add_command(research_url_cmd, "url")
    crawl_alias_group.add_command(research_sitemap_cmd, "sitemap")

    @cli.group("competitors")
    def competitors_alias_group() -> None:
        """Atalho para inteligência de concorrentes (alias de research competitors) [R0/R2]."""

    competitors_alias_group.add_command(research_competitors_cmd, "manage")
    competitors_alias_group.add_command(research_sitemap_cmd, "sitemap")

    # ==================================================================
    # 3. EXPANSÃO avalia seo (+6 comandos zero-cost)
    # ==================================================================
    @seo_group.command("robots")
    @click.option("--base-url", default=DEFAULT_SITE_URL)
    @pass_ctx
    def seo_robots_cmd(ctx: Any, base_url: str) -> None:
        """Valida /robots.txt ao vivo (HTTP status, Sitemap e bloqueios críticos) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("SEO Robots.txt Audit")
            skin.status("URL", str(data["url"]))
            skin.status("Status HTTP", str(data["status"]))
            skin.status("Health", str(data["health"]))
            skin.status("Sitemaps", ", ".join(data.get("sitemaps", [])) or "nenhum")
            skin.status("Regras Allow / Disallow", f"{data.get('allow_count')} / {data.get('disallow_count')}")
            for iss in data.get("issues", []):
                skin.warning(f"• {iss}")

        execute_command(ctx, "seo.robots", "R0", lambda: ctx.backend.seo_robots(base_url=base_url), render)

    @seo_group.command("sitemap")
    @click.option("--base-url", default=DEFAULT_SITE_URL)
    @click.option("--max-sub-sitemaps", default=12, type=int)
    @pass_ctx
    def seo_sitemap_cmd(ctx: Any, base_url: str, max_sub_sitemaps: int) -> None:
        """Audita /sitemap-index.xml e sub-sitemaps do Avalia Solar ao vivo [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("SEO Sitemap Audit")
            skin.status("Sitemap", str(data.get("sitemap_url")))
            skin.status("Health", str(data.get("health")))
            skin.status("Total de URLs", str(data.get("total_urls", 0)))
            if data.get("sub_sitemaps"):
                skin.table(["Sub-Sitemap", "Status", "URLs"], [[s["loc"][:55], str(s["status"]), str(s["url_count"])] for s in data["sub_sitemaps"]])
            for iss in data.get("issues", []):
                skin.warning(f"• {iss}")

        execute_command(ctx, "seo.sitemap", "R0", lambda: ctx.backend.seo_sitemap(base_url=base_url, max_sub_sitemaps=max_sub_sitemaps), render)

    @seo_group.command("page-audit")
    @click.argument("url")
    @pass_ctx
    def seo_page_audit_cmd(ctx: Any, url: str) -> None:
        """Auditoria técnica completa (0-100) de uma URL pública (canonical, H1, JSON-LD, meta) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"SEO Page Audit — Score {data['score']}/100 ({data['grade']})")
            skin.status("URL Final", str(data["final_url"]))
            skin.status("Title", str(data.get("title") or "—"))
            skin.status("Canonical", str(data.get("canonical") or "—"))
            rows = [[c["code"], c["title"], "SIM" if c["passed"] else "NÃO", c["detail"][:30]] for c in data.get("checks", [])]
            skin.table(["Código", "Critério", "OK?", "Detalhe"], rows)

        execute_command(ctx, "seo.page-audit", "R0", lambda: ctx.backend.seo_page_audit(url=url), render)

    @seo_group.command("structured-data")
    @click.argument("url")
    @pass_ctx
    def seo_structured_data_cmd(ctx: Any, url: str) -> None:
        """Extrai e valida todos os blocos JSON-LD de uma URL pública [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("SEO Structured Data (JSON-LD)")
            skin.status("URL", str(data["url"]))
            skin.status("Blocos JSON-LD", str(data["json_ld_count"]))
            skin.status("Tipos @type", ", ".join(data.get("types", [])) or "nenhum")
            skin.status("Válido?", "SIM" if data.get("valid") else "NÃO")

        execute_command(ctx, "seo.structured-data", "R0", lambda: ctx.backend.seo_structured_data(url=url), render)

    @seo_group.command("core-web-vitals")
    @click.option("--url", default=DEFAULT_SITE_URL)
    @click.option("--strategy", default="mobile", type=click.Choice(["mobile", "desktop"], case_sensitive=False))
    @pass_ctx
    def seo_cwv_cmd(ctx: Any, url: str, strategy: str) -> None:
        """Consulta Google PageSpeed Insights API gratuita (0 MB no VPS) para Core Web Vitals [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Core Web Vitals ({data['strategy'].upper()}) — {data['url']}")
            sc = data["scores"]
            mt = data["metrics"]
            skin.status("Performance / SEO / A11y / BP", f"{sc['performance']} / {sc['seo']} / {sc['accessibility']} / {sc['best_practices']}")
            skin.status("LCP / FCP / CLS / TBT", f"{mt['lcp']} / {mt['fcp']} / {mt['cls']} / {mt['tbt']}")
            if data.get("field_overall_category"):
                skin.status("CrUX Field Category", str(data["field_overall_category"]))

        execute_command(ctx, "seo.core-web-vitals", "R0", lambda: ctx.backend.seo_core_web_vitals(url=url, strategy=strategy), render)

    @seo_group.command("report")
    @click.option("--base-url", default=DEFAULT_SITE_URL)
    @pass_ctx
    def seo_report_cmd(ctx: Any, base_url: str) -> None:
        """Relatório consolidado de saúde técnica SEO (robots + sitemap + home + DB) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("SEO Health Report Consolidado")
            skin.status("Site", str(data["base_url"]))
            skin.status("Robots / Sitemap", f"{data['robots_health']} / {data['sitemap_health']} ({data['sitemap_total_urls']} URLs)")
            skin.status("Score Home", f"{data['home_seo_score']}/100")
            skin.status("JSON-LD Home", ", ".join(data.get("home_json_ld_types", [])) or "nenhum")
            db = data.get("database") or {}
            skin.status("DB Editorial", f"Artigos: {db.get('articles_published', 0)} pub / {db.get('articles_draft', 0)} draft | Landing Pages: {db.get('seo_landing_pages', 0)} | Zero-Results: {db.get('search_zero_results', 0)}")

        execute_command(ctx, "seo.report", "R0", lambda: ctx.backend.seo_report(base_url=base_url), render)

    # ==================================================================
    # 4. EXPANSÃO avalia aeo (+4 comandos zero-cost)
    # ==================================================================
    @aeo_group.command("llms-txt")
    @click.option("--base-url", default=DEFAULT_SITE_URL)
    @pass_ctx
    def aeo_llms_txt_cmd(ctx: Any, base_url: str) -> None:
        """Audita /llms.txt ao vivo para motores de busca por IA [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("AEO/GEO — Auditoria /llms.txt")
            skin.status("URL", str(data["url"]))
            skin.status("Status / Health", f"HTTP {data['status']} ({data['health']})")
            skin.status("Tamanho / Linhas", f"{data['byte_size']} bytes / {data['line_count']} linhas")
            skin.status("URLs Canônicas Citadas", str(data["canonical_urls_referenced"]))
            for iss in data.get("issues", []):
                skin.warning(f"• {iss}")

        execute_command(ctx, "aeo.llms-txt", "R0", lambda: ctx.backend.aeo_llms_txt(base_url=base_url), render)

    @aeo_group.command("answer-readiness")
    @pass_ctx
    def aeo_answer_readiness_cmd(ctx: Any) -> None:
        """Audita cobertura de FAQs, entidades e artigos para respostas diretas de IA [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("AEO Answer-Readiness")
            skin.status("FAQs Globais", str(data.get("global_faqs_total", 0)))
            skin.status("FAQs de Categorias", f"{data.get('category_faqs_total', 0)} ({data.get('category_faq_coverage_pct', 0)}% categorias)")
            skin.status("FAQs de Empresas", f"{data.get('company_faqs_total', 0)} ({data.get('company_faq_coverage_pct', 0)}% empresas)")
            skin.status("Artigos Publicados / KB", f"{data.get('published_articles', 0)} / {data.get('knowledge_articles', 0)}")

        execute_command(ctx, "aeo.answer-readiness", "R0", lambda: ctx.backend.aeo_answer_readiness(), render)

    @aeo_group.command("mcp-readiness")
    @pass_ctx
    def aeo_mcp_readiness_cmd(ctx: Any) -> None:
        """Verifica prontidão do servidor MCP do Avalia Solar no banco [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("AEO MCP Server Readiness")
            skin.status("Credenciais Ativas / Total", f"{data.get('active_credentials', 0)} / {data.get('total_credentials', 0)}")
            skin.status("Aprovações Pendentes", str(data.get("pending_approvals", 0)))
            skin.status("Aprovações Executadas", str(data.get("executed_approvals", 0)))

        execute_command(ctx, "aeo.mcp-readiness", "R0", lambda: ctx.backend.aeo_mcp_readiness(), render)

    @aeo_group.command("audit")
    @click.option("--base-url", default=DEFAULT_SITE_URL)
    @pass_ctx
    def aeo_audit_cmd(ctx: Any, base_url: str) -> None:
        """Scorecard AEO/GEO consolidado (0-100) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"AEO/GEO Scorecard — {data['aeo_score']}/100 ({data['grade']})")
            rows = [[c["code"], c["title"], str(c["weight"]), "SIM" if c["passed"] else "NÃO"] for c in data.get("checks", [])]
            skin.table(["Código", "Critério AEO/GEO", "Peso", "OK?"], rows)

        execute_command(ctx, "aeo.audit", "R0", lambda: ctx.backend.aeo_audit(base_url=base_url), render)

    # ==================================================================
    # 5. avalia news (Radar Solar RSS/Atom — $0)
    # ==================================================================
    @cli.group("news")
    def news_group() -> None:
        """Radar de notícias do setor solar via RSS/Atom público + persistência em news_items [R0/R2]."""

    @news_group.command("sources")
    @pass_ctx
    def news_sources_cmd(ctx: Any) -> None:
        """Lista todas as fontes RSS/Atom configuradas para o radar solar [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Fontes do Radar Solar ({data['count']})")
            skin.table(["ID", "Fonte", "Categoria", "URL"], [[s["id"], s["name"], s["category"], s["url"][:45]] for s in data["sources"]])

        execute_command(ctx, "news.sources", "R0", lambda: ctx.backend.news_sources(), render)

    @news_group.command("discover")
    @click.option("--category", default="all", help="Filtrar: all, regulatorio, mercado, tecnologia, mobilidade, internacional.")
    @click.option("--limit-per-source", default=4, type=int)
    @pass_ctx
    def news_discover_cmd(ctx: Any, category: str, limit_per_source: int) -> None:
        """Varre feeds RSS públicos do setor solar e deduplica manchetes em tempo real ($0) [R1]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Radar Solar RSS ({data['discovered_count']} notícias descobertas)")
            rows = [[it["category"], it["source_name"][:22], it["title"][:55]] for it in data.get("items", [])[:25]]
            if rows:
                skin.table(["Categoria", "Fonte", "Manchete"], rows)
            if data.get("errors"):
                skin.warning(f"{len(data['errors'])} fonte(s) indisponível(is) neste ciclo.")

        execute_command(ctx, "news.discover", "R1", lambda: ctx.backend.news_discover(category=category, limit_per_source=limit_per_source), render)

    @news_group.command("list")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def news_list_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista notícias armazenadas na tabela news_items [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Notícias em news_items ({data['count']})")
            rows = [[str(it["id"]), it.get("status") or "—", (it.get("source_name") or "—")[:18], (it.get("title") or "—")[:50]] for it in data.get("items", [])]
            if rows:
                skin.table(["ID", "Status", "Fonte", "Título"], rows)
            else:
                skin.warning("Nenhuma notícia cadastrada em news_items.")

        execute_command(ctx, "news.list", "R0", lambda: ctx.backend.news_list(status=status, limit=limit), render)

    @news_group.command("ingest")
    @click.option("--category", default="all")
    @click.option("--limit-per-source", default=3, type=int)
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def news_ingest_cmd(ctx: Any, category: str, limit_per_source: int, reason: str, dry_run: bool) -> None:
        """Persiste novas notícias descobertas em news_items (status=draft, deduplicado) [R2]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Ingestão de Notícias em news_items")
            skin.status("Descobertas / Novas / Já existentes", f"{data['discovered_count']} / {data['new_items_count']} / {data['already_existing']}")
            skin.status("Modo", "APLICADO" if data.get("applied") else "SIMULAÇÃO (DRY-RUN)")

        execute_command(
            ctx,
            "news.ingest",
            "R2",
            lambda: ctx.backend.news_ingest(category=category, limit_per_source=limit_per_source, reason=reason, dry_run=dry_run),
            render,
            dry_run=dry_run,
        )

    @news_group.command("briefing")
    @click.option("--limit", default=10, type=int)
    @pass_ctx
    def news_briefing_cmd(ctx: Any, limit: int) -> None:
        """Gera briefing editorial cruzando manchetes solares ao vivo com categorias do Avalia Solar [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Briefing Editorial do Radar Solar")
            for rec in data.get("editorial_recommendations", []):
                skin.status("•", rec)

        execute_command(ctx, "news.briefing", "R0", lambda: ctx.backend.news_briefing(limit=limit), render)

    # ==================================================================
    # 6. avalia knowledge (Knowledge Base PT-BR — $0)
    # ==================================================================
    @cli.group("knowledge")
    def knowledge_group() -> None:
        """Base de conhecimento permanente em PostgreSQL (pg_search PT-BR + pg_trgm + proveniência) [R0/R2]."""

    @knowledge_group.command("list")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def knowledge_list_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista documentos da tabela knowledge_articles [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Knowledge Base ({data['count']} documentos)")
            rows = [[str(a["id"]), a["title"][:40], a.get("category_name") or "—", a.get("status") or "—", f"{a.get('age_days', 0)}d"] for a in data.get("articles", [])]
            if rows:
                skin.table(["ID", "Título", "Categoria", "Status", "Idade"], rows)
            else:
                skin.warning("Knowledge Base vazia. Use 'avalia knowledge ingest' para popular.")

        execute_command(ctx, "knowledge.list", "R0", lambda: ctx.backend.knowledge_list(status=status, limit=limit), render)

    @knowledge_group.command("search")
    @click.argument("query")
    @click.option("--limit", default=15, type=int)
    @pass_ctx
    def knowledge_search_cmd(ctx: Any, query: str, limit: int) -> None:
        """Busca lexical PT-BR + trigram em knowledge_articles [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Busca na Knowledge Base: '{data['query']}'")
            rows = [[str(r["id"]), r["title"][:40], str(r.get("relevance_score", 0)), r.get("category_name") or "—"] for r in data.get("results", [])]
            if rows:
                skin.table(["ID", "Título", "Score", "Categoria"], rows)
            else:
                skin.warning("Nenhum documento encontrado para esta busca.")

        execute_command(ctx, "knowledge.search", "R0", lambda: ctx.backend.knowledge_search(query=query, limit=limit), render)

    @knowledge_group.command("ingest")
    @click.option("--title", required=True)
    @click.option("--category-id", required=True, type=int)
    @click.option("--content", default=None)
    @click.option("--source-url", default=None)
    @click.option("--certainty", default="known", type=click.Choice(["known", "inferred", "unverified"]))
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def knowledge_ingest_cmd(ctx: Any, title: str, category_id: int, content: Optional[str], source_url: Optional[str], certainty: str, reason: str, dry_run: bool) -> None:
        """Ingere conhecimento curado com cabeçalho de proveniência em knowledge_articles [R2]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Knowledge Base Ingest")
            skin.status("Título / Slug", f"{data['title']} ({data['slug']})")
            skin.status("Categoria / Certeza", f"#{data['category_id']} / {data['certainty']}")
            skin.status("Tamanho", f"{data['content_length']} chars")
            skin.status("Modo", "APLICADO" if data.get("applied") else "SIMULAÇÃO (DRY-RUN)")

        execute_command(
            ctx,
            "knowledge.ingest",
            "R2",
            lambda: ctx.backend.knowledge_ingest(title=title, category_id=category_id, content=content, source_url=source_url, certainty=certainty, reason=reason, dry_run=dry_run),
            render,
            dry_run=dry_run,
        )

    @knowledge_group.command("freshness")
    @click.option("--max-age-days", default=90, type=int)
    @pass_ctx
    def knowledge_freshness_cmd(ctx: Any, max_age_days: int) -> None:
        """Audita documentos desatualizados na Knowledge Base [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Knowledge Freshness (limite: {data['max_age_days']} dias)")
            skin.status("Total / Desatualizados", f"{data.get('total_articles', 0)} / {data.get('stale_count', 0)}")

        execute_command(ctx, "knowledge.freshness", "R0", lambda: ctx.backend.knowledge_freshness(max_age_days=max_age_days), render)

    @knowledge_group.command("export")
    @click.option("--limit", default=100, type=int)
    @pass_ctx
    def knowledge_export_cmd(ctx: Any, limit: int) -> None:
        """Exporta Knowledge Base em formato estruturado para agentes [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Knowledge Export ({data['count']} documentos)")
            skin.status("Exportado em", str(data["exported_at"]))

        execute_command(ctx, "knowledge.export", "R0", lambda: ctx.backend.knowledge_export(limit=limit), render)

    # ==================================================================
    # 7. EXPANSÃO avalia content (+ alias avalia articles) — $0
    # ==================================================================
    @content_group.command("brief")
    @click.argument("topic")
    @click.option("--category-id", default=None, type=int)
    @pass_ctx
    def content_brief_cmd(ctx: Any, topic: str, category_id: Optional[int]) -> None:
        """Gera briefing editorial data-driven cruzando categorias, FAQs, empresas e buscas sem resultado [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Briefing Editorial Data-Driven: {data['topic']}")
            skin.status("Categorias Relacionadas", str(len(data.get("matching_categories", []))))
            skin.status("Buscas Sem Resultado", str(len(data.get("related_zero_results", []))))
            skin.status("FAQs Existentes", str(len(data.get("related_faqs", []))))
            skin.status("Artigos Existentes", str(len(data.get("existing_articles", []))))
            for step in data.get("recommended_structure", []):
                skin.status("Estrutura", step)

        execute_command(ctx, "content.brief", "R0", lambda: ctx.backend.content_brief(topic=topic, category_id=category_id), render)

    @content_group.command("draft")
    @click.option("--title", required=True)
    @click.option("--category-id", required=True, type=int)
    @click.option("--excerpt", required=True)
    @click.option("--html-content", required=True)
    @click.option("--seo-keywords", default="")
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def content_draft_cmd(ctx: Any, title: str, category_id: int, excerpt: str, html_content: str, seo_keywords: str, reason: str, dry_run: bool) -> None:
        """Cria rascunho no Article Studio A+++ (status=draft; revisão humana obrigatória) [R2]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Article Studio A+++ — Novo Rascunho (Draft)")
            skin.status("Título / Slug", f"{data['title']} ({data['slug']})")
            skin.status("SEO Title", str(data["seo_title"]))
            skin.status("Modo", "APLICADO (DRAFT)" if data.get("applied") else "SIMULAÇÃO (DRY-RUN)")

        execute_command(
            ctx,
            "content.draft",
            "R2",
            lambda: ctx.backend.content_draft(title=title, category_id=category_id, excerpt=excerpt, html_content=html_content, seo_keywords=seo_keywords, reason=reason, dry_run=dry_run),
            render,
            dry_run=dry_run,
        )

    @content_group.command("validate")
    @click.argument("article_id", type=int)
    @pass_ctx
    def content_validate_cmd(ctx: Any, article_id: int) -> None:
        """Valida artigo contra regras de publicação do Article model (banner, H2, meta, profundidade) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Validação Editorial — Artigo #{data['article_id']} ({data['score']}/100)")
            skin.status("Título", str(data["title"]))
            skin.status("Pronto p/ Publicar?", "SIM" if data.get("ready_to_publish") else "NÃO")
            rows = [[c["code"], c["title"], "SIM" if c["passed"] else "NÃO", c["detail"]] for c in data.get("checks", [])]
            skin.table(["Código", "Regra", "OK?", "Detalhe"], rows)

        execute_command(ctx, "content.validate", "R0", lambda: ctx.backend.content_validate(article_id=article_id), render)

    @cli.group("articles")
    def articles_alias_group() -> None:
        """Atalho editorial para gestão de artigos (alias de content) [R0/R2]."""

    articles_alias_group.add_command(content_brief_cmd, "brief")
    articles_alias_group.add_command(content_draft_cmd, "draft")
    articles_alias_group.add_command(content_validate_cmd, "validate")
    for src_name, dst_name in [
        ("audit-articles", "audit"),
        ("curate-articles", "curate"),
        ("publish-article", "publish"),
        ("seed-regional-articles", "seed-regional"),
    ]:
        if src_name in content_group.commands:
            articles_alias_group.add_command(content_group.commands[src_name], dst_name)

    # ==================================================================
    # 8. EXPANSÃO avalia market (+ alias avalia trends) — $0
    # ==================================================================
    @market_group.command("trends")
    @click.option("--days", default=30, type=int)
    @pass_ctx
    def market_trends_cmd(ctx: Any, days: int) -> None:
        """Velocidade de demanda interna (Buyer Intent + Daily Stats por UF e tipo de sinal) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Tendências Internas de Mercado ({data.get('window_days', days)}d)")
            ds = data.get("daily_stats_summary") or {}
            skin.status("Views / CTAs / WhatsApp / Leads", f"{ds.get('total_views', 0)} / {ds.get('total_cta_clicks', 0)} / {ds.get('total_whatsapp_clicks', 0)} / {ds.get('total_leads', 0)}")
            if data.get("top_states_by_intent"):
                skin.table(["UF", "Sinais de Intenção", "Empresas"], [[s["state"], str(s["signals"]), str(s["companies"])] for s in data["top_states_by_intent"]])

        execute_command(ctx, "market.trends", "R0", lambda: ctx.backend.market_trends(days=days), render)

    @market_group.command("keyword-gaps")
    @click.option("--limit", default=25, type=int)
    @pass_ctx
    def market_keyword_gaps_cmd(ctx: Any, limit: int) -> None:
        """Cruza search_zero_results contra categorias e artigos publicados para revelar lacunas [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Lacunas de Palavras-Chave ({data['uncovered_gaps_count']} sem cobertura)")
            rows = [
                [g["keyword"][:38], str(g["zero_result_searches"]), "SIM" if g["has_category_match"] else "NÃO", "SIM" if g["has_article_match"] else "NÃO"]
                for g in data.get("gaps", [])
            ]
            if rows:
                skin.table(["Termo", "Buscas 0-Res", "Categoria?", "Artigo?"], rows)

        execute_command(ctx, "market.keyword-gaps", "R0", lambda: ctx.backend.market_keyword_gaps(limit=limit), render)

    @cli.group("trends")
    def trends_alias_group() -> None:
        """Atalho para tendências de demanda e lacunas de mercado (alias de market) [R0]."""

    trends_alias_group.add_command(market_trends_cmd, "internal")
    trends_alias_group.add_command(market_keyword_gaps_cmd, "keyword-gaps")

    # ==================================================================
    # 9. EXPANSÃO avalia ops (+4 comandos zero-cost)
    # ==================================================================
    @ops_group.command("vps-health")
    @pass_ctx
    def ops_vps_health_cmd(ctx: Any) -> None:
        """Monitora RAM, Swap, CPU, disco e containers Docker (alerta precoce de OOM) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"VPS Health ({data['env'].upper()}) — {data['status']}")
            skin.status("RAM (Usada / Disp. / Total)", f"{data['ram_used_mb']} / {data['ram_available_mb']} / {data['ram_total_mb']} MB")
            skin.status("Swap", f"{data['swap_used_mb']} / {data['swap_total_mb']} MB ({data['swap_used_pct']}%)")
            skin.status("CPU / Disco", f"{data['cpu_cores']} vCPUs | Disco {data['disk_used_pct']} (livre: {data['disk_available']})")
            skin.status("Containers Ativos", str(data["containers_count"]))
            for al in data.get("alerts", []):
                skin.warning(f"• {al}")

        execute_command(ctx, "ops.vps-health", "R0", lambda: ctx.backend.ops_vps_health(), render)

    @ops_group.command("sidekiq-status")
    @pass_ctx
    def ops_sidekiq_status_cmd(ctx: Any) -> None:
        """Inspeciona filas Sidekiq, retries e dead jobs via Redis CLI (0 MB Rails boot) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Sidekiq Status ({data['env'].upper()}) — {data['status']}")
            skin.status("Enfileirados / Retry / Schedule / Dead", f"{data['total_enqueued']} / {data['retry']} / {data['schedule']} / {data['dead']}")
            skin.status("Processados / Falhos", f"{data['processed']} / {data['failed']}")
            skin.table(["Fila", "Jobs"], [[k, str(v)] for k, v in data.get("queues", {}).items()])

        execute_command(ctx, "ops.sidekiq-status", "R0", lambda: ctx.backend.ops_sidekiq_status(), render)

    @ops_group.command("db-health")
    @pass_ctx
    def ops_db_health_cmd(ctx: Any) -> None:
        """Audita tamanho do PostgreSQL, cache hit ratio, conexões, extensões e top tabelas [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("PostgreSQL Database Health")
            skin.status("Tamanho Total", str(data.get("db_size_pretty")))
            skin.status("Cache Hit Ratio", f"{data.get('cache_hit_ratio_pct')}%")
            skin.status("Conexões Ativas", str(data.get("active_connections")))
            skin.status("Extensões", ", ".join(data.get("extensions", [])))
            rows = [[t["table_name"], str(t["live_rows"]), str(t["dead_tuples"]), t["total_size"]] for t in data.get("top_tables", [])]
            if rows:
                skin.table(["Tabela", "Linhas Vivas", "Dead Tuples", "Tamanho"], rows)

        execute_command(ctx, "ops.db-health", "R0", lambda: ctx.backend.ops_db_health(), render)

    @ops_group.command("voice-reviews")
    @pass_ctx
    def ops_voice_reviews_cmd(ctx: Any) -> None:
        """Audita pipeline de avaliações por voz (sessões, transcrições, assets, publicações) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section("Pipeline Voice Reviews")
            skin.status("Sessões / Convites", f"{data.get('sessions_total', 0)} / {data.get('invites_total', 0)}")
            skin.status("Transcrições / Assets / Publicações", f"{data.get('transcripts_total', 0)} / {data.get('assets_total', 0)} / {data.get('publications_total', 0)}")
            rows = [[s["status"], str(s["count"])] for s in data.get("sessions_by_status", [])]
            if rows:
                skin.table(["Status da Sessão", "Qtd"], rows)

        execute_command(ctx, "ops.voice-reviews", "R0", lambda: ctx.backend.ops_voice_reviews(), render)

    # ==================================================================
    # 10. avalia mcp (Governança do Servidor MCP — $0)
    # ==================================================================
    @cli.group("mcp")
    def mcp_group() -> None:
        """Governança do servidor MCP próprio do Avalia Solar (credenciais e aprovações) [R0/R2]."""

    @mcp_group.command("doctor")
    @pass_ctx
    def mcp_doctor_cmd(ctx: Any) -> None:
        """Diagnóstico de credenciais e aprovações pendentes do servidor MCP [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Avalia MCP Server Doctor — {data.get('status')}")
            skin.status("Credenciais Ativas / Total", f"{data.get('active_credentials', 0)} / {data.get('total_credentials', 0)}")
            skin.status("Aprovações Pendentes / Executadas / Rejeitadas", f"{data.get('pending_approvals', 0)} / {data.get('executed_approvals', 0)} / {data.get('rejected_approvals', 0)}")

        execute_command(ctx, "mcp.doctor", "R0", lambda: ctx.backend.mcp_doctor(), render)

    @mcp_group.command("credentials")
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def mcp_credentials_cmd(ctx: Any, limit: int) -> None:
        """Lista credenciais de agentes MCP cadastradas (sem expor secret_digest) [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Credenciais MCP ({data['count']})")
            rows = [[str(c["id"]), str(c.get("agent_identity_id") or "—"), str(c.get("key_id") or "—")[:18], str(c.get("status") or "—"), str(c.get("last_used_at") or "—")[:19]] for c in data.get("credentials", [])]
            if rows:
                skin.table(["ID", "Agent Identity", "Key ID", "Status", "Último Uso"], rows)
            else:
                skin.warning("Nenhuma credencial MCP cadastrada.")

        execute_command(ctx, "mcp.credentials", "R0", lambda: ctx.backend.mcp_credentials(limit=limit), render)

    @mcp_group.command("approvals")
    @click.option("--status", default=None)
    @click.option("--limit", default=30, type=int)
    @pass_ctx
    def mcp_approvals_cmd(ctx: Any, status: Optional[str], limit: int) -> None:
        """Lista solicitações de aprovação de ferramentas MCP sensíveis [R0]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Fila de Aprovações MCP ({data['count']})")
            rows = [[str(a["id"]), str(a.get("tool_name") or "—")[:25], str(a.get("risk_tier") or "—"), str(a.get("status") or "—"), str(a.get("agent_id") or "—")[:18]] for a in data.get("approvals", [])]
            if rows:
                skin.table(["ID", "Tool", "Risco", "Status", "Agente"], rows)
            else:
                skin.success("Nenhuma solicitação de aprovação MCP encontrada.")

        execute_command(ctx, "mcp.approvals", "R0", lambda: ctx.backend.mcp_approvals(status=status, limit=limit), render)

    @mcp_group.command("resolve-approval")
    @click.argument("approval_id", type=int)
    @click.option("--decision", required=True, type=click.Choice(["approve", "reject"], case_sensitive=False))
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def mcp_resolve_approval_cmd(ctx: Any, approval_id: int, decision: str, reason: str, dry_run: bool) -> None:
        """Aprova ou rejeita uma solicitação pendente em mcp_approval_requests [R2]."""
        def render(data: Dict[str, Any], skin: ReplSkin) -> None:
            skin.section(f"Resolução MCP Approval #{data['approval_id']}")
            skin.status("Tool", str(data.get("tool_name")))
            skin.status("Status", f"{data.get('current_status')} → {data.get('new_status')}")
            skin.status("Modo", "APLICADO" if data.get("applied") else "SIMULAÇÃO (DRY-RUN)")

        execute_command(
            ctx,
            "mcp.resolve-approval",
            "R2",
            lambda: ctx.backend.mcp_resolve_approval(approval_id=approval_id, decision=decision, reason=reason, dry_run=dry_run),
            render,
            dry_run=dry_run,
        )
