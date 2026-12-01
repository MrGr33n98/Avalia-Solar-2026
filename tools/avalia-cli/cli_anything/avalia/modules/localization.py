"""Auditoria e operações controladas de internacionalização."""

from __future__ import annotations

from typing import Any, Callable
from pathlib import Path

import click

from cli_anything.avalia.modules.localization_transport import operator_call
from cli_anything.avalia.utils.avalia_backend import AvaliaValidationError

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


    @i18n_group.command("inventory")
    @click.option("--type", "entity_type", type=click.Choice(["Product", "Category", "Company", "Article", "CompanyService", "CompanyFaq", "CategoryFaq", "Review"]), required=True)
    @click.option("--locale", type=click.Choice(list(_LOCALES)), required=True)
    @click.option("--after-id", type=click.IntRange(0, 10**18 - 1), default=0)
    @click.option("--limit", type=click.IntRange(1, 100), default=25)
    @pass_ctx
    def inventory_cmd(ctx: Any, entity_type: str, locale: str, after_id: int, limit: int) -> None:
        """Inventário paginado de campos elegíveis, status e hashes atuais, sem texto [R0]."""
        execute_command(ctx, "i18n.inventory", "R0",
                        lambda: operator_call(ctx.env, {"action": "inventory", "apply": False,
                            "type": entity_type, "locale": locale, "after_id": after_id, "limit": limit}),
                        render_generic("Inventário de internacionalização"))

    @i18n_group.command("readiness")
    @pass_ctx
    def readiness_cmd(ctx: Any) -> None:
        """Flags efetivas do Rails e reservas; não confirma deploy nem faturamento [R0]."""
        execute_command(ctx, "i18n.readiness", "R0",
                        lambda: operator_call(ctx.env, {"action": "readiness", "apply": False}),
                        render_generic("Prontidão operacional de internacionalização"))

    def run_operator(ctx: Any, action: str, dry_run: bool, operator: str, reason: str, **args: Any) -> None:
        def run() -> dict:
            if not dry_run and (not operator.strip() or len(reason.strip()) < 10):
                raise AvaliaValidationError("--apply exige --operator e --reason (mínimo 10 caracteres)")
            if not dry_run and not args.get({"generate": "source_digest", "batch": "plan_digest",
                                            "publish": "text_digest", "revoke": "text_digest",
                                            "import": "plan_digest", "revise": "plan_digest"}[action]):
                raise AvaliaValidationError("Execute --dry-run e informe o digest retornado")
            return operator_call(ctx.env, {"action": action, "apply": not dry_run,
                                           "operator": operator, "reason": reason, **args})
        execute_command(ctx, f"i18n.{action}", "R0" if action in ("inspect", "source") else "R2",
                        run, render_generic("Workflow de tradução"), dry_run=dry_run)

    @i18n_group.command("inspect")
    @click.argument("entry_id", type=click.IntRange(1, 10**18 - 1))
    @pass_ctx
    def inspect_cmd(ctx: Any, entry_id: int) -> None:
        """Exibe metadados e hashes da tradução [R0]."""
        run_operator(ctx, "inspect", True, "", "", entry_id=entry_id)

    @i18n_group.command("generate")
    @click.option("--resource", type=click.Choice(["products", "categories"]), required=True)
    @click.option("--id", "entity_id", type=click.IntRange(1, 10**18 - 1), required=True)
    @click.option("--field", required=True)
    @click.option("--locale", type=click.Choice(list(_LOCALES)), required=True)
    @click.option("--source-digest")
    @click.option("--operator", default="")
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def generate_cmd(ctx: Any, resource: str, entity_id: int, field: str, locale: str,
                     source_digest: str | None, operator: str, reason: str, dry_run: bool) -> None:
        """Gera rascunho via Rails, mediante confirmação do hash de origem [R2]."""
        run_operator(ctx, "generate", dry_run, operator, reason, type=_CATALOG[resource][0],
                     entity_id=entity_id, field=field, locale=locale, source_digest=source_digest)

    @i18n_group.command("batch")
    @click.option("--resource", type=click.Choice(["products", "categories"]), required=True)
    @click.option("--locale", type=click.Choice(list(_LOCALES)), required=True)
    @click.option("--after-id", type=click.IntRange(0, 10**18 - 1), default=0)
    @click.option("--record-limit", type=click.IntRange(1, 100), default=25)
    @click.option("--job-limit", type=click.IntRange(1, 50), default=25)
    @click.option("--plan-digest")
    @click.option("--operator", default="")
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def batch_cmd(ctx: Any, resource: str, locale: str, after_id: int, record_limit: int,
                  job_limit: int, plan_digest: str | None, operator: str, reason: str, dry_run: bool) -> None:
        """Planeja ou enfileira lote limitado, com digest de confirmação [R2]."""
        run_operator(ctx, "batch", dry_run, operator, reason, type=_CATALOG[resource][0],
                     locale=locale, after_id=after_id, record_limit=record_limit,
                     job_limit=job_limit, plan_digest=plan_digest)

    def register_review_action(action: str) -> None:
        @i18n_group.command(action)
        @click.argument("entry_id", type=click.IntRange(1, 10**18 - 1))
        @click.option("--text-digest")
        @click.option("--operator", default="")
        @click.option("--reason", default="")
        @click.option("--dry-run/--apply", default=True)
        @pass_ctx
        def review_cmd(ctx: Any, entry_id: int, text_digest: str | None, operator: str,
                       reason: str, dry_run: bool) -> None:
            """Publica ou revoga uma tradução revisada via workflow Rails [R2]."""
            run_operator(ctx, action, dry_run, operator, reason, entry_id=entry_id, text_digest=text_digest)

    register_review_action("publish")
    register_review_action("revoke")


    @i18n_group.command("history")
    @click.argument("entry_id", type=click.IntRange(1, 10**18 - 1))
    @click.option("--limit", type=click.IntRange(1, 100), default=25)
    @pass_ctx
    def history_cmd(ctx: Any, entry_id: int, limit: int) -> None:
        """Histórico persistente de mudanças, sem texto traduzido [R0]."""
        def run() -> dict:
            rows = query_rows(ctx.backend, f"""
              SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
                SELECT id, action, actor, reason, before_status, after_status,
                       before_text_digest, after_text_digest, created_at
                FROM localized_content_events
                WHERE localized_content_entry_id = {int(entry_id)}
                ORDER BY id DESC LIMIT {int(limit)}
              ) c;
            """)
            return {"entry_id": entry_id, "items": rows, "returned": len(rows)}
        execute_command(ctx, "i18n.history", "R0", run, render_generic("Histórico de traduções"))

    def read_translation(path: str, article_html: bool = False) -> str:
        limit = 32000 if article_html else 4000
        with Path(path).open("rb") as handle:
            raw = handle.read(limit + 1)
        if not raw or len(raw) > limit:
            raise click.BadParameter(f"Arquivo de tradução deve ter entre 1 e {limit} bytes")
        try:
            return raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise click.BadParameter("Arquivo precisa estar em UTF-8") from exc

    @i18n_group.command("import")
    @click.option("--resource", type=click.Choice(list(_CATALOG)), required=True)
    @click.option("--id", "entity_id", type=click.IntRange(1, 10**18 - 1), required=True)
    @click.option("--field", required=True)
    @click.option("--locale", type=click.Choice(list(_LOCALES)), required=True)
    @click.option("--source-digest", required=True)
    @click.option("--file", "file_path", type=click.Path(exists=True, dir_okay=False), required=True)
    @click.option("--plan-digest")
    @click.option("--operator", default="")
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def import_cmd(ctx: Any, resource: str, entity_id: int, field: str, locale: str,
                   source_digest: str, file_path: str, plan_digest: str | None,
                   operator: str, reason: str, dry_run: bool) -> None:
        """Importa texto UTF-8 como novo rascunho; nunca sobrescreve [R2]."""
        run_operator(ctx, "import", dry_run, operator, reason, type=_CATALOG[resource][0],
                     entity_id=entity_id, field=field, locale=locale,
                     source_digest=source_digest, text=read_translation(file_path, resource == 'articles' and field == 'content'), plan_digest=plan_digest)

    @i18n_group.command("revise")
    @click.argument("entry_id", type=click.IntRange(1, 10**18 - 1))
    @click.option("--article-html", is_flag=True, help="Permite arquivo HTML de artigo de até 32000 bytes.")
    @click.option("--file", "file_path", type=click.Path(exists=True, dir_okay=False), required=True)
    @click.option("--plan-digest")
    @click.option("--operator", default="")
    @click.option("--reason", default="")
    @click.option("--dry-run/--apply", default=True)
    @pass_ctx
    def revise_cmd(ctx: Any, entry_id: int, article_html: bool, file_path: str, plan_digest: str | None,
                   operator: str, reason: str, dry_run: bool) -> None:
        """Edita rascunho com confirmação de versão; não publica [R2]."""
        run_operator(ctx, "revise", dry_run, operator, reason, entry_id=entry_id,
                     text=read_translation(file_path, article_html), plan_digest=plan_digest)


    @i18n_group.command("costs")
    @click.option("--days", type=click.IntRange(1, 90), default=30)
    @pass_ctx
    def costs_cmd(ctx: Any, days: int) -> None:
        """Reservas em USD e tokens informados; não representa faturamento [R0]."""
        def run() -> dict:
            rows = query_rows(ctx.backend, f"""
                SELECT COALESCE(json_agg(row_to_json(c)), '[]'::json) FROM (
                  SELECT attempted_on, locale, outcome, COUNT(*) AS attempts,
                         COUNT(*) FILTER (WHERE reserved_usd_micros IS NULL) AS unpriced,
                         COALESCE(SUM(reserved_usd_micros), 0) AS reserved_usd_micros,
                         COALESCE(SUM(reported_tokens), 0) AS reported_tokens
                  FROM localized_content_attempts
                  WHERE attempted_on >= (NOW() AT TIME ZONE 'UTC')::date - {int(days) - 1}
                  GROUP BY attempted_on, locale, outcome ORDER BY attempted_on DESC, locale, outcome
                ) c;
            """)
            return {"items": rows, "reserved_usd_micros": sum(int(r["reserved_usd_micros"]) for r in rows),
                    "unpriced_attempts": sum(int(r["unpriced"]) for r in rows),
                    "reported_tokens": sum(int(r["reported_tokens"]) for r in rows),
                    "scope": "configured_reservations_not_provider_billing"}
        execute_command(ctx, "i18n.costs", "R0", run, render_generic("Reservas de tradução"))


    @i18n_group.command("source")
    @click.option("--resource", type=click.Choice(list(_CATALOG)), required=True)
    @click.option("--id", "entity_id", type=click.IntRange(1, 10**18 - 1), required=True)
    @click.option("--field", required=True)
    @pass_ctx
    def source_cmd(ctx: Any, resource: str, entity_id: int, field: str) -> None:
        """Consulta origem pública elegível e hash para importação manual [R0]."""
        run_operator(ctx, "source", True, "", "", type=_CATALOG[resource][0],
                     entity_id=entity_id, field=field)
