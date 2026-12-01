"""Brand intelligence CLI registrations; all operations are R0."""
from __future__ import annotations

import json
import click

from cli_anything.avalia.utils import brand_audit as audit


def register_brand_commands(cli, seo_group, pass_ctx, execute_command):
    def render(data, skin):
        skin.section("Brand Intelligence · READ ONLY")
        skin.info(json.dumps(data, ensure_ascii=False, indent=2, default=str))

    def resolve(ctx, url, company_id):
        if (url is None) == (company_id is None):
            raise click.UsageError("Informe URL ou --company-id, exclusivamente.")
        return audit.resolve_company(ctx.backend, company_id) if company_id is not None else url

    def register_schema(name, scope):
        @seo_group.command(name)
        @click.argument("url", required=False)
        @click.option("--company-id", type=click.IntRange(min=1))
        @pass_ctx
        def cmd(ctx, url, company_id):
            execute_command(ctx, "seo."+name, "R0",
                            lambda: audit.audit_schema(ctx.backend.seo_structured_data(resolve(ctx, url, company_id)), scope), render)
        cmd.help = "Auditoria heurística de " + scope + " no JSON-LD público, sem mutação [R0]."

    for name, scope in (
        ("schema-audit", "all"),
        ("schema-geo-audit", "geo"),
        ("schema-rating-audit", "rating"),
        ("schema-entity-audit", "entity"),
        ("schema-claims-audit", "claims"),
        ("faq-quality", "faq"),
    ):
        register_schema(name, scope)

    @seo_group.command("brand-certification")
    @click.argument("url", required=False)
    @click.option("--company-id", type=click.IntRange(min=1))
    @click.option("--with-gsc", is_flag=True, help="Consulta indexação da URL via GSC.")
    @pass_ctx
    def certify(ctx, url, company_id, with_gsc):
        """Triagem técnica + semântica + indexação opcional; não certifica fatos [R0]."""
        execute_command(ctx, "seo.brand-certification", "R0",
                        lambda: audit.brand_certification(ctx.backend, resolve(ctx, url, company_id), with_gsc), render)

    @seo_group.command("index-queue")
    @click.option("--limit", type=click.IntRange(1, 1000), default=25)
    @click.option("--company-id", type=click.IntRange(min=1))
    @pass_ctx
    def queue(ctx, limit, company_id):
        """Lista URLs candidatas de empresas ativas para inspeção; não solicita indexação [R0]."""
        execute_command(ctx, "seo.index-queue", "R0",
                        lambda: audit.index_queue(ctx.backend, limit, company_id), render)

    @seo_group.command("index-coverage")
    @click.option("--limit", type=click.IntRange(1, 25), default=10)
    @click.option("--company-id", type=click.IntRange(min=1))
    @pass_ctx
    def coverage(ctx, limit, company_id):
        """Inspeciona amostra de até 25 URLs via GSC; interrompe em falha de API [R0]."""
        execute_command(ctx, "seo.index-coverage", "R0",
                        lambda: audit.index_coverage(ctx.backend, limit, company_id), render)

    company_group = cli.commands["company"]
    reputation_group = cli.commands["reputation"]

    @company_group.command("address-consistency")
    @click.option("--limit", type=click.IntRange(1, 1000), default=1000)
    @click.option("--company-id", type=click.IntRange(min=1))
    @pass_ctx
    def address(ctx, limit, company_id):
        """Detecta inconsistências heurísticas de endereço e coordenadas; sem geocoding [R0]."""
        execute_command(ctx, "company.address-consistency", "R0",
                        lambda: audit.address_audit(ctx.backend, limit, company_id), render)

    @reputation_group.command("detect-test-reviews")
    @click.option("--limit", type=click.IntRange(1, 1000), default=100)
    @click.option("--company-id", type=click.IntRange(min=1))
    @pass_ctx
    def reviews(ctx, limit, company_id):
        """Sinaliza avaliações aprovadas com marcadores de teste; sem moderar [R0]."""
        execute_command(ctx, "reputation.detect-test-reviews", "R0",
                        lambda: audit.test_review_audit(ctx.backend, limit, company_id), render)
