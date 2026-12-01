"""Operações somente leitura para o catálogo multilíngue."""

from __future__ import annotations

from typing import Any, Callable

import click

from cli_anything.avalia.modules.db_helpers import query_rows, render_generic

_LOCALES = ("en", "es", "pt-PT", "zh-CN")
_CATALOG = {
    "products": ("Product", ("description", "short_description", "seo_title", "seo_description")),
    "categories": ("Category", ("name", "description", "short_description", "seo_title", "seo_description")),
    "companies": ("Company", ("description", "seo_title", "seo_description")),
    "articles": ("Article", ("title", "excerpt", "seo_title", "seo_description")),
}


def coverage_sql(resource: str, locale: str) -> str:
    """SQL exclusivamente derivado de allowlists; verifica hash da origem atual."""
    if resource not in _CATALOG or locale not in _LOCALES:
        raise ValueError("Recurso ou idioma inválido")
    entity, fields = _CATALOG[resource]
    visibility = "src.status = 'published' AND src.published_at <= CURRENT_TIMESTAMP" if resource == "articles" else "src.status = 'active'"
    values = ", ".join(f"('{field}', src.{field}::text)" for field in fields)
    return f"""
      SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
        SELECT fields.field, COUNT(*) AS eligible,
          COUNT(e.id) AS published,
          COUNT(*) - COUNT(e.id) AS missing
        FROM {resource} src
        CROSS JOIN LATERAL (VALUES {values}) AS fields(field, source)
        LEFT JOIN localized_content_entries e ON e.entity_type = '{entity}'
          AND e.entity_id = src.id AND e.field = fields.field AND e.locale = '{locale}'
          AND e.status = 'published'
          AND e.source_digest = encode(digest(convert_to(fields.source, 'UTF8'), 'sha256'), 'hex')
        WHERE {visibility} AND fields.source IS NOT NULL
          AND fields.source ~ '[^[:space:]]' AND octet_length(fields.source) <= 4000
          AND fields.source !~ '[<>]'
        GROUP BY fields.field ORDER BY fields.field
      ) c;
    """


def register_localization_module(
    cli: click.Group, pass_ctx: Callable[..., Any], execute_command: Callable[..., None]
) -> None:
    @cli.group("i18n")
    def i18n_group() -> None:
        """Internacionalização: auditoria e cobertura [R0]."""

    @i18n_group.command("locales")
    @pass_ctx
    def locales_cmd(ctx: Any) -> None:
        execute_command(
            ctx, "i18n.locales", "R0",
            lambda: {"source_locale": "pt-BR", "target_locales": list(_LOCALES)},
            render_generic("Idiomas configurados"),
        )

    @i18n_group.command("status")
    @pass_ctx
    def status_cmd(ctx: Any) -> None:
        def run() -> dict:
            rows = query_rows(ctx.backend, """
                SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
                  SELECT entity_type, locale, status, COUNT(*) AS count
                  FROM localized_content_entries
                  GROUP BY entity_type, locale, status ORDER BY entity_type, locale, status
                ) c;
            """)
            return {"items": rows, "total_entries": sum(int(r["count"]) for r in rows)}

        execute_command(ctx, "i18n.status", "R0", run, render_generic("Status de traduções"))

    @i18n_group.command("coverage")
    @click.option("--resource", type=click.Choice(list(_CATALOG)), required=True)
    @click.option("--locale", type=click.Choice(list(_LOCALES)), required=True)
    @pass_ctx
    def coverage_cmd(ctx: Any, resource: str, locale: str) -> None:
        def run() -> dict:
            rows = query_rows(ctx.backend, coverage_sql(resource, locale))
            eligible = sum(int(r["eligible"]) for r in rows)
            published = sum(int(r["published"]) for r in rows)
            return {
                "resource": resource, "locale": locale,
                "eligible_plain_text_fields": eligible,
                "published_current_fields": published,
                "coverage_pct": round(100 * published / eligible, 2) if eligible else None,
                "items": rows,
            }

        execute_command(ctx, "i18n.coverage", "R0", run, render_generic("Cobertura de traduções"))

    @i18n_group.command("audit")
    @pass_ctx
    def audit_cmd(ctx: Any) -> None:
        """Inventário de cobertura de texto simples por recurso/idioma (não é cobertura total do site)."""
        def run() -> dict:
            items = []
            for resource in _CATALOG:
                for locale in _LOCALES:
                    rows = query_rows(ctx.backend, coverage_sql(resource, locale))
                    eligible = sum(int(row["eligible"]) for row in rows)
                    published = sum(int(row["published"]) for row in rows)
                    items.append({
                        "resource": resource, "locale": locale, "eligible": eligible,
                        "published": published, "missing": eligible - published,
                        "coverage_pct": round(100 * published / eligible, 2) if eligible else None,
                    })
            return {"scope": "eligible_plain_text_fields_only", "items": items}

        execute_command(ctx, "i18n.audit", "R0", run, render_generic("Auditoria multilíngue"))

    @i18n_group.command("queue")
    @click.option("--locale", type=click.Choice(list(_LOCALES)))
    @click.option("--limit", type=click.IntRange(1, 100), default=25)
    @pass_ctx
    def queue_cmd(ctx: Any, locale: str | None, limit: int) -> None:
        """Lista rascunhos aguardando revisão, sem publicar ou enviar dados a IA."""
        def run() -> dict:
            condition = f"AND locale = '{locale}'" if locale in _LOCALES else ""
            rows = query_rows(ctx.backend, f"""
                SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
                  SELECT id, entity_type, entity_id, field, locale, provider, created_at, updated_at
                  FROM localized_content_entries
                  WHERE status = 'draft' {condition}
                  ORDER BY created_at, id LIMIT {int(limit)}
                ) c;
            """)
            return {"items": rows, "returned": len(rows), "scope": "draft_review_queue"}

        execute_command(ctx, "i18n.queue", "R0", run, render_generic("Fila de revisão"))

    @i18n_group.command("attempts")
    @click.option("--days", type=click.IntRange(1, 30), default=7)
    @pass_ctx
    def attempts_cmd(ctx: Any, days: int) -> None:
        """Exibe tentativas reservadas; não equivale ao custo faturado pelo provedor."""
        def run() -> dict:
            rows = query_rows(ctx.backend, f"""
                SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
                  SELECT attempted_on, locale, COUNT(*) AS attempts
                  FROM localized_content_attempts
                  WHERE attempted_on >= (NOW() AT TIME ZONE 'UTC')::date - {int(days) - 1}
                  GROUP BY attempted_on, locale ORDER BY attempted_on DESC, locale
                ) c;
            """)
            return {"items": rows, "total_attempts": sum(int(r["attempts"]) for r in rows)}

        execute_command(ctx, "i18n.attempts", "R0", run, render_generic("Tentativas de tradução"))
